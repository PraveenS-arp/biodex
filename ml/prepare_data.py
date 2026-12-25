"""BioDex Phase 3A — Dataset Hygiene, Anti-Leakage Split & OOD Validation.

Validates raw species folders against species_db.json, filters corrupt images,
removes exact duplicates via SHA-256, builds a deterministic 70/15/15 stratified
train/val/test split, saves checkpoints/class_names.json, and checks that ood/
shares zero images with the split.

Requires only Python stdlib + Pillow (no PyTorch or timm needed).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import shutil
import sys
from pathlib import Path

from PIL import Image, UnidentifiedImageError

# Resolve repo root relative to this file: <repo>/ml/prepare_data.py
REPO_ROOT = Path(__file__).resolve().parent.parent
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Clean, deduplicate, and split BioDex raw insect dataset (70/15/15)."
    )
    parser.add_argument(
        "--raw-dir",
        type=Path,
        default=REPO_ROOT / "ml" / "data" / "raw",
        help="Directory containing <species_id>/ subfolders with raw images.",
    )
    parser.add_argument(
        "--split-dir",
        type=Path,
        default=REPO_ROOT / "ml" / "data" / "split",
        help="Output directory for train/, val/, and test/ splits.",
    )
    parser.add_argument(
        "--db-path",
        type=Path,
        default=REPO_ROOT / "backend" / "app" / "data" / "species_db.json",
        help="Path to species_db.json containing the 20 canonical species IDs.",
    )
    parser.add_argument(
        "--checkpoints-dir",
        type=Path,
        default=REPO_ROOT / "ml" / "checkpoints",
        help="Directory where class_names.json will be saved.",
    )
    parser.add_argument(
        "--ood-dir",
        type=Path,
        default=REPO_ROOT / "ml" / "data" / "ood",
        help="Read-only out-of-distribution folder checked for isolation.",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=42,
        help="Random seed for deterministic train/val/test splits.",
    )
    parser.add_argument(
        "--allow-empty",
        action="store_true",
        help="Debug only: allow missing/empty species folders without failing.",
    )
    return parser.parse_args()


def load_species_ids(db_path: Path) -> list[str]:
    if not db_path.is_file():
        sys.exit(f"ERROR: species_db.json not found at {db_path}")
    with db_path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    if not isinstance(data, dict) or not data:
        sys.exit(f"ERROR: Expected a non-empty JSON object in {db_path}")
    return sorted(data.keys())


def is_valid_image(path: Path) -> bool:
    """Verify image header and full pixel decode via Pillow."""
    try:
        with Image.open(path) as img:
            img.verify()
        with Image.open(path) as img:
            img.convert("RGB")
        return True
    except (UnidentifiedImageError, OSError, ValueError):
        return False


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def collect_image_files(folder: Path) -> list[Path]:
    return sorted(
        p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS
    )


def split_counts(total: int) -> tuple[int, int, int]:
    """Return deterministic (train, val, test) counts targeting 70/15/15."""
    if total == 0:
        return 0, 0, 0
    if total == 1:
        return 1, 0, 0
    if total == 2:
        return 1, 1, 0
    n_train = int(round(total * 0.70))
    n_val = int(round(total * 0.15))
    # Keep at least 1 image in val and test whenever total >= 3
    n_val = max(1, n_val)
    n_test = total - n_train - n_val
    if n_test < 1:
        n_test = 1
        n_train = max(1, total - n_val - n_test)
    return n_train, n_val, n_test


def validate_folders(
    raw_dir: Path, expected_ids: list[str], allow_empty: bool
) -> None:
    if not raw_dir.is_dir():
        if allow_empty:
            print(f"WARNING: raw dir {raw_dir} does not exist (--allow-empty enabled).")
            return
        sys.exit(f"ERROR: raw dir not found: {raw_dir}")

    found_ids = sorted(p.name for p in raw_dir.iterdir() if p.is_dir())
    expected_set = set(expected_ids)
    found_set = set(found_ids)

    missing = sorted(expected_set - found_set)
    unexpected = sorted(found_set - expected_set)

    errors: list[str] = []
    if missing and not allow_empty:
        errors.append(f"Missing species folders ({len(missing)}): {', '.join(missing)}")
    if unexpected:
        errors.append(
            f"Unexpected species folders ({len(unexpected)}): {', '.join(unexpected)}"
        )

    if errors:
        sys.exit("ERROR: Class folder validation failed.\n  - " + "\n  - ".join(errors))

    if missing and allow_empty:
        print(
            f"WARNING: Missing {len(missing)} folders (allowed by --allow-empty): "
            + ", ".join(missing)
        )


def clear_split_dir(split_dir: Path, raw_dir: Path, ood_dir: Path) -> None:
    """Safely remove previous split/ output without ever touching raw/ or ood/."""
    resolved_split = split_dir.resolve()
    if resolved_split in {raw_dir.resolve(), ood_dir.resolve(), REPO_ROOT.resolve()}:
        sys.exit(f"ERROR: Refusing to clear protected directory: {resolved_split}")
    if split_dir.exists():
        shutil.rmtree(split_dir)
    for subset in ("train", "val", "test"):
        (split_dir / subset).mkdir(parents=True, exist_ok=True)


def copy_with_unique_name(src: Path, dst_dir: Path) -> None:
    dst = dst_dir / src.name
    if not dst.exists():
        shutil.copy2(src, dst)
        return
    stem, suffix = src.stem, src.suffix
    idx = 1
    while True:
        candidate = dst_dir / f"{stem}_{idx}{suffix}"
        if not candidate.exists():
            shutil.copy2(src, candidate)
            return
        idx += 1


def check_ood_isolation(ood_dir: Path, split_hashes: set[str]) -> None:
    print("\n--- OOD Isolation Check (read-only) ---")
    if not ood_dir.is_dir():
        print(f"OOD directory not found at {ood_dir} (skipping).")
        return

    ood_files = sorted(
        p for p in ood_dir.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS
    )
    valid_count = 0
    corrupt_count = 0
    overlaps: list[Path] = []

    for path in ood_files:
        if not is_valid_image(path):
            corrupt_count += 1
            print(f"  [OOD CORRUPT] {path}")
            continue
        valid_count += 1
        if sha256_file(path) in split_hashes:
            overlaps.append(path)

    print(f"Valid OOD images: {valid_count} (corrupt skipped: {corrupt_count})")
    if overlaps:
        print(f"WARNING: {len(overlaps)} OOD image(s) share a SHA-256 hash with split/:")
        for p in overlaps[:10]:
            print(f"  - {p}")
        if len(overlaps) > 10:
            print(f"  ... and {len(overlaps) - 10} more.")
    else:
        print("OK: Zero SHA-256 overlap between ood/ and split/.")


def main() -> None:
    args = parse_args()
    species_ids = load_species_ids(args.db_path)
    print(f"Loaded {len(species_ids)} canonical species IDs from {args.db_path}")

    validate_folders(args.raw_dir, species_ids, args.allow_empty)
    clear_split_dir(args.split_dir, args.raw_dir, args.ood_dir)

    rng = random.Random(args.seed)
    seen_hashes: set[str] = set()
    total_corrupt = 0
    total_dups = 0
    kept_counts: dict[str, int] = {}
    rows: list[tuple[str, int, int, int, int, int, int, int]] = []

    for species_id in species_ids:
        class_dir = args.raw_dir / species_id
        files = collect_image_files(class_dir) if class_dir.is_dir() else []

        raw_count = len(files)
        corrupt_count = 0
        dup_count = 0
        clean_files: list[Path] = []

        for img_path in files:
            if not is_valid_image(img_path):
                corrupt_count += 1
                total_corrupt += 1
                print(f"  [CORRUPT] {species_id}/{img_path.name}")
                continue

            digest = sha256_file(img_path)
            if digest in seen_hashes:
                dup_count += 1
                total_dups += 1
                continue

            seen_hashes.add(digest)
            clean_files.append(img_path)

        rng.shuffle(clean_files)
        n_train, n_val, n_test = split_counts(len(clean_files))

        train_files = clean_files[:n_train]
        val_files = clean_files[n_train : n_train + n_val]
        test_files = clean_files[n_train + n_val :]

        for subset, subset_files in (
            ("train", train_files),
            ("val", val_files),
            ("test", test_files),
        ):
            out_dir = args.split_dir / subset / species_id
            out_dir.mkdir(parents=True, exist_ok=True)
            for src in subset_files:
                copy_with_unique_name(src, out_dir)

        kept_counts[species_id] = len(clean_files)
        rows.append(
            (species_id, raw_count, corrupt_count, dup_count, len(clean_files), n_train, n_val, n_test)
        )

    # Save ordered class_names.json
    args.checkpoints_dir.mkdir(parents=True, exist_ok=True)
    class_names_path = args.checkpoints_dir / "class_names.json"
    with class_names_path.open("w", encoding="utf-8") as fh:
        json.dump(species_ids, fh, indent=2)
        fh.write("\n")

    # Summary table
    print("\n--- Dataset Summary ---")
    header = (
        f"{'species_id':<26} {'raw':>5} {'bad':>5} {'dup':>5} "
        f"{'kept':>5} {'train':>6} {'val':>5} {'test':>5}"
    )
    print(header)
    print("-" * len(header))
    for r in rows:
        print(
            f"{r[0]:<26} {r[1]:>5} {r[2]:>5} {r[3]:>5} "
            f"{r[4]:>5} {r[5]:>6} {r[6]:>5} {r[7]:>5}"
        )
    print("-" * len(header))
    print(
        f"Totals: corrupt dropped={total_corrupt}, "
        f"exact duplicates dropped={total_dups}, unique kept={len(seen_hashes)}"
    )
    print(f"Saved {len(species_ids)} class names to {class_names_path}")

    # Class imbalance warning
    non_zero = [c for c in kept_counts.values() if c > 0]
    if non_zero:
        min_c, max_c = min(non_zero), max(non_zero)
        ratio = max_c / min_c
        if ratio > 2.0:
            print(
                f"\nWARNING: Class imbalance ratio is {ratio:.2f}x "
                f"(min={min_c}, max={max_c}). Consider balancing or weighted loss in Phase 3B."
            )
    empty_classes = [sid for sid, c in kept_counts.items() if c == 0]
    if empty_classes and not args.allow_empty:
        sys.exit(
            f"ERROR: Empty class folder(s) after cleaning: {', '.join(empty_classes)}"
        )

    # Read-only OOD isolation verification
    check_ood_isolation(args.ood_dir, seen_hashes)


if __name__ == "__main__":
    main()
