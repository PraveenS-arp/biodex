# BioDex — Engineering Notes

## Architecture Decisions
- <!-- Decision | Why | Trade-off | Date -->
- Phase 1B UI/UX Redesign (2026-12-24): Kept React + Vite (`@vitejs/plugin-react` with Oxc, not SWC) + Tailwind CSS v4 with zero extra packages. Moved to an alpine slate hero + `#F4F5F6` stone canvas + `#14171A` dark pill buttons, single-row non-wrapping dev-mode switcher, and floating white upload dock (`ScannerUpload.jsx`).
- Phase 1B Accessibility & Data Safety (2026-12-24): Implemented explicit 5-state machine (`idle | loading | identified | low_confidence | error`) with scoped `sr-only` `aria-live="polite"` announcements, `role="meter"` confidence bars (`aria-label`, `aria-valuetext`, GPU-smooth `scaleX`, `tabular-nums`, `motion-reduce:transition-none`), `Object.hasOwn` safety lookup, `translate="no"` on scientific names, `"Model Match"` labeling, and `URL.revokeObjectURL()` cleanup.
- Phase 1B Mobile Camera Fix (2026-12-24): Kept two separate refs and hidden `<input>` elements in `ScannerUpload.jsx` (`accept="image/jpeg,image/png,image/webp"` for file upload, `accept="image/*" capture="environment"` for rear camera) and cleared `event.target.value = ""` on every selection so re-picking the same file fires `onChange`.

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

## Phase 1A — Mocked UI (Data + Upload) (22-12-2026)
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

## Phase 1B - ui/ux phase (23-12-2026)
- Main UI/UX phase: design the BioDex results card, colors, safety badges (`Harmless` / `Caution` / `Venomous`), confidence bars, and low-confidence retake screen before connecting the FastAPI backend.

### What was build

**What was built:** Completed Phase 1B of the BioDex frontend using React, Vite (`@vitejs/plugin-react` with Oxc), and Tailwind CSS v4 with zero extra packages. Redesigned `App.jsx` (alpine slate hero, `#F4F5F6` stone canvas, single-row non-wrapping dev-mode pill switcher, floating uploader dock, and 5-state machine: `idle` | `loading` | `identified` | `low_confidence` | `error` with `sr-only` `aria-live="polite"` and `URL.revokeObjectURL()` cleanup), restyled `ScannerUpload.jsx` to match the neutral design, and updated `PokedexCard.jsx` (`role="meter"` confidence bars with `scaleX` transforms and `tabular-nums`, `Harmless` / `Caution` / `Venomous` / `low_confidence` views, `translate="no"` on scientific names, and safe fallbacks).

### Doubts & Key Takeaways

**Key decision & why:** Kept the `POST /identify` contract (`status`, `topPredictions`, `details`, `gradCamImage: null`) and `species_db.json` grounding separate from the UI layout so future visual upgrades (hidden uploader drawer, frosted glass cards, anatomy/dimorphism tabs, and iNaturalist-style field logs) won't break the ML backend. Stuck with `@vitejs/plugin-react` (Oxc) instead of SWC.
**Bug / snag & fix:** Fixed misaligned `BIODEX` hero, wrapping `ERROR` dev button, clashing emerald dashed uploader box, and missing accessible names on confidence bars (`role="progressbar"` -> `role="meter"` with `aria-label` and `aria-valuetext`). Added `if (!result) return null;`, `Object.hasOwn(SAFETY_BADGES, details.safety)`, prioritized `details.commonName || primary?.commonName`, fixed the `low_confidence` tip fallback, and noted desktop browsers ignore `capture="environment"` (test rear camera on mobile via `npm.cmd run preview -- --host` with two separate file/camera `<input>` refs).
**Numbers / proof:** Verified 5 states (`Harmless`, `Caution`, `Venomous`, `Low Conf.`, `Error`);** pending final exit check before pushing (`npm.cmd run lint`, `npm.cmd run build` with 0 errors/warnings, invalid/5 MB upload check, mobile ~375–390 px layout check, mobile camera test, and GitHub commit/push).

### Next step (Phase 2)

* Phase 2 — build the FastAPI backend with `POST /identify`, connect the real ML model + `species_db.json` lookup, and replace `mockData.js` calls in `App.jsx` (save the glass-card UI, hidden uploader drawer, and anatomy tabs for after Phase 2 works end-to-end).
