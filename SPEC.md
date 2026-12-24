# BioDex — SPEC (v1, Insects-Only India Focus)

## 1. Scope
- Mobile-first web app to identify **20 Indian backyard/garden insect species** (spanning common to lesser-known species) from a single uploaded or camera-captured photo.
- Focuses exclusively on **insects** in v1 so MobileNetV3-Small learns sharper fine-grained features (wing venation, antennae, abdominal bands, body silhouette) and excels on **harmless mimic vs. stinging/irritant look-alike pairs**.
- FastAPI inference service running a fine-tuned MobileNetV3-Small classifier with optional Grad-CAM overlay.
- Safety Badge (`Harmless` | `Caution` | `Venomous`) and verified static species metadata served strictly from `backend/app/data/species_db.json`.
  - *Insect Safety Mapping:* `Venomous` covers medically significant stingers or chemical-irritant species (`vespa_tropica`, `mylabris_pustulata`). `Caution` covers stinging bees/wasps (`polistes_wattii`, `apis_dorsata`, `apis_cerana`, `xylocopa_latipes`). `Harmless` covers benign pollinators, mimics, and garden insects.
- Follow-up Q&A powered by Gemini API, grounded strictly in the identified species context.
- Client-side scan history/Pokédex checklist using `localStorage` (no login required).

### Key Look-Alike Pairs (v1)
1. **Pair 1:** `episyrphus_balteatus` (Marmalade Hoverfly, `Harmless`) ↔ `polistes_wattii` (Indian Paper Wasp, `Caution`)
2. **Pair 2:** `amata_polymorpha` (Wasp Moth, `Harmless`) ↔ `vespa_tropica` (Greater Banded Hornet, `Venomous`)

## 2. Non-Goals
- No non-insect animals (snakes, lizards, birds, mammals) in v1.
- No user accounts, cloud database, or social feed in v1.
- No multi-object detection / bounding boxes (single primary subject per image).
- No live video stream inference (still image capture/upload only).
- No medical diagnosis or emergency dispatch; `Venomous`/`Caution` outputs include a disclaimer only.
- No species outside the 20-class v1 insect roster (low-confidence predictions return `status: "low_confidence"` / `is_uncertain: true`).

## 3. `POST /identify` Contract
- **Content-Type:** `multipart/form-data`
- **Request Fields:**
  - `file` / `image` (file, required): `image/jpeg`, `image/png`, or `image/webp`, max `5 MB`.
  - `include_gradcam` (boolean, optional, default `false`): include base64 PNG heatmap overlay.
- **200 OK Response (`application/json` — frontend-aligned contract):**
```json
{
  "status": "identified",
  "topPredictions": [
    { "speciesId": "episyrphus_balteatus", "commonName": "Marmalade Hoverfly", "confidence": 0.91 },
    { "speciesId": "polistes_wattii", "commonName": "Indian Paper Wasp", "confidence": 0.06 },
    { "speciesId": "vespa_tropica", "commonName": "Greater Banded Hornet", "confidence": 0.02 }
  ],
  "details": {
    "scientificName": "Episyrphus balteatus",
    "rarity": "Common",
    "safety": "Harmless",
    "regions": ["India", "Sri Lanka", "Nepal", "Europe", "Asia"],
    "habitat": "Gardens, flowerbeds, farms, forest edges, and urban parks",
    "fallbackSummary": "A harmless, nectar-feeding fly that mimics wasp stripes to deter predators."
  },
  "gradCamImage": null
}
```
- **Uncertainty Rule:** If `topPredictions[0].confidence < 0.60`, set `status: "low_confidence"`. If any runner-up in `topPredictions[1:]` (with `confidence >= 0.15`) is `Venomous` in `species_db.json`, include a `safetyWarning` banner so users treat look-alikes cautiously.
- **Error Responses:**
  - `400 Bad Request`: `{ "error": "invalid_image", "message": "..." }`
  - `413 Payload Too Large`: `{ "error": "file_too_large", "message": "Max 5 MB." }`
  - `500 Internal Server Error`: `{ "error": "inference_failed", "message": "..." }`

## 4. `POST /ask` Contract
- **Content-Type:** `application/json`
- **Request Body:**
```json
{
  "species_id": "vespa_tropica",
  "question": "How do I tell it apart from a harmless wasp moth?",
  "confidence": 0.82
}
```
  - `question`: non-empty string, max `300` characters.
  - `species_id`: must exist in `species_db.json`.
- **200 OK Response (`application/json`):**
```json
{
  "species_id": "vespa_tropica",
  "answer": "Plain-language grounded answer (max ~120 words).",
  "safety_reminder": "String | null",
  "disclaimer": "Informational only. Never handle an unknown insect.",
  "source": "gemini"
}
```
- **Error Responses:**
  - `404 Not Found`: `{ "error": "unknown_species", "message": "..." }`
  - `422 Unprocessable Entity`: `{ "error": "invalid_request", "message": "..." }`
  - `502 Bad Gateway`: `{ "error": "llm_unavailable", "message": "..." }`

## 5. Definition of Done
- All 20 Indian insect classes trained on a clean train/val/test split with no image leakage.
- Test-set Macro-F1 >= `0.80`, with per-class recall tracked explicitly for both look-alike pairs (`episyrphus_balteatus` vs. `polistes_wattii`, and `amata_polymorpha` vs. `vespa_tropica`).
- `POST /identify` and `POST /ask` match this contract and pass basic automated API tests.
- Mobile viewport (`390x844`) supports upload/capture, result card, Safety Badge, look-alike warning, optional Grad-CAM toggle, and `/ask` drawer.
- Deployed end-to-end on free tiers with no secrets committed and reproducible setup instructions in `README.md`.
