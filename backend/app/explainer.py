"""Grounded Gemini Q&A explainer backed strictly by `species_db.json`.

Lazy-initializes the official `google-genai` SDK client inside the request
function so unit tests and offline environments never crash on import.
"""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen"
REQUEST_TIMEOUT_MS = 25_000
DISCLAIMER_TEXT = "Informational only. Never handle an unknown insect."


def _build_safety_reminder(entry: dict[str, Any]) -> str | None:
    safety = entry.get("safety_level", "Caution")
    if safety in ("Venomous", "Caution"):
        return entry.get("safety_note") or (
            f"Safety status: {safety}. Keep a respectful distance."
        )
    return None


def _build_system_instruction(entry: dict[str, Any]) -> str:
    grounded_json = json.dumps(entry, ensure_ascii=False, indent=2)
    return (
        "You are the BioDex Field Guide assistant. Answer the user's question "
        "STRICTLY using ONLY the verified species JSON below.\n\n"
        "Rules:\n"
        "- Reply in 2 to 4 concise, plain-language sentences.\n"
        "- NEVER invent, change, or override `safety_level` or `rarity`.\n"
        "- NEVER invent medical advice or treatment instructions beyond `safety_note`.\n"
        "- If the verified JSON does not contain the answer, say clearly that the "
        "current field-guide record does not cover that detail.\n\n"
        f"Verified species record:\n{grounded_json}"
    )


def _build_fallback_answer(entry: dict[str, Any], question: str) -> str:
    q = question.lower()
    name = entry.get("common_name", "This insect")

    if any(word in q for word in ("danger", "safe", "venom", "sting", "bite", "harm", "touch")):
        safety = entry.get("safety_level", "Caution")
        note = entry.get("safety_note", "Observe from a safe distance.")
        return f"{name} is rated {safety}. {note}"

    if any(word in q for word in ("live", "habitat", "where", "found", "region")):
        regions = ", ".join(entry.get("regions", [])) or "Unknown regions"
        habitat = entry.get("habitat", "Unknown habitat")
        active = entry.get("active_time", "Unknown activity period")
        return (
            f"{name} is found in {regions}. "
            f"Typical habitat: {habitat}. Active time: {active}."
        )

    if any(word in q for word in ("look-alike", "lookalike", "similar", "confus", "different", "difference")):
        look_alikes = entry.get("look_alike_ids", [])
        tips = entry.get("identification_tips", [])
        if look_alikes:
            others = ", ".join(s.replace("_", " ") for s in look_alikes)
            tip_text = f" Key clue: {tips[0]}" if tips else ""
            return f"{name} can be confused with: {others}.{tip_text}"
        return f"No close look-alike species are listed for {name} in the v1 field guide."

    if any(word in q for word in ("recogni", "identify", "trait", "spot", "feature", "color")):
        tips = entry.get("identification_tips", [])
        if tips:
            return f"Key traits for {name}: " + " ".join(tips[:3])
        return entry.get("short_summary", f"No identification traits listed for {name}.")

    summary = entry.get("short_summary", "")
    habitat = entry.get("habitat", "")
    safety = entry.get("safety_level", "Caution")
    return f"{summary} Safety rating: {safety}. Habitat: {habitat}."


def answer_question(
    entry: dict[str, Any],
    question: str,
    confidence: float | None = None,
) -> dict[str, Any]:
    """Answer a question strictly grounded in a single `species_db.json` entry."""
    _ = confidence  # Reserved for optional future prompt context.
    species_id = entry["species_id"]
    clean_question = question.strip()
    safety_reminder = _build_safety_reminder(entry)

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL

    answer: str | None = None
    source = "fallback"

    if api_key and api_key != "your_gemini_api_key_here":
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(
                api_key=api_key,
                http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS),
            )
            interaction = client.interactions.create(
                model=model_name,
                system_instruction=_build_system_instruction(entry),
                input=clean_question,
                generation_config={"thinking_level": "minimal"},
                store=False,
            )
            text = (getattr(interaction, "output_text", None) or "").strip()
            if text:
                answer = text
                source = "gemini"
        except Exception as exc:
            logger.warning("Gemini fallback triggered (%s): %s", type(exc).__name__, exc)
            answer = None
            source = "fallback"

    if not answer:
        answer = _build_fallback_answer(entry, clean_question)
        source = "fallback"

    return {
        "species_id": species_id,
        "answer": answer,
        "source": source,
        "safety_reminder": safety_reminder,
        "disclaimer": DISCLAIMER_TEXT,
    }
