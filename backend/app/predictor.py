"""Swappable species prediction adapter.

Delegates image classification to `app.classifier` and maps raw
`{species_id, confidence}` predictions to the grounded `POST /identify` shape.
"""

from __future__ import annotations

from typing import Any

from PIL import Image

from app import classifier


def _map_predictions(
    raw_predictions: list[dict[str, Any]],
    species_db: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    predictions: list[dict[str, Any]] = []
    for item in raw_predictions:
        species_id = item.get("species_id", "")
        entry = species_db.get(species_id)
        if not entry:
            continue
        predictions.append(
            {
                "speciesId": entry["species_id"],
                "commonName": entry["common_name"],
                "confidence": round(float(item.get("confidence", 0.0)), 4),
            }
        )

    predictions.sort(key=lambda item: item["confidence"], reverse=True)
    return predictions[:3]


def predict(
    image: Image.Image,
    species_db: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Return top-3 predicted species sorted by descending confidence."""
    raw_predictions = classifier.classify(image, top_k=3)
    return _map_predictions(raw_predictions, species_db)


def predict_with_gradcam(
    image: Image.Image,
    species_db: dict[str, dict[str, Any]],
) -> tuple[list[dict[str, Any]], str]:
    """Return top-3 predictions plus a base64 PNG Grad-CAM overlay data URL."""
    raw_predictions, gradcam_image = classifier.classify_with_gradcam(image, top_k=3)
    return _map_predictions(raw_predictions, species_db), gradcam_image
