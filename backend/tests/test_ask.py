from __future__ import annotations

import types as pytypes
from typing import Any

from fastapi.testclient import TestClient

from app import main

client = TestClient(main.app)


def test_ask_unknown_species_returns_404() -> None:
    response = client.post(
        "/ask",
        json={"species_id": "nonexistent_bug", "question": "Is it dangerous?"},
    )
    assert response.status_code == 404
    data = response.json()
    assert data["error"] == "unknown_species"


def test_ask_empty_question_returns_422() -> None:
    response = client.post(
        "/ask",
        json={"species_id": "vespa_tropica", "question": "   "},
    )
    assert response.status_code == 422


def test_ask_over_300_char_question_returns_422() -> None:
    response = client.post(
        "/ask",
        json={"species_id": "vespa_tropica", "question": "a" * 301},
    )
    assert response.status_code == 422


def test_ask_gemini_success(monkeypatch: Any) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "fake-test-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-4-hydrogen")

    class FakeInteractions:
        def create(self, **kwargs: Any) -> Any:
            assert kwargs["model"] == "gemini-4-hydrogen"
            assert kwargs["store"] is False
            assert kwargs["generation_config"] == {"thinking_level": "minimal"}
            assert "Vespa tropica" in kwargs["system_instruction"]
            return pytypes.SimpleNamespace(
                output_text="The Greater Banded Hornet is rated Venomous and should be observed from several meters away."
            )

    class FakeClient:
        def __init__(self, **kwargs: Any) -> None:
            _ = kwargs
            self.interactions = FakeInteractions()

    import google.genai

    monkeypatch.setattr(google.genai, "Client", FakeClient)

    response = client.post(
        "/ask",
        json={
            "species_id": "vespa_tropica",
            "question": "Is it dangerous?",
            "confidence": 0.91,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["species_id"] == "vespa_tropica"
    assert data["source"] == "gemini"
    assert "Greater Banded Hornet" in data["answer"]
    assert data["safety_reminder"]
    assert data["disclaimer"]


def test_ask_missing_api_key_returns_fallback(monkeypatch: Any) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "")
    response = client.post(
        "/ask",
        json={"species_id": "episyrphus_balteatus", "question": "Where does it live?"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["species_id"] == "episyrphus_balteatus"
    assert data["source"] == "fallback"
    assert "Gardens" in data["answer"]
    assert data["disclaimer"]


def test_ask_timeout_error_returns_fallback(monkeypatch: Any) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "fake-test-key")

    class FailingInteractions:
        def create(self, **kwargs: Any) -> Any:
            _ = kwargs
            raise TimeoutError("Request timed out")

    class FailingClient:
        def __init__(self, **kwargs: Any) -> None:
            _ = kwargs
            self.interactions = FailingInteractions()

    import google.genai

    monkeypatch.setattr(google.genai, "Client", FailingClient)

    response = client.post(
        "/ask",
        json={"species_id": "vespa_tropica", "question": "Is it dangerous?"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["species_id"] == "vespa_tropica"
    assert data["source"] == "fallback"
    assert "Venomous" in data["answer"]
    assert data["safety_reminder"]
    assert data["disclaimer"]
