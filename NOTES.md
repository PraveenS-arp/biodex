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
- Leakage checks performed:# BioDex — Engineering Notes

> Running log of architecture decisions, debugging notes, verification results, and milestone progress for **BioDex** (mobile-first species identification web app).

---

## Architecture Decisions
- **Safety Grounding (2026-12-21):** Separated verified `species_db.json` metadata from generative Gemini responses so critical safety (`Harmless` / `Caution` / `Venomous`) and rarity labels cannot be hallucinated.
- **Phase 1B UI/UX Redesign (2026-12-24):** Kept React + Vite (`@vitejs/plugin-react` with Oxc, not SWC) + Tailwind CSS v4 with zero extra packages. Moved to an alpine slate hero, `#F4F5F6` stone canvas, `#14171A` dark pill buttons, single-row non-wrapping dev-mode switcher, and floating white upload dock (`ScannerUpload.jsx`).
- **Phase 1B Accessibility & Data Safety (2026-12-24):** Implemented an explicit 5-state machine (`idle | loading | identified | low_confidence | error`) with scoped `sr-only` `aria-live="polite"` announcements, `role="meter"` confidence bars (`aria-label`, `aria-valuetext`, GPU-smooth `scaleX`, `tabular-nums`, `motion-reduce:transition-none`), `Object.hasOwn` safety lookup, `translate="no"` on scientific names, `"Model Match"` labeling, and `URL.revokeObjectURL()` cleanup.
- **Phase 1B Mobile Camera Fix (2026-12-24):** Kept two separate refs and hidden `<input>` elements in `ScannerUpload.jsx` (`accept="image/jpeg,image/png,image/webp"` for file upload, `accept="image/*" capture="environment"` for rear camera) and cleared `event.target.value = ""` on every selection so re-picking the same file fires `onChange`.
- **Phase 2 Stub-First Backend (2026-12-24):** Built the real FastAPI `POST /identify` contract, validation, and `species_db.json` lookup using a lightweight stub predictor before introducing heavy PyTorch/timm weights, so the entire frontend ↔ backend pipeline could be tested end-to-end early.

---

## Dataset & Split Notes *(To be filled in Phase 3)*
- **Source(s):**
- **Class counts & balancing strategy:**
- **Train / Val / Test split ratio & seed:**
- **Leakage checks performed:**

## Evaluation Metrics *(To be filled in Phase 3)*
- **Model version:**
- **Overall Accuracy / Macro-F1:**
- **Look-alike Pair 1 (Hoverfly vs. Paper Wasp) precision/recall:**
- **Look-alike Pair 2 (Wolf Snake vs. Krait) precision/recall:**
- **Confusion matrix highlights:**

## Known Failure Cases
<!-- Image/scenario | Predicted vs. Actual | Suspected cause (from Grad-CAM) | Planned fix -->

## Internship Interview Talking Points
<!-- Problem -> Action -> Metric -> Trade-off -->

---

## Phase Log

### Phase 0 — Contract & Foundation (2026-12-21)
**What Was Built**
- Initialized the `biodex` repo (`frontend/`, `backend/`, `ml/` with `.gitkeep` placeholders).
- Locked `SPEC.md` (`/identify`, `/ask`, scope, Definition of Done).
- Added `README.md`, `NOTES.md`, and `backend/.env.example`, validated `species_db.json` with `python -m json.tool`, and pushed the initial commit to GitHub.

**Key Takeaways & Fixes**
- **Decision:** Kept `species_db.json` separate from Gemini so verified safety and rarity labels cannot be hallucinated.
- **Snag & fix:** Verified local Git, Python, and Node versions and reinstalled the latest releases.

**Verification**
- CLI checks passed (`git`, `python`, `node`).
- `species_db.json` passed `python -m json.tool`.
- `.gitignore` verified to block `.env`, `venv/`, `node_modules/`, `ml/data/`, and raw weight files.
- Initial commit live on GitHub.

