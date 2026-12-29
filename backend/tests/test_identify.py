from __future__ import annotations

import io
from typing import Any

from fastapi.testclient import TestClient
from PIL import Image

from app import classifier, main, predictor

client = TestClient(main.app)


def _make_image_bytes(fmt: str = "PNG", size: tuple[int, int] = (32, 32)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color=(90, 140, 100)).save(buf, format=fmt)
    return buf.getvalue()


def _mock_classify(
    image: Image.Image, top_k: int = 3
) -> list[dict[str, Any]]:
    _ = image
    ranking = [
        {"species_id": "amata_polymorpha", "confidence": 0.72},
        {"species_id": "vespa_tropica", "confidence": 0.21},
        {"species_id": "polistes_wattii", "confidence": 0.07},
    ]
    return ranking[:top_k]


def test_health_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert isinstance(data["modelVersion"], str)
    assert len(data["modelVersion"]) > 0


def test_identify_valid_image_matches_contract(monkeypatch: Any) -> None:
    monkeypatch.setattr(classifier, "classify", _mock_classify)
    img_bytes = _make_image_bytes("JPEG")
    response = client.post(
        "/identify",
        files={"file": ("sample.jpg", img_bytes, "image/jpeg")},
    )
    assert response.status_code == 200
    data = response.json()

    assert set(["status", "topPredictions", "details", "gradCamImage"]).issubset(
        data.keys()
    )
    assert data["status"] == "identified"
    assert data["gradCamImage"] is None

    preds = data["topPredictions"]
    assert isinstance(preds, list) and len(preds) == 3
    for pred in preds:
        assert set(["speciesId", "commonName", "confidence"]).issubset(pred.keys())
        assert pred["speciesId"] in main.SPECIES_DB

    top_entry = main.SPECIES_DB[preds[0]["speciesId"]]
    details = data["details"]
    assert details["scientificName"] == top_entry["scientific_name"]
    assert details["rarity"] == top_entry["rarity"]
    assert details["safety"] == top_entry["safety_level"]
    assert details["regions"] == top_entry["regions"]
    assert details["habitat"] == top_entry["habitat"]


def test_identify_invalid_mime_type_returns_400() -> None:
    response = client.post(
        "/identify",
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert response.status_code == 400
    data = response.json()
    assert data["error"] == "invalid_mime_type"
    assert "JPEG" in data["message"]


def test_identify_corrupt_image_returns_400() -> None:
    response = client.post(
        "/identify",
        files={"file": ("broken.png", b"not-a-real-png", "image/png")},
    )
    assert response.status_code == 400
    data = response.json()
    assert data["error"] == "invalid_image"


def test_identify_oversized_file_returns_413() -> None:
    oversized = b"\x00" * (main.MAX_FILE_SIZE_BYTES + 1)
    response = client.post(
        "/identify",
        files={"file": ("big.jpg", oversized, "image/jpeg")},
    )
    assert response.status_code == 413
    data = response.json()
    assert data["error"] == "file_too_large"
    assert "5 MB" in data["message"]


def test_identify_low_confidence_threshold(monkeypatch: Any) -> None:
    monkeypatch.setattr(classifier, "classify", _mock_classify)
    monkeypatch.setenv("CONFIDENCE_THRESHOLD", "0.85")
    img_bytes = _make_image_bytes("WEBP")
    response = client.post(
        "/identify",
        files={"file": ("sample.webp", img_bytes, "image/webp")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "low_confidence"
    assert data["details"]["scientificName"] == "Uncertain"
    assert "safetyWarning" in data
    assert data["safetyWarning"]["safety"] == "Venomous"


def test_runner_up_venomous_warning_triggered(monkeypatch: Any) -> None:
    monkeypatch.setattr(classifier, "classify", _mock_classify)
    img_bytes = _make_image_bytes("PNG")
    response = client.post(
        "/identify",
        files={"file": ("insect.png", img_bytes, "image/png")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "identified"
    assert data["details"]["safety"] == "Harmless"
    assert "safetyWarning" in data
    warning = data["safetyWarning"]
    assert warning["speciesId"] == "vespa_tropica"
    assert warning["safety"] == "Venomous"
    assert warning["confidence"] >= 0.15
    assert "Greater Banded Hornet" in warning["message"]


def test_runner_up_venomous_below_threshold_no_warning(monkeypatch: Any) -> None:
    def fake_predict(
        image: Image.Image, species_db: dict[str, dict[str, Any]]
    ) -> list[dict[str, Any]]:
        _ = (image, species_db)
        return [
            {
                "speciesId": "amata_polymorpha",
                "commonName": "Wasp Moth",
                "confidence": 0.85,
            },
            {
                "speciesId": "vespa_tropica",
                "commonName": "Greater Banded Hornet",
                "confidence": 0.10,
            },
            {
                "speciesId": "polistes_wattii",
                "commonName": "Indian Paper Wasp",
                "confidence": 0.05,
            },
        ]

    monkeypatch.setattr(predictor, "predict", fake_predict)
    img_bytes = _make_image_bytes("PNG")
    response = client.post(
        "/identify",
        files={"file": ("safe.png", img_bytes, "image/png")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "identified"
    assert "safetyWarning" not in data


def test_identify_include_gradcam_returns_data_url(monkeypatch: Any) -> None:
    fake_overlay = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII="

    def fake_classify_with_gradcam(
        image: Image.Image, top_k: int = 3
    ) -> tuple[list[dict[str, Any]], str]:
        return _mock_classify(image, top_k=top_k), fake_overlay

    monkeypatch.setattr(classifier, "classify_with_gradcam", fake_classify_with_gradcam)
    img_bytes = _make_image_bytes("JPEG")
    response = client.post(
        "/identify",
        files={"file": ("sample.jpg", img_bytes, "image/jpeg")},
        data={"include_gradcam": "true"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "identified"
    assert data["gradCamImage"] == fake_overlay
    assert data["gradCamImage"].startswith("data:image/png;base64,")
