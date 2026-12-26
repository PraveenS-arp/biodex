"""Swappable species prediction adapter.

Delegates image classification to `app.classifier.classify()` and maps raw
`{species_id, confidence}` predictions to the grounded `POST /identify` shape.
"""

from __future__ import annotations

from typing import Any

from PIL import Image

from app import classifier


def predict(
    image: Image.Image,
    species_db: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Return top-3 predicted species sorted by descending confidence."""
    raw_predictions = classifier.classify(image, top_k=3)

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