---

### Phase 1A — Mocked UI (Data + Upload) (2026-12-22)
**What Was Built**
- `frontend/src/mockData.js`: 4 mock `POST /identify` responses (`harmless`, `caution`, `venomous`, and `lowConfidence` < 0.60) matching the Phase 0 API contract.
- `frontend/src/components/ScannerUpload.jsx`: Mobile-first upload component with drag-and-drop, file picker (`JPEG/PNG/WebP`), rear camera capture (`capture="environment"`), 5 MB + type validation, live preview, and **Clear / Retake**.

<img width="1910" height="948" alt="Screenshot 2026-12-22 104955" src="https://github.com/user-attachments/assets/047ca79e-9c93-46a4-a572-8f0f1108124c" />

**Key Takeaways & Fixes**
- **Standalone components:** Phase 1A built two isolated building blocks (mock API data + photo uploader)—nothing renders until Vite + React are scaffolded and wired into `App.jsx`.
- **`npm create vite` failed (`ENOENT` / non-empty folder):** `create-vite` refuses to scaffold into a folder with existing files. Backed up `src/mockData.js` and `src/components/ScannerUpload.jsx` temporarily into `frontend_src_backup`, scaffolded Vite, restored the files, and deleted the backup folder.
- **Tailwind CSS v4 setup:** Must be added to `plugins` in `vite.config.js` (`@tailwindcss/vite`) alongside `@import "tailwindcss";` in `src/index.css`.
- **`vite:command-lock` error:** Another Vite dev server was already running on port `5173` (PID `22644`). Resolved by using the open URL or running `taskkill /PID 22644 /F`.
- **Starter counter page:** `src/App.jsx` still had the default Vite template until replaced with `ScannerUpload` and `mockIdentifyResponses`.
- **Memory leak prevention:** Created preview URLs in `handleFile` and kept only `URL.revokeObjectURL` cleanup inside `useEffect`, which also resolved React 19's `oxlint` `set-state-in-effect` warning.
- **Same-file re-selection:** Resetting `input.value = ""` ensures `onChange` fires if a user clears a photo and re-picks the exact same file.

**Verification**
- `npm run lint` (`oxlint`): 0 warnings, 0 errors.
- `npm run build` (`vite build`): passed (`225ms`).
- Browser smoke test: verified valid upload, **Retake**, same-file re-pick, wrong file type error, >5 MB error, and mock JSON presets.

---

### Phase 1B — UI/UX Redesign (2026-12-23)
**What Was Built**
- Redesigned `App.jsx`: alpine slate hero, `#F4F5F6` stone canvas, single-row non-wrapping dev-mode pill switcher, floating upload dock, and 5-state machine (`idle | loading | identified | low_confidence | error`) with `sr-only` `aria-live="polite"` announcements and `URL.revokeObjectURL()` cleanup.
- Restyled `ScannerUpload.jsx` to match the neutral design system.
- Updated `PokedexCard.jsx`: `role="meter"` confidence bars (`scaleX` + `tabular-nums`), `Harmless` / `Caution` / `Venomous` / `low_confidence` views, `translate="no"` on scientific names, and safe fallbacks.

**Key Takeaways & Fixes**
- **Contract isolation:** Kept `POST /identify` (`status`, `topPredictions`, `details`, `gradCamImage: null`) and `species_db.json` decoupled from UI layout so future visual upgrades won't break the backend.
- **UI & a11y fixes:** Fixed misaligned `BIODEX` hero, wrapping `ERROR` dev button, clashing emerald dashed uploader box, and missing accessible names on confidence bars (`role="progressbar"` → `role="meter"` with `aria-label` and `aria-valuetext`).
- **Defensive guards:** Added `if (!result) return null;`, `Object.hasOwn(SAFETY_BADGES, details.safety)`, prioritized `details.commonName || primary?.commonName`, and fixed the `low_confidence` tip fallback.
- **Desktop camera note:** Desktop browsers ignore `capture="environment"`; test rear camera on mobile via `npm.cmd run preview -- --host`.

