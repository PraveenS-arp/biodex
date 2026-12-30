---
title: BioDex API
emoji: 🦋
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
---

# BioDex API (FastAPI + MobileNetV3-Small + Grounded Gemini Q&A)

Backend inference service for **BioDex** — identifying 20 Indian backyard/garden insect species with toggleable Grad-CAM heatmaps, grounded `species_db.json` metadata, runner-up venomous safety warnings, and stateless Gemini field-guide Q&A.

## Required Secrets & Variables (Hugging Face Spaces → Settings)

**Secrets:**
- `GEMINI_API_KEY` — Official Google Gemini API key (optional; app degrades gracefully to `Offline DB Fallback` if unset or timed out).

**Variables:**
- `ALLOWED_ORIGINS` — Comma-separated allowed frontend origins with no trailing slash (e.g., `https://your-biodex.vercel.app,http://localhost:5173`).
- `MODEL_PATH` — `app/weights/best_mobilenetv3.pth`
- `MODEL_VERSION` — `mobilenetv3_small_v1`
- `CONFIDENCE_THRESHOLD` — `0.60`
- `GEMINI_MODEL` — `gemini-4-hydrogen` (or your preferred fast Flash model)

## Model Weights Path
Because `*.pth` files are gitignored on GitHub, upload the trained weights file directly into this Space repository at:
- `app/weights/best_mobilenetv3.pth`

Make sure `app/weights/class_names.json` and `app/data/species_db.json` are present alongside `app/`.
