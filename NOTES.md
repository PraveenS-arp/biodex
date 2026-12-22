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
### What was build
- What was built: Initialized the `biodex` repo (`frontend/`, `backend/`, `ml/` with `.gitkeep` placeholders), locked `SPEC.md` (`/identify`, `/ask`, scope, Definition of Done), added `README.md`, `NOTES.md`, and `backend/.env.example`, validated `species_db.json` with `python -m json.tool`, and pushed the initial commit to GitHub.
### Doubts & Key Takeaways
- **Key decision & why:** Kept `species_db.json` separate from Gemini so verified safety/rarity labels cannot be hallucinated.
- **Bug / snag & fix:** Verified Git, Python, and Node are not outdated and reinstalled the latest version.
- **Numbers / proof:** CLI checks passed (`git`, `python`, `node`); `species_db.json` passed `python -m json.tool`; `.gitignore` verified to block `.env`, `venv/`, `node_modules/`, `ml/data/`, and raw weight files; initial commit live on GitHub.
### Next step (Phase 1A)
- Phase 1A — scaffold the Vite + React + Tailwind v4 frontend and build `ScannerUpload.jsx` with drag/drop, preview, and file validation.

## Phase 1A — Mocked UI (Data + Upload) | 2026-12-22
### What Was Built
- `frontend/src/mockData.js`: 4 mock `POST /identify` responses (`harmless`, `caution`, `venomous`, and `lowConfidence` < 0.60) matching the Phase 0 API contract.
- `frontend/src/components/ScannerUpload.jsx`: Mobile-first upload component with drag-and-drop, file picker (`JPEG/PNG/WebP`), rear camera capture (`capture="environment"`), 5 MB + type validation, live preview, and **Clear / Retake**.
### Doubts & Key Takeaways
- **What Phase 1A actually does:** It only builds two standalone Lego pieces (fake API data + photo uploader)—nothing runs on screen until Vite + React is set up and wired into `App.jsx`.
- **Why `npm create vite` failed (`ENOENT` / non-empty folder):** `create-vite` refuses to scaffold into a folder that already has files (`src/mockData.js` and `src/components/ScannerUpload.jsx`), so no `package.json` was created until we backed up those 2 files, scaffolded Vite, and moved them back.
- **Is `frontend_src_backup` a permanent file?** No—it was just a temporary safety folder so `create-vite` wouldn't delete our 2 files. It can be deleted once restored.
- **Tailwind CSS v4 setup:** Installing `tailwindcss @tailwindcss/vite` isn't enough by itself; it must be added to `plugins` in `vite.config.js` alongside `@import "tailwindcss";` in `src/index.css`.
- **Why `npm run dev` threw `vite:command-lock`:** A Vite dev server was already running on `http://localhost:5173/` (PID `22644`). Either use the open URL directly or stop it with `taskkill /PID 22644 /F` before restarting.
- **Why the browser still showed Vite's starter page:** `src/App.jsx` still had the default counter template instead of importing `ScannerUpload` and `mockIdentifyResponses`.
- **Why `URL.revokeObjectURL` matters:** `URL.createObjectURL` holds the image in browser memory; revoking it in `useEffect` cleanup prevents memory leaks when switching/clearing photos or unmounting.
- **Same-file re-selection edge case:** Clearing `input.value = ""` ensures `onChange` still fires if a user clears a photo and immediately picks the exact same file again.
- **React 19 lint fix (`oxlint`):** Creating the object URL inside `handleFile` and keeping only `URL.revokeObjectURL` cleanup inside `useEffect` cleared the `set-state-in-effect` warning.
- <img width="1910" height="948" alt="Screenshot 2026-12-22 104955" src="https://github.com/user-attachments/assets/047ca79e-9c93-46a4-a572-8f0f1108124c" />

### Verification
- `npm run lint` (`oxlint`): 0 warnings, 0 errors
- `npm run build` (`vite build`): passed (225ms)
- Browser smoke test: Replace `App.jsx` temporarily to test valid upload, **Retake**, re-picking the same file, wrong file type error, >5 MB error, and mock JSON presets.
### Next Step (Phase 1B)
- Main UI/UX phase: design the BioDex results card, colors, safety badges (`Harmless` / `Caution` / `Venomous`), confidence bars, and low-confidence retake screen before connecting the FastAPI backend.