**Verification**
- Verified all 5 UI states (`Harmless`, `Caution`, `Venomous`, `Low Conf.`, `Error`).
- `npm.cmd run lint` and `npm.cmd run build` passed cleanly and committed to GitHub.

---

### Phase 2 — FastAPI Backend Stub & Frontend Wiring (2026-12-24)
**What Was Built**
- **FastAPI backend (`backend/app/__init__.py`, `main.py`, `predictor.py`):** Implemented `/health` and `POST /identify` with CORS (`ALLOWED_ORIGINS=http://localhost:5173`), MIME/corrupt-image/5 MB validation, and a stub predictor returning fixed test matches (`Common Wolf Snake` 72%, `Common Krait` 21%, `Oriental Garden Lizard` 7%) grounded in `backend/app/data/species_db.json`.
- **Frontend wiring (`frontend/src/api.js`, `App.jsx`, `PokedexCard.jsx`):** Connected the React UI to `VITE_API_URL=http://localhost:8000` with live API responses, confidence bars, `species_db.json` metadata, and the runner-up `Venomous` look-alike warning banner.
- **Environment:** Isolated backend dependencies (`fastapi`, `uvicorn`, `python-multipart`, `pillow`, `python-dotenv`, `pytest`, `httpx`) inside `backend/.venv` with secrets kept in `.env` (gitignored).

**Key Takeaways & Fixes**
- **Stub returns fixed species (expected):** Uploading a lizard photo still returns `Common Wolf Snake` (72%) + `Common Krait` (21%) until the trained MobileNetV3 checkpoint replaces the stub in Phase 3.
- **Global vs. `.venv` pip:** Initially installed packages globally; re-installed inside `backend/.venv` (and noted the harmless pip `25.2 -> 26.3.1` upgrade notice).
- **CMD vs. PowerShell:** Used `copy .env.example .env` instead of `Copy-Item` in Command Prompt and chose `No` when prompted to overwrite an existing `.env`.
- **`ModuleNotFoundError: No module named 'app'`:** Running bare `pytest -v` missed `backend/` on `sys.path`. Fixed by running `python -m pytest -v` (or adding `pythonpath = .` in `backend/pytest.ini`).
- **Git sync:** Handled rejected `git push origin main` (`fetch first`) due to remote commits before pushing Phase 2.

**Verification**
- `species_db.json`: Verified required keys (`commonName`, `scientificName`, `rarity`, `safety`, `regions`, `habitat`, `fallbackSummary`) and valid `safety` values.
- `python -m pytest -v` (`backend/tests/test_identify.py`): **8/8 passed** (`0.62s`):
  - `test_health_ok`
  - `test_identify_valid_image_matches_contract`
  - `test_identify_invalid_mime_type_returns_400`
  - `test_identify_corrupt_image_returns_400`
  - `test_identify_oversized_file_returns_413`
  - `test_identify_low_confidence_threshold`
  - `test_runner_up_venomous_warning_triggered`
  - `test_runner_up_venomous_below_threshold_no_warning`
- **Live end-to-end & error recovery:** Confirmed `Live API` upload displays `Common Wolf Snake` with the `Common Krait` runner-up warning; stopped FastAPI to verify the `SCAN ERROR` card (`Identification Failed`), restarted FastAPI, and confirmed **Retry** recovers to `IDENTIFIED` without a page refresh.
- **Git hygiene:** Checked `git status` to confirm `.env` and `.venv/` are excluded before committing and pushing Phase 2.

### Next Step (Phase 3)
- Curate the species dataset from iNaturalist, train MobileNetV3 on Google Colab (T4 GPU), record metrics above, and swap the stub in `backend/app/predictor.py` for the real model checkpoint.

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
