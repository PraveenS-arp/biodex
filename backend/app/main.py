"""BioDex FastAPI backend."""

from __future__ import annotations

import io
import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field, field_validator

from app import explainer, predictor

BASE_DIR = Path(__file__).resolve().parent.parent
SPECIES_DB_PATH = Path(__file__).resolve().parent / "data" / "species_db.json"

load_dotenv(BASE_DIR / ".env")

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
RUNNER_UP_WARNING_THRESHOLD = 0.15


def _load_species_db() -> dict[str, dict[str, Any]]:
    with SPECIES_DB_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _get_allowed_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


def _get_model_version() -> str:
    return os.getenv("MODEL_VERSION", "mobilenetv3_small_v1")


def _get_confidence_threshold() -> float:
    raw = os.getenv("CONFIDENCE_THRESHOLD", "0.60")
    try:
        return float(raw)
    except ValueError:
        return 0.60


SPECIES_DB = _load_species_db()

app = FastAPI(title="BioDex API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _error_response(status_code: int, error: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": error, "message": message},
    )


def _build_details(
    top_entry: dict[str, Any],
    status: str,
) -> dict[str, Any]:
    if status == "low_confidence":
        return {
            "commonName": "Uncertain Match",
            "scientificName": "Uncertain",
            "rarity": "Unknown",
            "safety": "Caution",
            "regions": top_entry.get("regions", []),
            "habitat": "Try retaking the photo in bright light with the subject centered.",
            "fallbackSummary": (
                "Confidence is too low to confirm the species. "
                "Treat any unidentified wildlife with caution and keep a safe distance."
            ),
        }

    return {
        "commonName": top_entry["common_name"],
        "scientificName": top_entry["scientific_name"],
        "rarity": top_entry["rarity"],
        "safety": top_entry["safety_level"],
        "regions": top_entry.get("regions", []),
        "habitat": top_entry["habitat"],
        "fallbackSummary": top_entry["short_summary"],
    }


def _build_safety_warning(
    top_predictions: list[dict[str, Any]],
    top_entry: dict[str, Any],
    status: str,
) -> dict[str, Any] | None:
    should_check = (
        top_entry.get("safety_level") == "Harmless" or status == "low_confidence"
    )
    if not should_check:
        return None

    for candidate in top_predictions[1:]:
        confidence = float(candidate.get("confidence", 0.0))
        if confidence < RUNNER_UP_WARNING_THRESHOLD:
            continue

        entry = SPECIES_DB.get(candidate.get("speciesId", ""))
        if not entry or entry.get("safety_level") != "Venomous":
            continue

        pct = round(confidence * 100)
        return {
            "speciesId": entry["species_id"],
            "commonName": entry["common_name"],
            "scientificName": entry["scientific_name"],
            "confidence": round(confidence, 4),
            "safety": entry["safety_level"],
            "message": (
                f"Close look-alike warning: this photo also resembles the venomous "
                f"{entry['common_name']} ({pct}% match). {entry['safety_note']}"
            ),
        }

    return None


@app.get("/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "modelVersion": _get_model_version(),
    }


class AskRequest(BaseModel):
    species_id: str = Field(..., min_length=1, max_length=100)
    question: str = Field(..., min_length=1, max_length=300)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)

    @field_validator("species_id", "question")
    @classmethod
    def strip_and_reject_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned


@app.post("/ask")
def ask(body: AskRequest) -> JSONResponse:
    entry = SPECIES_DB.get(body.species_id)
    if not entry:
        return _error_response(
            status_code=404,
            error="unknown_species",
            message=f"Unknown species_id: {body.species_id}",
        )

    result = explainer.answer_question(
        entry=entry,
        question=body.question,
        confidence=body.confidence,
    )
    return JSONResponse(status_code=200, content=result)


@app.post("/identify")
async def identify(
    file: UploadFile = File(...),
    include_gradcam: bool = Form(False),
) -> JSONResponse:
    content_type = (file.content_type or "").split(";")[0].strip().lower()
    if content_type not in ALLOWED_MIME_TYPES:
        return _error_response(
            status_code=400,
            error="invalid_mime_type",
            message="Unsupported format. Please upload a JPEG, PNG, or WebP image.",
        )

    raw_bytes = await file.read(MAX_FILE_SIZE_BYTES + 1)
    if not raw_bytes:
        return _error_response(
            status_code=400,
            error="invalid_image",
            message="Uploaded file is empty.",
        )

    if len(raw_bytes) > MAX_FILE_SIZE_BYTES:
        return _error_response(
            status_code=413,
            error="file_too_large",
            message="Image exceeds the 5 MB limit.",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as probe:
            probe.verify()
        with Image.open(io.BytesIO(raw_bytes)) as decoded:
            image = decoded.convert("RGB")
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError):
        return _error_response(
            status_code=400,
            error="invalid_image",
            message="Uploaded file is corrupted or not a valid image.",
        )

    gradcam_image: str | None = None
    if include_gradcam:
        top_predictions, gradcam_image = predictor.predict_with_gradcam(
            image, SPECIES_DB
        )
    else:
        top_predictions = predictor.predict(image, SPECIES_DB)

    if not top_predictions:
        return _error_response(
            status_code=500,
            error="inference_failed",
            message="Model returned no predictions.",
        )

    top_prediction = top_predictions[0]
    top_entry = SPECIES_DB.get(top_prediction["speciesId"])
    if not top_entry:
        return _error_response(
            status_code=500,
            error="inference_failed",
            message="Predicted species is missing from the grounded database.",
        )

    threshold = _get_confidence_threshold()
    status = (
        "low_confidence"
        if float(top_prediction["confidence"]) < threshold
        else "identified"
    )

    payload: dict[str, Any] = {
        "status": status,
        "topPredictions": top_predictions,
        "details": _build_details(top_entry, status),
        "gradCamImage": gradcam_image,
    }

    safety_warning = _build_safety_warning(top_predictions, top_entry, status)
    if safety_warning is not None:
        payload["safetyWarning"] = safety_warning

    return JSONResponse(status_code=200, content=payload)
