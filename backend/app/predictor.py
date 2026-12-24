"""Swappable species prediction module.

Currently returns deterministic top-3 mock predictions using species IDs from
`species_db.json`. Replace the implementation of `predict()` when loading
fine-tuned MobileNetV3 weights.
"""

from __future__ import annotations

from typing import Any

from PIL import Image


def predict(
    image: Image.Image,
    species_db: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Return top-3 predicted species sorted by descending confidence."""
    _ = image  # Reserved for real model preprocessing & inference.

    mock_ranking = [
        ("lycodon_aulicus", 0.72),
        ("bungarus_caeruleus", 0.21),
        ("calotes_versicolor", 0.07),
    ]

    predictions: list[dict[str, Any]] = []
    for species_id, confidence in mock_ranking:
        entry = species_db.get(species_id)
        if not entry:
            continue
        predictions.append(
            {
                "speciesId": entry["species_id"],
                "commonName": entry["common_name"],
                "confidence": round(float(confidence), 4),
            }
        )

    predictions.sort(key=lambda item: item["confidence"], reverse=True)
    return predictions[:3]
