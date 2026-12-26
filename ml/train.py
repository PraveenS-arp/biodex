"""BioDex Phase 3B — MobileNetV3-Small Training, Evaluation & OOD Check.

Designed to run on a Google Colab T4 GPU against the Phase 3A split dataset:
  /content/drive/MyDrive/biodex/ml/data/split/{train,val,test}/
  /content/drive/MyDrive/biodex/ml/data/ood/
  /content/drive/MyDrive/biodex/ml/checkpoints/class_names.json

Saves the best checkpoint (by validation Macro-F1) to:
  <checkpoints_dir>/best_mobilenetv3.pth

After training, automatically evaluates the best checkpoint on:
  1. Held-out test/ split (Top-1, Top-3, Macro-F1, per-class report,
     confusion matrix PNG, and look-alike pair breakdown).
  2. ood/ folder (how many non-insect images fall below CONFIDENCE_THRESHOLD).
"""

from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image, UnidentifiedImageError
from sklearn.metrics import classification_report, confusion_matrix, f1_score
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torchvision import datasets, models, transforms

# ImageNet / MobileNetV3 normalization constants (MUST match Phase 3C classifier.py)
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

LOOK_ALIKE_PAIRS = [
    ("episyrphus_balteatus", "polistes_wattii"),
    ("amata_polymorpha", "vespa_tropica"),
]

DEFAULT_ML_ROOT = Path("/content/drive/MyDrive/biodex/ml")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Fine-tune MobileNetV3-Small on BioDex 20 Indian insect classes."
    )
    parser.add_argument(
        "--data_dir",
        type=Path,
        default=DEFAULT_ML_ROOT / "data" / "split",
        help="Path to split dataset containing train/, val/, and test/ folders.",
    )
    parser.add_argument(
        "--ood_dir",
        type=Path,
        default=DEFAULT_ML_ROOT / "data" / "ood",
        help="Path to read-only OOD images folder.",
    )
    parser.add_argument(
        "--checkpoints_dir",
        type=Path,
        default=DEFAULT_ML_ROOT / "checkpoints",
        help="Folder containing class_names.json and where best_mobilenetv3.pth is saved.",
    )
    parser.add_argument("--epochs", type=int, default=20, help="Number of training epochs.")
    parser.add_argument("--batch_size", type=int, default=32, help="Mini-batch size.")
    parser.add_argument("--lr", type=float, default=3e-4, help="Initial AdamW learning rate.")
    parser.add_argument(
        "--threshold",
        type=float,
        default=0.60,
        help="Confidence gate used for the OOD overconfidence report.",
    )
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility.")
    parser.add_argument(
        "--num_workers",
        type=int,
        default=2,
        help="DataLoader worker processes (2 works well on Colab).",
    )
    return parser.parse_args()


def set_seed(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False


def build_transforms() -> tuple[transforms.Compose, transforms.Compose]:
    """Return (train_transform, eval_transform).

    IMPORTANT (Phase 3C parity): eval_transform MUST match backend/app/classifier.py.
    """
    train_tf = transforms.Compose(
        [
            transforms.RandomResizedCrop(224, scale=(0.75, 1.0)),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomRotation(degrees=15),
            transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.15, hue=0.04),
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ]
    )
    eval_tf = transforms.Compose(
        [
            transforms.Resize(256),
            transforms.CenterCrop(224),
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ]
    )
    return train_tf, eval_tf


def load_class_names(checkpoints_dir: Path, dataset_classes: list[str]) -> list[str]:
    class_names_path = checkpoints_dir / "class_names.json"
    if not class_names_path.is_file():
        sys.exit(f"ERROR: class_names.json not found at {class_names_path}")

    with class_names_path.open("r", encoding="utf-8") as fh:
        class_names = json.load(fh)

    if class_names != dataset_classes:
        sys.exit(
            "ERROR: Class ordering mismatch between class_names.json and ImageFolder!\n"
            f"  class_names.json: {class_names}\n"
            f"  ImageFolder:      {dataset_classes}"
        )
    return class_names


def compute_class_weights(targets: list[int], num_classes: int, device: torch.device) -> torch.Tensor:
    """Inverse-frequency weights normalized around 1.0 to handle 9.38x imbalance."""
    counts = np.bincount(targets, minlength=num_classes).astype(np.float32)
    if (counts == 0).any():
        missing = np.where(counts == 0)[0].tolist()
        sys.exit(f"ERROR: Empty class(es) in train/ split at indices: {missing}")

    total = counts.sum()
    weights = total / (num_classes * counts)
    return torch.tensor(weights, dtype=torch.float32, device=device)


