"""MobileNetV3-Small CPU inference module with lazy singleton loading.

Enforces strict train/serve preprocessing parity with `ml/train.py`:
  ImageOps.exif_transpose(image.convert("RGB"))
  -> Resize(256) -> CenterCrop(224) -> ToTensor() -> Normalize(ImageNet mean/std)
"""

from __future__ import annotations

import base64
import io
import json
import os
import threading
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
import numpy as np
from PIL import Image, ImageOps
import torch
import torch.nn as nn
from torchvision import models, transforms

BACKEND_DIR = Path(__file__).resolve().parent.parent
CLASS_NAMES_PATH = Path(__file__).resolve().parent / "weights" / "class_names.json"

load_dotenv(BACKEND_DIR / ".env")

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

_CROP_TRANSFORM = transforms.Compose(
    [
        transforms.Resize(256),
        transforms.CenterCrop(224),
    ]
)

_TENSOR_TRANSFORM = transforms.Compose(
    [
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ]
)

# Cached singleton state (loaded once per server process)
_MODEL: nn.Module | None = None
_CLASS_NAMES: list[str] | None = None
_MODEL_PATH: Path | None = None
_GRADCAM_LOCK = threading.Lock()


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


def _prepare_cropped_image(image: Image.Image) -> Image.Image:
    """Apply EXIF orientation fix, RGB conversion, Resize(256) and CenterCrop(224)."""
    rgb_image = ImageOps.exif_transpose(image.convert("RGB"))
    return _CROP_TRANSFORM(rgb_image)


def preprocess(image: Image.Image) -> torch.Tensor:
    """Apply EXIF orientation fix, RGB conversion, and eval transforms."""
    return _TENSOR_TRANSFORM(_prepare_cropped_image(image)).unsqueeze(0)


def _apply_colormap(cam_01: np.ndarray) -> np.ndarray:
    """Map a [0, 1] 2D array to RGB uint8 using a pure NumPy jet-like ramp."""
    r = np.clip(1.5 - np.abs(4.0 * cam_01 - 3.0), 0.0, 1.0)
    g = np.clip(1.5 - np.abs(4.0 * cam_01 - 2.0), 0.0, 1.0)
    b = np.clip(1.5 - np.abs(4.0 * cam_01 - 1.0), 0.0, 1.0)
    rgb = np.stack([r, g, b], axis=-1)
    return (rgb * 255.0).astype(np.uint8)


def _encode_gradcam_overlay(
    cropped_rgb: Image.Image, cam_map: np.ndarray, alpha: float = 0.45
) -> str:
    """Blend normalized Grad-CAM map onto the exact 224x224 crop the model saw."""
    min_val = float(cam_map.min())
    max_val = float(cam_map.max())
    if max_val - min_val > 1e-8:
        norm = (cam_map - min_val) / (max_val - min_val)
    else:
        norm = np.zeros_like(cam_map, dtype=np.float32)

    heat_gray = Image.fromarray((norm * 255.0).astype(np.uint8), mode="L").resize(
        cropped_rgb.size, resample=Image.Resampling.BILINEAR
    )
    heat_norm = np.asarray(heat_gray, dtype=np.float32) / 255.0
    heat_rgb = _apply_colormap(heat_norm).astype(np.float32)

    base_rgb = np.asarray(cropped_rgb, dtype=np.float32)
    blended = np.clip((1.0 - alpha) * base_rgb + alpha * heat_rgb, 0.0, 255.0).astype(
        np.uint8
    )

    buf = io.BytesIO()
    Image.fromarray(blended, mode="RGB").save(buf, format="PNG")
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def _format_topk(
    probs: torch.Tensor, class_names: list[str], top_k: int
) -> list[dict[str, Any]]:
    k = max(1, min(top_k, len(class_names)))
    top_probs, top_indices = torch.topk(probs, k=k)
    return [
        {"species_id": class_names[idx], "confidence": round(float(prob), 4)}
        for prob, idx in zip(top_probs.tolist(), top_indices.tolist())
    ]


def classify(image: Image.Image, top_k: int = 3) -> list[dict[str, Any]]:
    """Fast CPU inference path returning top-k `{species_id, confidence}` dicts."""
    model, class_names = _load_singleton()
    tensor = preprocess(image)

    with torch.no_grad():
        logits = model(tensor)
        probs = torch.softmax(logits, dim=1)[0]

    return _format_topk(probs, class_names, top_k)


def classify_with_gradcam(
    image: Image.Image, top_k: int = 3
) -> tuple[list[dict[str, Any]], str]:
    """Run CPU inference + thread-safe Grad-CAM overlay on the exact 224x224 crop."""
    model, class_names = _load_singleton()
    cropped_rgb = _prepare_cropped_image(image)
    tensor = _TENSOR_TRANSFORM(cropped_rgb).unsqueeze(0)

    activations: list[torch.Tensor] = []
    gradients: list[torch.Tensor] = []
    target_layer = model.features[-1]

    def forward_hook(_module: nn.Module, _inputs: Any, output: torch.Tensor) -> None:
        activations.append(output.detach())

    def backward_hook(
        _module: nn.Module, _grad_in: Any, grad_out: tuple[torch.Tensor, ...]
    ) -> None:
        if grad_out and grad_out[0] is not None:
            gradients.append(grad_out[0].detach())

    with _GRADCAM_LOCK:
        fwd_handle = target_layer.register_forward_hook(forward_hook)
        bwd_handle = target_layer.register_full_backward_hook(backward_hook)
        try:
            model.zero_grad(set_to_none=True)
            tensor.requires_grad_(True)
            logits = model(tensor)
            probs = torch.softmax(logits, dim=1)[0]
            top_idx = int(torch.argmax(probs).item())

            logits[0, top_idx].backward()

            if not activations or not gradients:
                raise RuntimeError("Grad-CAM hooks did not capture activations/gradients.")

            act = activations[0]  # (1, C, H, W)
            grad = gradients[0]   # (1, C, H, W)
            weights = grad.mean(dim=(2, 3), keepdim=True)
            cam = torch.relu((weights * act).sum(dim=1))[0]  # (H, W)
            cam_np = cam.cpu().numpy().astype(np.float32)

            overlay_url = _encode_gradcam_overlay(cropped_rgb, cam_np)
            results = _format_topk(probs.detach(), class_names, top_k)
        finally:
            fwd_handle.remove()
            bwd_handle.remove()
            model.zero_grad(set_to_none=True)

    return results, overlay_url
