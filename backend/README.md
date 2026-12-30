# BioDex API (FastAPI + MobileNetV3-Small + Grounded Gemini Q&A)

Backend inference service for **BioDex** — identifying 20 Indian backyard/garden insect species with toggleable Grad-CAM heatmaps, grounded `species_db.json` metadata, runner-up venomous safety warnings, and stateless Gemini field-guide Q&A.

## Render Deployment (Free Web Service, Docker Runtime)

- **Runtime:** Docker
- **Root Directory:** `backend`
- **Dockerfile Path:** `Dockerfile`
- **Health Check Path:** `/health`

### Environment Variables (Render → Environment)

- `ALLOWED_ORIGINS` — Comma-separated allowed frontend origins with no trailing slash (e.g., `https://<your-app>.vercel.app,http://localhost:5173`).
- `GEMINI_API_KEY` — Official Google Gemini API key (optional; app degrades gracefully to `Offline DB Fallback` if unset or timed out).
- `GEMINI_MODEL` — `gemini-3.5-flash-lite` (recommended for higher free-tier daily quota; can be changed in Render without touching Git).
- `MODEL_PATH` — `app/weights/best_mobilenetv3.pth`
- `MODEL_VERSION` — `mobilenetv3_small_v1`
- `CONFIDENCE_THRESHOLD` — `0.60`

## Model Weights
`app/weights/best_mobilenetv3.pth` (6.29 MB) is explicitly allow-listed in `.gitignore` so Render can build directly from GitHub with zero external download dependencies. All other `*.pth`/`*.pt` checkpoints remain ignored.
