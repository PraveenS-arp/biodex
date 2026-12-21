# BioDex — SPEC (v1)

## 1. Scope
- Mobile-first web app to identify 20 common Indian/backyard species from a single uploaded or camera-captured photo.
- FastAPI inference service running a fine-tuned MobileNetV3 classifier with optional Grad-CAM overlay.
- Safety Badge (`Harmless` | `Caution` | `Venomous`) and static species metadata served from `species_db.json`.
- Follow-up Q&A powered by Gemini API, grounded strictly in the identified species context.
- Client-side scan history/Pokédex checklist using `localStorage` (no login required).

## 2. Non-Goals
- No user accounts, cloud database, or social feed in v1.
- No multi-object detection / bounding boxes (single primary subject per image).
- No live video stream inference (still image capture/upload only).
- No medical diagnosis or emergency dispatch; venomous/caution outputs include a disclaimer only.
- No species outside the 20-class v1 roster (low-confidence predictions return `is_uncertain: true`).

## 3. `POST /identify` Contract
- **Content-Type:** `multipart/form-data`
- **Request Fields:**
  - `image` (file, required): `image/jpeg`, `image/png`, or `image/webp`, max `5 MB`.
  - `include_gradcam` (boolean, optional, default `false`): include base64 PNG heatmap overlay.
- **200 OK Response (`application/json`):**
```json
{
  "species_id": "lycodon_aulicus",
  "confidence": 0.87,
  "is_uncertain": false,
  "top_k": [
    { "species_id": "lycodon_aulicus", "confidence": 0.87 },
    { "species_id": "bungarus_caeruleus", "confidence": 0.09 },
    { "species_id": "calotes_versicolor", "confidence": 0.02 }
  ],
  "species": {
    "species_id": "lycodon_aulicus",
    "common_name": "Common Wolf Snake",
    "scientific_name": "Lycodon aulicus",
    "rarity": "Uncommon",
    "safety_level": "Harmless",
    "short_summary": "String",
    "identification_tips": ["String"],
    "look_alike_ids": ["bungarus_caeruleus"],
    "safety_note": "String",
    "habitat": "String",
    "active_time": "Nocturnal"
  },
  "gradcam_base64": "data:image/png;base64,... | null",
  "model_version": "mobilenetv3_small_v1",
  "latency_ms": 142
}
```
- **Uncertainty Rule:** If `confidence < 0.60`, set `is_uncertain: true`. If any entry in `top_k` (above `0.15`) is `Venomous`, the frontend must still surface a look-alike caution banner.
- **Error Responses:**
  - `400 Bad Request`: `{ "error": "invalid_image", "message": "..." }`
  - `413 Payload Too Large`: `{ "error": "file_too_large", "message": "Max 5 MB." }`
  - `500 Internal Server Error`: `{ "error": "inference_failed", "message": "..." }`

## 4. `POST /ask` Contract
- **Content-Type:** `application/json`
- **Request Body:**
```json
{
  "species_id": "bungarus_caeruleus",
  "question": "How do I tell it apart from a wolf snake?",
  "confidence": 0.82
}
```
  - `question`: non-empty string, max `300` characters.
  - `species_id`: must exist in `species_db.json`.
- **200 OK Response (`application/json`):**
```json
{
  "species_id": "bungarus_caeruleus",
  "answer": "Plain-language grounded answer (max ~120 words).",
  "safety_reminder": "String | null",
  "disclaimer": "Informational only. Never handle an unknown animal.",
  "source": "gemini"
}
```
- **Error Responses:**
  - `404 Not Found`: `{ "error": "unknown_species", "message": "..." }`
  - `422 Unprocessable Entity`: `{ "error": "invalid_request", "message": "..." }`
  - `502 Bad Gateway`: `{ "error": "llm_unavailable", "message": "..." }`

## 5. Definition of Done
- All 20 classes trained on a clean train/val/test split with no image leakage.
- Test-set Macro-F1 >= `0.80`, with per-class recall tracked explicitly for both look-alike pairs.
- `POST /identify` and `POST /ask` match this contract and pass basic automated API tests.
- Mobile viewport (`390x844`) supports upload/capture, result card, Safety Badge, look-alike warning, optional Grad-CAM toggle, and `/ask` drawer.
- Deployed end-to-end on free tiers with no secrets committed and reproducible setup instructions in `README.md`.