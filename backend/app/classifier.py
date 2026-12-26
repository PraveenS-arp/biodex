"""MobileNetV3-Small CPU inference module with lazy singleton loading.

Enforces strict train/serve preprocessing parity with `ml/train.py`:
  ImageOps.exif_transpose(image.convert("RGB"))
  -> Resize(256) -> CenterCrop(224) -> ToTensor() -> Normalize(ImageNet mean/std)
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from PIL import Image, ImageOps
import torch
import torch.nn as nn
from torchvision import models, transforms

BACKEND_DIR = Path(__file__).resolve().parent.parent
CLASS_NAMES_PATH = Path(__file__).resolve().parent / "weights" / "class_names.json"

load_dotenv(BACKEND_DIR / ".env")

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

_EVAL_TRANSFORM = transforms.Compose(
    [
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ]
)

# Cached singleton state (loaded once per server process)
_MODEL: nn.Module | None = None
_CLASS_NAMES: list[str] | None = None
_MODEL_PATH: Path | None = None


def _resolve_model_path() -> Path:
    raw_path = os.getenv("MODEL_PATH", "app/weights/best_mobilenetv3.pth")
    path = Path(raw_path)
    if not path.is_absolute():
        path = (BACKEND_DIR / path).resolve()
    return path


def _load_class_names() -> list[str]:
    if not CLASS_NAMES_PATH.is_file():
        raise FileNotFoundError(f"class_names.json not found at {CLASS_NAMES_PATH}")
    with CLASS_NAMES_PATH.open("r", encoding="utf-8") as fh:
        class_names = json.load(fh)
    if not isinstance(class_names, list) or not class_names:
        raise ValueError(f"Invalid class_names.json content at {CLASS_NAMES_PATH}")
    return class_names


def _build_model(num_classes: int) -> nn.Module:
    model = models.mobilenet_v3_small(weights=None)
    in_features = model.classifier[3].in_features
    model.classifier[3] = nn.Linear(in_features, num_classes)
    return model


def _load_singleton() -> tuple[nn.Module, list[str]]:
    global _MODEL, _CLASS_NAMES, _MODEL_PATH

    model_path = _resolve_model_path()
    if _MODEL is not None and _CLASS_NAMES is not None and _MODEL_PATH == model_path:
        return _MODEL, _CLASS_NAMES

    if not model_path.is_file():
        raise FileNotFoundError(f"Model weights not found at {model_path}")

    class_names = _load_class_names()
    checkpoint = torch.load(model_path, map_location="cpu", weights_only=True)

    ckpt_classes = checkpoint.get("class_names")
    if ckpt_classes is not None and ckpt_classes != class_names:
        raise ValueError(
            "Checkpoint class_names do not match backend/app/weights/class_names.json order."
        )

    state_dict = checkpoint.get("model_state_dict", checkpoint)
    model = _build_model(num_classes=len(class_names))
    model.load_state_dict(state_dict)
    model.to("cpu")
    model.eval()

    _MODEL = model
    _CLASS_NAMES = class_names
    _MODEL_PATH = model_path
    return model, class_names


def preprocess(image: Image.Image) -> torch.Tensor:
    """Apply EXIF orientation fix, RGB conversion, and eval transforms."""
    rgb_image = ImageOps.exif_transpose(image.convert("RGB"))
    return _EVAL_TRANSFORM(rgb_image).unsqueeze(0)


def classify(image: Image.Image, top_k: int = 3) -> list[dict[str, Any]]:
    """Run CPU inference and return top-k `{species_id, confidence}` dicts."""
    model, class_names = _load_singleton()
    tensor = preprocess(image)

    with torch.no_grad():
        logits = model(tensor)
        probs = torch.softmax(logits, dim=1)[0]

    k = max(1, min(top_k, len(class_names)))
    top_probs, top_indices = torch.topk(probs, k=k)

    results: list[dict[str, Any]] = []
    for prob, idx in zip(top_probs.tolist(), top_indices.tolist()):
        results.append(
            {
                "species_id": class_names[idx],
                "confidence": round(float(prob), 4),
            }
        )
    return results
