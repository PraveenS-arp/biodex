# BioDex

Mobile-first real-world Pokédex for **20 Indian backyard/garden insects** — from everyday butterflies and honey bees to lesser-known jewel beetles and harmless wasp mimics.

- **Scope (v1):** Insects only (including harmless vs. stinging/irritant look-alike pairs such as *Marmalade Hoverfly* vs. *Indian Paper Wasp*, and *Wasp Moth* vs. *Greater Banded Hornet*)
- **Frontend:** React + Vite (`@vitejs/plugin-react` with Oxc) + Tailwind CSS v4
- **Backend:** FastAPI + PyTorch MobileNetV3-Small (+ optional Grad-CAM)
- **Explainer:** Gemini API (grounded in `backend/app/data/species_db.json`)

## Status
Phase 1B complete (Skytrail-inspired UI, accessibility, mobile camera fix) + Insects-Only v1 scope locked (`species_db.json` updated to 20 Indian insect species). Ready for Phase 2 (FastAPI `POST /identify` + frontend integration). See `SPEC.md` and `NOTES.md`.