def build_model(num_classes: int) -> nn.Module:
    weights = models.MobileNet_V3_Small_Weights.DEFAULT
    model = models.mobilenet_v3_small(weights=weights)
    in_features = model.classifier[3].in_features
    model.classifier[3] = nn.Linear(in_features, num_classes)
    return model


def run_epoch(
    model: nn.Module,
    loader: DataLoader,
    criterion: nn.Module,
    device: torch.device,
    optimizer: torch.optim.Optimizer | None = None,
) -> tuple[float, float, float, float, list[int], list[int]]:
    is_train = optimizer is not None
    model.train(is_train)

    total_loss = 0.0
    total_samples = 0
    top3_correct = 0
    all_preds: list[int] = []
    all_targets: list[int] = []

    with torch.set_grad_enabled(is_train):
        for images, targets in loader:
            images = images.to(device, non_blocking=True)
            targets = targets.to(device, non_blocking=True)

            if is_train:
                optimizer.zero_grad(set_to_none=True)

            logits = model(images)
            loss = criterion(logits, targets)

            if is_train:
                loss.backward()
                optimizer.step()

            batch_size = targets.size(0)
            total_loss += loss.item() * batch_size
            total_samples += batch_size

            preds = logits.argmax(dim=1)
            all_preds.extend(preds.cpu().tolist())
            all_targets.extend(targets.cpu().tolist())

            k = min(3, logits.size(1))
            topk_indices = logits.topk(k, dim=1).indices
            top3_correct += (topk_indices == targets.unsqueeze(1)).any(dim=1).sum().item()

    avg_loss = total_loss / max(1, total_samples)
    targets_arr = np.array(all_targets)
    preds_arr = np.array(all_preds)
    top1_acc = float((preds_arr == targets_arr).mean())
    top3_acc = top3_correct / max(1, total_samples)
    macro_f1 = float(f1_score(all_targets, all_preds, average="macro", zero_division=0))
    return avg_loss, top1_acc, top3_acc, macro_f1, all_targets, all_preds


def save_confusion_matrix(
    targets: list[int], preds: list[int], class_names: list[str], out_path: Path
) -> np.ndarray:
    cm = confusion_matrix(targets, preds, labels=list(range(len(class_names))))
    fig, ax = plt.subplots(figsize=(12, 10))
    im = ax.imshow(cm, interpolation="nearest", cmap="Blues")
    fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
    ax.set(
        xticks=np.arange(len(class_names)),
        yticks=np.arange(len(class_names)),
        xticklabels=class_names,
        yticklabels=class_names,
        ylabel="True Species",
        xlabel="Predicted Species",
        title="BioDex Test Set Confusion Matrix (MobileNetV3-Small)",
    )
    plt.setp(ax.get_xticklabels(), rotation=45, ha="right", rotation_mode="anchor", fontsize=8)
    plt.setp(ax.get_yticklabels(), fontsize=8)

    thresh = cm.max() / 2.0 if cm.max() > 0 else 0.5
    for i in range(cm.shape[0]):
        for j in range(cm.shape[1]):
            if cm[i, j] > 0:
                ax.text(
                    j,
                    i,
                    format(cm[i, j], "d"),
                    ha="center",
                    va="center",
                    fontsize=7,
                    color="white" if cm[i, j] > thresh else "black",
                )

    fig.tight_layout()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=150)
    plt.close(fig)
    return cm


def report_look_alike_pairs(cm: np.ndarray, class_names: list[str]) -> dict[str, dict[str, int]]:
    print("\n--- Look-Alike Pair Confusion Check ---")
    idx_map = {name: i for i, name in enumerate(class_names)}
    summary: dict[str, dict[str, int]] = {}
    for a, b in LOOK_ALIKE_PAIRS:
        if a not in idx_map or b not in idx_map:
            continue
        ia, ib = idx_map[a], idx_map[b]
        a_total = int(cm[ia].sum())
        b_total = int(cm[ib].sum())
        a_as_b = int(cm[ia, ib])
        b_as_a = int(cm[ib, ia])
        pair_key = f"{a}_vs_{b}"
        summary[pair_key] = {
            f"{a}_correct": int(cm[ia, ia]),
            f"{a}_total": a_total,
            f"{a}_predicted_as_{b}": a_as_b,
            f"{b}_correct": int(cm[ib, ib]),
            f"{b}_total": b_total,
            f"{b}_predicted_as_{a}": b_as_a,
        }
        print(
            f"  {a} ({cm[ia, ia]}/{a_total} correct, {a_as_b} -> {b}) | "
            f"{b} ({cm[ib, ib]}/{b_total} correct, {b_as_a} -> {a})"
        )
    return summary


