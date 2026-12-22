# BioDex — Engineering Notes

## Architecture Decisions
- <!-- Decision | Why | Trade-off | Date -->

## Dataset & Split Notes
- Source(s):
- Class counts & balancing strategy:
- Train / Val / Test split ratio & seed:
- Leakage checks performed:

## Evaluation Metrics
- Model version:
- Overall Accuracy / Macro-F1:
- Look-alike Pair 1 (Hoverfly vs. Paper Wasp) precision/recall:
- Look-alike Pair 2 (Wolf Snake vs. Krait) precision/recall:
- Confusion matrix highlights:

## Known Failure Cases
- <!-- Image/scenario | Predicted vs. Actual | Suspected cause (from Grad-CAM) | Planned fix -->

## Internship Interview Talking Points
- <!-- Problem -> Action -> Metric -> Trade-off -->

## Phase 0 — Contract & Foundation (21-12-2026)
- **What I built:** Initialized the `biodex` repo (`frontend/`, `backend/`, `ml/` with `.gitkeep` placeholders), locked `SPEC.md` (`/identify`, `/ask`, scope, Definition of Done), added `README.md`, `NOTES.md`, and `backend/.env.example`, validated `species_db.json` with `python -m json.tool`, and pushed the initial commit to GitHub.
- **Key decision & why:** Kept `species_db.json` separate from Gemini so verified safety/rarity labels cannot be hallucinated.
- **Bug / snag & fix:** Verified Git, Python, and Node are not outdated and reinstalled the latest version.
- **Numbers / proof:** CLI checks passed (`git`, `python`, `node`); `species_db.json` passed `python -m json.tool`; `.gitignore` verified to block `.env`, `venv/`, `node_modules/`, `ml/data/`, and raw weight files; initial commit live on GitHub.
- **Next step:** Phase 1A — scaffold the Vite + React + Tailwind v4 frontend and build `ScannerUpload.jsx` with drag/drop, preview, and file validation.