def evaluate_ood(
    model: nn.Module,
    ood_dir: Path,
    eval_tf: transforms.Compose,
    class_names: list[str],
    device: torch.device,
    threshold: float,
) -> dict:
    print(f"\n--- OOD Overconfidence Check (threshold={threshold:.2f}) ---")
    if not ood_dir.is_dir():
        print(f"OOD directory not found at {ood_dir} (skipping).")
        return {"skipped": True}

    ood_files = sorted(
        p for p in ood_dir.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS
    )
    model.eval()
    below_threshold = 0
    above_examples: list[dict] = []
    valid_count = 0

    with torch.no_grad():
        for path in ood_files:
            try:
                with Image.open(path) as img:
                    tensor = eval_tf(img.convert("RGB")).unsqueeze(0).to(device)
            except (UnidentifiedImageError, OSError, ValueError):
                print(f"  [OOD CORRUPT SKIPPED] {path.name}")
                continue

            valid_count += 1
            probs = torch.softmax(model(tensor), dim=1)[0]
            conf, idx = torch.max(probs, dim=0)
            conf_val = float(conf.item())
            pred_name = class_names[int(idx.item())]

            if conf_val < threshold:
                below_threshold += 1
            else:
                above_examples.append(
                    {"file": path.name, "predicted": pred_name, "confidence": round(conf_val, 4)}
                )

    pct_rejected = (below_threshold / valid_count * 100.0) if valid_count else 0.0
    print(
        f"Rejected below {threshold:.2f}: {below_threshold}/{valid_count} ({pct_rejected:.1f}%)"
    )
    if above_examples:
        print(f"Overconfident OOD images (>= {threshold:.2f}): {len(above_examples)}")
        for ex in sorted(above_examples, key=lambda x: x["confidence"], reverse=True):
            print(f"  - {ex['file']}: {ex['predicted']} ({ex['confidence']:.2%})")
    else:
        print("OK: All valid OOD images fell below the confidence threshold.")

    return {
        "total_valid": valid_count,
        "rejected_below_threshold": below_threshold,
        "rejected_pct": round(pct_rejected, 2),
        "threshold": threshold,
        "overconfident_examples": above_examples,
    }


def main() -> None:
    args = parse_args()
    set_seed(args.seed)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Device: {device} | Seed: {args.seed} | Epochs: {args.epochs} | LR: {args.lr}")

    train_tf, eval_tf = build_transforms()

    train_ds = datasets.ImageFolder(args.data_dir / "train", transform=train_tf)
    val_ds = datasets.ImageFolder(args.data_dir / "val", transform=eval_tf)
    test_ds = datasets.ImageFolder(args.data_dir / "test", transform=eval_tf)

    class_names = load_class_names(args.checkpoints_dir, train_ds.classes)
    if val_ds.classes != class_names or test_ds.classes != class_names:
        sys.exit("ERROR: train/val/test folders do not share identical class ordering.")

    num_classes = len(class_names)
    print(
        f"Loaded {num_classes} classes | "
        f"train={len(train_ds)}, val={len(val_ds)}, test={len(test_ds)}"
    )

    class_weights = compute_class_weights(train_ds.targets, num_classes, device)
    train_counts = np.bincount(train_ds.targets, minlength=num_classes)
    min_idx, max_idx = int(train_counts.argmin()), int(train_counts.argmax())
    print(
        f"Train imbalance: min={class_names[min_idx]} ({train_counts[min_idx]} imgs, "
        f"weight={class_weights[min_idx]:.2f}) | "
        f"max={class_names[max_idx]} ({train_counts[max_idx]} imgs, "
        f"weight={class_weights[max_idx]:.2f})"
    )

    pin_memory = device.type == "cuda"
    train_loader = DataLoader(
        train_ds,
        batch_size=args.batch_size,
        shuffle=True,
        num_workers=args.num_workers,
        pin_memory=pin_memory,
    )
    val_loader = DataLoader(
        val_ds,
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.num_workers,
        pin_memory=pin_memory,
    )
    test_loader = DataLoader(
        test_ds,
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.num_workers,
        pin_memory=pin_memory,
    )

    model = build_model(num_classes).to(device)
    criterion = nn.CrossEntropyLoss(weight=class_weights)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)

    args.checkpoints_dir.mkdir(parents=True, exist_ok=True)
    best_ckpt_path = args.checkpoints_dir / "best_mobilenetv3.pth"
    best_val_f1 = -1.0
    history: list[dict] = []

    print("\n--- Starting Training ---")
    for epoch in range(1, args.epochs + 1):
        tr_loss, tr_acc, tr_top3, tr_f1, _, _ = run_epoch(
            model, train_loader, criterion, device, optimizer=optimizer
        )
        va_loss, va_acc, va_top3, va_f1, _, _ = run_epoch(
            model, val_loader, criterion, device, optimizer=None
        )
        scheduler.step()

        row = {
            "epoch": epoch,
            "train_loss": round(tr_loss, 4),
            "train_acc": round(tr_acc, 4),
            "train_f1": round(tr_f1, 4),
            "val_loss": round(va_loss, 4),
            "val_acc": round(va_acc, 4),
            "val_top3": round(va_top3, 4),
            "val_f1": round(va_f1, 4),
            "lr": round(scheduler.get_last_lr()[0], 6),
        }
        history.append(row)

        marker = ""
        if va_f1 > best_val_f1:
            best_val_f1 = va_f1
            torch.save(
                {
                    "architecture": "mobilenet_v3_small",
                    "model_version": "mobilenetv3_small_v1",
                    "epoch": epoch,
                    "val_macro_f1": va_f1,
                    "val_acc": va_acc,
                    "val_top3": va_top3,
                    "class_names": class_names,
                    "preprocess": {
                        "resize": 256,
                        "center_crop": 224,
                        "mean": IMAGENET_MEAN,
                        "std": IMAGENET_STD,
                    },
                    "model_state_dict": model.state_dict(),
                },
                best_ckpt_path,
            )
            marker = "  *BEST*"

        print(
            f"Epoch {epoch:02d}/{args.epochs} | "
            f"tr_loss={tr_loss:.3f} tr_acc={tr_acc:.3f} tr_f1={tr_f1:.3f} | "
            f"va_loss={va_loss:.3f} va_acc={va_acc:.3f} va_f1={va_f1:.3f}{marker}"
        )

    print(f"\nSaved best checkpoint (val_macro_f1={best_val_f1:.4f}) -> {best_ckpt_path}")

    # Reload best checkpoint for final held-out test/ and ood/ evaluation
    ckpt = torch.load(best_ckpt_path, map_location=device)
    model.load_state_dict(ckpt["model_state_dict"])

    eval_criterion = nn.CrossEntropyLoss()
    te_loss, te_acc, te_top3, te_f1, te_targets, te_preds = run_epoch(
        model, test_loader, eval_criterion, device, optimizer=None
    )

    print("\n=== Held-Out TEST Set Results ===")
    print(f"Best Val Epoch : {ckpt['epoch']} (val_macro_f1={ckpt['val_macro_f1']:.4f})")
    print(f"Test Loss      : {te_loss:.4f}")
    print(f"Test Top-1 Acc : {te_acc:.4f} ({te_acc * 100:.2f}%)")
    print(f"Test Top-3 Acc : {te_top3:.4f} ({te_top3 * 100:.2f}%)")
    print(f"Test Macro-F1  : {te_f1:.4f}")

    print("\n--- Per-Class Classification Report ---")
    report_text = classification_report(
        te_targets, te_preds, target_names=class_names, digits=3, zero_division=0
    )
    print(report_text)

    cm_path = args.checkpoints_dir / "confusion_matrix.png"
    cm = save_confusion_matrix(te_targets, te_preds, class_names, cm_path)
    print(f"Saved confusion matrix -> {cm_path}")

    pair_summary = report_look_alike_pairs(cm, class_names)
    ood_summary = evaluate_ood(
        model, args.ood_dir, eval_tf, class_names, device, args.threshold
    )

    metrics_path = args.checkpoints_dir / "metrics.json"
    with metrics_path.open("w", encoding="utf-8") as fh:
        json.dump(
            {
                "model_version": "mobilenetv3_small_v1",
                "seed": args.seed,
                "best_epoch": ckpt["epoch"],
                "val_macro_f1": round(ckpt["val_macro_f1"], 4),
                "test_loss": round(te_loss, 4),
                "test_top1_acc": round(te_acc, 4),
                "test_top3_acc": round(te_top3, 4),
                "test_macro_f1": round(te_f1, 4),
                "look_alike_pairs": pair_summary,
                "ood": ood_summary,
                "history": history,
            },
            fh,
            indent=2,
        )
        fh.write("\n")
    print(f"Saved metrics summary -> {metrics_path}")


if __name__ == "__main__":
    main()
