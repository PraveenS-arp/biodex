# BioDex — Engineering Notes

> Running log of architecture decisions, debugging notes, verification results, and milestone progress for **BioDex** (mobile-first species identification web app).

---

## Architecture Decisions
- **Safety Grounding (2026-12-21):** Separated verified `species_db.json` metadata from generative Gemini responses so critical safety (`Harmless` / `Caution` / `Venomous`) and rarity labels cannot be hallucinated.
- **Phase 1B UI/UX Redesign (2026-12-23):** Kept React + Vite (`@vitejs/plugin-react` with Oxc, not SWC) + Tailwind CSS v4 with zero extra packages. Moved to an alpine slate hero, `#F4F5F6` stone canvas, `#14171A` dark pill buttons, single-row non-wrapping dev-mode switcher, and floating white upload dock (`ScannerUpload.jsx`).
- **Phase 1B Accessibility & Data Safety (2026-12-23):** Implemented an explicit 5-state machine (`idle | loading | identified | low_confidence | error`) with scoped `sr-only` `aria-live="polite"` announcements, `role="meter"` confidence bars (`aria-label`, `aria-valuetext`, GPU-smooth `scaleX`, `tabular-nums`, `motion-reduce:transition-none`), `Object.hasOwn` safety lookup, `translate="no"` on scientific names, `"Model Match"` labeling, and `URL.revokeObjectURL()` cleanup.
- **Phase 1B Mobile Camera Fix (2026-12-23):** Kept two separate refs and hidden `<input>` elements in `ScannerUpload.jsx` (`accept="image/jpeg,image/png,image/webp"` for file upload, `accept="image/*" capture="environment"` for rear camera) and cleared `event.target.value = ""` on every selection so re-picking the same file fires `onChange`.
- **Phase 2 Stub-First Backend (2026-12-24):** Built the real FastAPI `POST /identify` contract, validation, and `species_db.json` lookup using a lightweight stub predictor before introducing heavy PyTorch/timm weights, so the entire frontend ↔ backend pipeline could be tested end-to-end early.
- **Insects-Only Scope Pivot (2026-12-24):** Narrowed BioDex v1 to 20 Indian backyard/garden insect species (common to lesser-known, including two mimic/stinging look-alike pairs: `episyrphus_balteatus` vs. `polistes_wattii`, and `amata_polymorpha` vs. `vespa_tropica`). Removed snakes/lizards so MobileNetV3-Small focuses on fine-grained insect features. Kept `safety_level` enum (`Harmless` | `Caution` | `Venomous`) with `Venomous` covering high-risk stingers/chemical irritants (`vespa_tropica`, `mylabris_pustulata`).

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
- **Look-alike Pair 2 (Wasp Moth vs. Greater Banded Hornet) precision/recall:**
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
- <img width="802" height="893" alt="Screenshot 2026-12-24 120629" src="https://github.com/user-attachments/assets/0bd968a1-1bfb-40aa-97cc-8b9fa9a99a87" />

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

### Phase 3A — ML Workspace & Dataset Pipeline (2026-12-25)

**What Was Built**
- **Branch & `.gitignore`:** Created `phase3-ml` branch; updated `.gitignore` (`1dbcfe6`) to exclude datasets, checkpoints, and `.pth` weight files from Git.
- **Google Drive Workspace:** Created `G:\My Drive\biodex\ml\` (`data/raw`, `data/split`, `data/ood`, `checkpoints`) and copied `species_db.json` (19,754 bytes).
- **Dataset & Prep (`ml/prepare_data.py`, `2de8ca8`):** Curated 20 Indian insect species from iNaturalist (14 Harmless, 4 Caution, 2 Venomous; look-alike pairs `episyrphus_balteatus` ↔ `polistes_wattii` and `amata_polymorpha` ↔ `vespa_tropica`; *Amata passalis* used for `amata_polymorpha`; `macroglossum_belis` = 16 images) + **26 OOD images**. Built a reproducible 70/15/15 split (`--seed 42`) and `ml/checkpoints/class_names.json`.
- <img width="512" height="728" alt="Screenshot 2026-12-26 113521" src="https://github.com/user-attachments/assets/101785f0-ffd3-4872-ae06-5ae83724df0a" />


**Key Takeaways & Fixes**
- **Leakage prevention:** SHA-256 deduplication dropped 1 duplicate before splitting, ensuring honest validation/test scores.
- **Imbalance spotted early:** `9.38x` class imbalance warning (`> 2.0x`) flagged so Phase 3B could enable weighted loss.
- **Alphabetical class order:** `class_names.json` matches PyTorch `ImageFolder` indexing (`0..19`).

**Doubt Session**
- **Quota reset (`1%` / 5d → `100%`) & second Google ID:** Google rolled out a Dec 24 holiday quota reset (keeping the original weekly timer). Creating a second ID to bypass limits risks ToS flags; switching accounts cleanly only needs backing up `.env`/local settings while repo files stay on disk.
- **Plugins vs. Gemini API key & Google AI Plus:** Plugins add tools/skills/MCP; adding a Gemini API key switches local chats to your API pool. Google AI Plus sits in the same baseline Antigravity tier and does not include free paid-tier API usage.
- **Frozen Colab tab with CMD text overlay:** Windows GPU/DWM rendering glitch when Chrome went `Not Responding` (cleared via `Win + Ctrl + Shift + B` or Task Manager). Drive folders had already finished creating safely.

**Verification**
- **Split report (`prepare_data.py`):** **2,865 unique images** kept (`1 duplicate dropped`), **zero SHA-256 overlap** with `ood/` (26 images), `9.38x` imbalance warning noted.
- **`class_names.json`:** Verified all **20 alphabetical species IDs** matching `species_db.json`.

**Next Step (Phase 3B)**
- Write `ml/train.py` and train MobileNetV3-Small on a Google Colab T4 GPU with class-weighted loss.

---

### Phase 3B — MobileNetV3-Small Training & Evaluation (2026-12-26)

**What Was Built**
- **Training script (`ml/train.py`, `384c79e`):** Fine-tuned pretrained `mobilenet_v3_small` (20-class head) on Google Colab T4 GPU (`epochs=20`, `batch_size=32`, `lr=3e-4`, `seed=42`).
- **Transforms & Imbalance Handling:** Train-only aug (`RandomResizedCrop(224)`, `RandomHorizontalFlip`, `RandomRotation(15)`, `ColorJitter`), parity-safe eval transform (`Resize(256) → CenterCrop(224) → ToTensor() → Normalize(ImageNet)`), and inverse-frequency class-weighted `CrossEntropyLoss` (`macroglossum_belis` weight `9.12`, `amata_polymorpha` weight `0.96`).
- **Artifacts saved to Drive:** `best_mobilenetv3.pth` (epoch `11`, includes `preprocess` & `class_names`), `metrics.json`, and `confusion_matrix.png`.

**Key Takeaways & Fixes**
- **Mild overfitting avoided:** Train hit `99.0%` by epoch 20 while val loss rose (`0.768 → 0.887`); saving best checkpoint by **val Macro-F1** at epoch `11` preserved generalization.
- **Top error sources:** Mutual honeybee confusion (`apis_dorsata` ↔ `apis_cerana`, 10 swaps) and `vespa_tropica` (Venomous, `13/23`, F1 `0.634`), reinforcing the `>= 0.15` runner-up warning.
- **Small-sample caveat:** `macroglossum_belis` scored `1.000` (3/3 in test) — treated as noisy due to only 16 total images.
- **OOD overconfidence:** Only **9/26 (`34.62%`)** OOD images rejected below `0.60` (`17/26` overconfident; e.g., `crow_1.jpg` → `xylocopa_latipes` `99.96%`, `apis_dorsata` absorbed 6).

**Doubt Session**
- **Running prompts via Antigravity:** Use Antigravity to write `ml/train.py` locally, while running actual GPU training on Google Colab T4.
- **Colab Cells 1–4 & empty `checkpoints\` folder:** Cell 1 mounts Drive & checks T4 GPU; Cell 2 runs `train.py` (writes outputs only as it improves/finishes); Cell 3 prints `metrics.json`; Cell 4 shows `confusion_matrix.png`. Only old smoke-test files appeared in `G:\My Drive\biodex\ml\checkpoints` before Cell 2 completed.
- **Line-ending warning:** `LF will be replaced by CRLF` during `git add` on Windows is normal and harmless.

**Verification**
- **Loaders:** `train=2006`, `val=420`, `test=440`.
- **Test Metrics:** Best Epoch `11` (`val_macro_f1=0.7607`) | Top-1 **`81.59%`** | Top-3 **`93.41%`** | Macro-F1 **`0.8247`** | Loss `0.7026`.
- **Look-alike Pairs:**
  - `episyrphus_balteatus` (19/23, 1 → `polistes_wattii`) | `polistes_wattii` (18/23, 1 → `episyrphus_balteatus`)
  - `amata_polymorpha` (19/23, 0 → `vespa_tropica`) | `vespa_tropica` (13/23, 2 → `amata_polymorpha`)
- **Git hygiene:** Committed/pushed only `ml/train.py` and `backend/app/weights/class_names.json` (`384c79e`); `.pth` and `ml/data/` stayed ignored.

**Next Step (Phase 3C)**
- Wire `best_mobilenetv3.pth` into the FastAPI backend with CPU-only PyTorch and verify train/serve parity.

---

### Phase 3C — Backend Integration & Parity Check (2026-12-26)

**What Was Built**
- **Artifacts & Env:** Copied `best_mobilenetv3.pth` (gitignored) and `class_names.json` into `backend/app/weights/`. Set `MODEL_PATH=app/weights/best_mobilenetv3.pth` in `backend/.env` (untracked).
- **CPU PyTorch & Dependencies:** Installed `torch==2.16.0+cpu`, `torchvision==0.29.2+cpu`, and `numpy==2.5.5` inside `backend/.venv`. Updated `backend/requirements.txt` with `--extra-index-url https://download.pytorch.org/whl/cpu`.
- **Inference (`backend/app/classifier.py`, `predictor.py`):** Built a lazy-loaded CPU singleton (`map_location="cpu"`, `weights_only=True`), verified `class_names.json` ordering, added `ImageOps.exif_transpose(image.convert("RGB"))` + exact eval transform, and replaced the stub inside `predictor.py` while keeping the `POST /identify` contract (`0.60` gate, `>= 0.15` runner-up `Venomous` warning).
- **Tests (`backend/tests/test_identify.py`):** Updated 3 tests to monkeypatch `classifier.classify` directly so tests stay fast and weight-independent.
- <img width="827" height="881" alt="Screenshot 2026-12-26 113553" src="https://github.com/user-attachments/assets/eb052bff-3450-4afc-b193-19e98d3963c6" />

**Key Takeaways & Fixes**
- **Always use CPU-only PyTorch flag:** `--index-url https://download.pytorch.org/whl/cpu` avoided downloading ~2 GB+ of unused CUDA binaries into `backend/.venv`.
- **Monkeypatch target:** Patching `classifier.classify` avoids import-binding issues with `from app.predictor import predict` inside `main.py`.
- **Mobile photo orientation:** `ImageOps.exif_transpose()` prevents portrait phone photos from being fed sideways into MobileNetV3.
- **Deferred:** Grad-CAM (`include_gradcam=true`) deferred to post-Phase 4.

**Doubt Session**
- **Why `vespa_tropica` showed Low Confidence (`37%`) in live UI test:** Expected safe miss — tiny `10 KB` shadowed side-profile photo where yellow bands were hidden, on one of Phase 3B's hardest classes (`13/23`, F1 `0.634`). Dropping below `0.60` kept BioDex from calling a venomous hornet harmless.

**Verification**
- **`python -m pytest -v` (`backend\`):** **8/8 passed** (`7.31s`).
- **Train/Serve Parity:** `classifier.classify()` vs. direct checkpoint forward pass → top-1 prob diff **`0.000024`** (`< 1e-4`).
- **Live UI Smoke Tests:**
  - `danaus_chrysippus` (`OIP.jpg`, 25 KB) → **Identified** (*Plain Tiger Butterfly*, `90%`).
  - Blurry leaf OOD (`OIP (1).webp`, 2 KB) → **Low Confidence** (*Indian Paper Wasp*, `44%`).
  - Shadowed `vespa_tropica` (`OIP.webp`, 10 KB) → **Low Confidence** (*Indian Honey Bee*, `37%`).
- **Git hygiene:** Confirm `best_mobilenetv3.pth` and `backend/.env` are excluded before committing/pushing `phase3-ml`.

**Next Step (Phase 4)**
- Merge `phase3-ml` into `main`, verify `GEMINI_API_KEY` in `backend/.env`, build `POST /ask` + `localStorage` scan history, and deploy (CPU-only PyTorch, `--workers 1`, lazy load).

### Phase 4 — Metadata Audit & Grounded AI Q&A (2026-12-26)

**What Was Built**
- **API Setup & `.env`:** Installed official `google-genai` (`3.12.0`) inside `backend/.venv`. Added `GEMINI_API_KEY` (untracked) and `GEMINI_MODEL=gemini-4-hydrogen` in `backend/.env`.
- **Database Audit (`backend/app/data/species_db.json`):** Audited all 20 Indian insect species across every required field — **0 missing or empty fields**, no edits needed.
- **Explainer (`backend/app/explainer.py`):** Built a lazy-initialized `genai.Client` handler using `client.interactions.create(..., generation_config={"thinking_level": "low"}, store=False)`, reading `interaction.output_text`. Injected only the single verified `species_db.json` record into `system_instruction`, added `logger.warning` on failure, and returned deterministic `source: "fallback"` replies on missing key, timeout, rate limit, or SDK errors.
- **Endpoint (`backend/app/main.py`):** Added `AskRequest` validation (`min_length=1`, `max_length=300`, optional `confidence`) and `POST /ask` (`404` unknown `species_id`, `422` blank/oversized question) returning `{ species_id, answer, source, safety_reminder, disclaimer }`. Left `POST /identify`, `classifier.py`, `best_mobilenetv3.pth`, and `class_names.json` untouched.
- **Frontend (`frontend/src/api.js`, `FieldGuideChat.jsx`, `PokedexCard.jsx`):** Added `askFieldGuide(speciesId, question, confidence)` in `api.js`, built `FieldGuideChat.jsx` with 4 quick-tap chips (*Is it dangerous?*, *How do I recognize it?*, *Where does it live?*, *Any look-alikes?*), custom input (`maxLength={300}`), loading state, `Verified DB + Gemini` vs. `Offline DB Fallback` badge, `safety_reminder`, and `disclaimer`. Mounted `<FieldGuideChat ... key={primary.speciesId} />` inside `PokedexCard.jsx` **only** when `status === "identified"`.
- **Tests (`backend/tests/test_ask.py`):** Added 6 unit tests covering `404`, blank `422`, over-300-char `422`, mocked Gemini success (`source: "gemini"`), missing-key fallback, and timeout fallback (`source: "fallback"`).
- <img width="800" height="692" alt="Screenshot 2026-12-26 135538" src="https://github.com/user-attachments/assets/bfd9daaf-dc10-45db-b1cc-494e22d6d747" />

**Key Takeaways & Fixes**
- **Use `google-genai` Interactions API:** Used `client.interactions.create(...)` with `store=False` (stateless Q&A) and `thinking_level: "low"` (fast, saves free-tier quota) instead of the legacy `google-generativeai` package.
- **Reset chat cleanly with `key`:** Using `key={primary.speciesId}` on `<FieldGuideChat />` resets chat state when scanning a new insect and cleared the `oxlint` `useEffect` warning.
- **`low_confidence` safety gate:** Hiding `FieldGuideChat` on `low_confidence` prevents Gemini from sounding certain about an unconfirmed species.
- **Graceful offline UX:** Returning `200 OK` with `source: "fallback"` instead of `502` keeps the card usable offline or during API limits.
- **Secret hygiene:** Confirmed `git check-ignore -v backend\.env` matches `.gitignore:2:.env` so `GEMINI_API_KEY` stays out of Git.

**Doubt Session**
- **Why Swagger `POST /ask` returned `"fallback"` while direct Python returned `"gemini"`:** Adding `logger.warning` in `explainer.py` exposed `APITimeoutError` — `HttpOptions.timeout` expects **milliseconds**, and the initial `10_000` ms (10s) limit was too tight for live `gemini-4-hydrogen` calls. Raised `REQUEST_TIMEOUT_MS` to `25_000` ms (with `gemini-3.5-flash-lite` noted as a faster drop-in option if latency spikes).

**Verification**
- **`python -m pytest -v` (`backend\`):** **14/14 passed** (`test_identify.py` + `test_ask.py`).
- **`npm.cmd run lint` (`frontend\`):** **0 warnings, 0 errors**.
- **`npm.cmd run build` (`frontend\`):** **succeeded**.
- **Live UI Smoke Test:**
  - *Plain Tiger Butterfly* (`Danaus chrysippus`, `90%`, `Harmless`) → asked *"How do I recognize it?"* → **`Verified DB + Gemini`** returned grounded 2-sentence answer with disclaimer.
- <!-- Drag and drop your Plain Tiger Butterfly screenshot here on GitHub -->
- **Git hygiene:** Confirm `backend/.env` and `best_mobilenetv3.pth` are excluded before committing/pushing `phase4-ai`.

**Next Step (Phase 5A / 5B)**
- **Phase 5A:** Toggleable Grad-CAM heatmap overlay on `PokedexCard.jsx`.
- **Phase 5B:** `localStorage` Field Log (scan history / sighting list).
- Optional Web Speech API (`Speak` / `Stop`) Pokédex voice button, final UI polish, and deployment.

## Phase 5A — Toggleable Grad-CAM Overlay (2026-12-28)

### What Was Built
- **Grad-CAM (`backend/app/classifier.py`):** Split preprocessing into `_prepare_cropped_image()` (`EXIF transpose → RGB → Resize(256) → CenterCrop(224)`). Kept `classify()` fast with `torch.no_grad()`, and added `classify_with_gradcam()` hooking `model.features[-1]` inside `_GRADCAM_LOCK` + `try/finally` (pure NumPy + Pillow colormap, `alpha=0.45`, no OpenCV).
- **Endpoint (`backend/app/predictor.py`, `backend/app/main.py`):** Added `predict_with_gradcam()` and optional `include_gradcam: bool = Form(False)` on `POST /identify` returning `gradCamImage` as a `data:image/png;base64,...` string (or `null` when `false`).
- **Frontend (`frontend/src/api.js`, `PokedexCard.jsx`, `App.jsx`):** Added an accessible **`Show AI Focus` / `Hide AI Focus`** button that fetches `include_gradcam=true` on demand and caches the overlay locally for instant toggling.
- **Tests (`backend/tests/test_identify.py`):** Added `test_identify_include_gradcam_returns_data_url`.
- <img width="790" height="743" alt="Screenshot 2026-12-29 104044" src="https://github.com/user-attachments/assets/0aa39daf-d26e-4448-845c-ff787f839c53" />


### Key Takeaways & Fixes
- **Crop alignment:** Blending the 7×7 heatmap onto the exact `CenterCrop(224)` frame prevents hotspots from drifting off the insect on wide/tall phone photos.
- **Thread safety & no leaks:** Guarding the shared singleton `_MODEL` with `threading.Lock()` and removing hooks inside `try/finally` keeps concurrent requests safe (0 leaked hooks).
- **Zero extra dependencies:** Pure NumPy + Pillow avoided heavy OpenCV installs and kept `frontend/package.json` untouched.

### Doubt Session
- **Why `pytest` failed with `No module named 'torch'` & `thinking_level` mismatch:** Global Python was used instead of `backend/.venv`. Once activated, `test_ask.py` caught `{"thinking_level": "minimal"}` vs. `"low"` — updated the assertion in `test_ask.py` to match `"minimal"` and committed cleanly.
- **Gemini API free-tier limits:** Checked AI Studio Rate Limit tab (`Default Gemini Project`) — `gemini-4-hydrogen` is `5 RPM / 20 RPD`, while `gemini-3.5-flash-lite` is `15 RPM / 500 RPD` (daily reset at 1:30 PM IST).

### Verification
- `python -m pytest -v` (`backend\.venv`): **15/15 passed**.
- **Real Grad-CAM smoke test:** `apis_dorsata` (`0.872`) exact top-1 match on fast vs. Grad-CAM path, `224×224` RGB PNG (`10,662 bytes`), `0` leaked forward/backward hooks.
- `npm.cmd run lint` & `npm.cmd run build` (`frontend\`): **0 warnings/errors**, clean build.
- **Live UI Smoke Test:**
  - Plain Tiger Butterfly (*Danaus chrysippus*, `90%`, Harmless) → hotspot locked accurately onto bodies/wings[cite: 3].
  - Low Confidence (`OIP.webp`, `37%` Indian Honey Bee closest guess) → Grad-CAM worked on unconfirmed scan, showing why confidence was low (focus pulled toward the bright flower edge).

### Next Step (Voice + Phase 5B)
- Add zero-dependency Web Speech API (`Speak` / `Stop`) voice readout.
- Build **Phase 5B: Field Log** (`localStorage` sightings, `X / 20` progress counter, optional Leaflet map).
- Final UI/UX polish pass, then **Phase 6 Deploy** and **Phase 7 README + Resume**.

## Phase 5B — Voice Readout & Field Log (2026-12-29)

### What Was Built
- **Voice (`useSpeech.js`):** Native Web Speech API (`en-IN` → `en` natural/female priority, `rate: 0.96`, `pitch: 1.03`), `sanitizeForSpeech()`, `onvoiceschanged` warm-up, and ~120ms Web Audio Pokédex chime. Added **Speak / Stop** (`PokedexCard.jsx`) and **Listen / Stop** (`FieldGuideChat.jsx`).
- **Markdown Fix (`FieldGuideChat.jsx`):** Pure JSX `renderInlineMarkdown()` for `**bold**` and `*italic*` (no raw `*` around Latin names).
- **Field Log (`fieldLog.js`, `FieldLog.jsx`, `App.jsx`):** `localStorage` (`biodex_field_log_v1`, 40-entry cap, `~120px` JPEG `q=0.6` thumbnails). Slide-over drawer with `X / 20` progress bar (`status === "identified"` only), safety filter chips (`All`, `Harmless`, `Caution`, `Venomous`), delete, and inline **Clear All**.

### Key Takeaways & Fixes
- **Quota & mock safety:** `localStorage.setItem` retries without thumbnails on `QuotaExceededError`. `addSighting()` runs only inside `runLiveScan()` (`!useMockMode`).
- **Speech cleanup:** Calls `speechSynthesis.cancel()` on **Stop**, species switch, chat submit, unmount, and `visibilitychange`.
- **Voice note:** Desktop browser voices sound robotic — parked for future upgrade (Edge/Android neural voices or backend TTS).

### Verification
- `npm.cmd run lint` (`oxlint`): **0 warnings, 0 errors**.
- `npm.cmd run build` (`vite build`): **clean build**.
- `git diff frontend/package.json`: **empty** (zero extra packages).

### Next Step
- **UI/UX Polish Pass** (mobile `390×844` + desktop, Grad-CAM crop framing), then **Phase 6 Deploy** and **Phase 7 README + Resume**.

## Phase 5C — Misty Rainforest Glass UI Polish & Layout Cleanup (2026-12-29)

### What Was Built
- **Background & Glass System (`frontend/src/index.css`, `frontend/src/App.jsx`, `frontend/public/bg-rainforest.png`):** Added a real misty slate-blue rainforest photo (`fixed inset-0 h-full w-full scale-105 object-cover object-center`) under a cool dark-blue scrim (`from-[#07111d]/55 via-[#0a1929]/45 to-[#06101b]/75`). Applied translucent frosted glass (`bg-[#0c1a28]/40 backdrop-blur-xl border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10`) to outer panels only, keeping inner boxes and chips plain (`bg-white/[0.06] border-white/10`) with no nested `backdrop-blur`.
- **Minimal Nav & Single Scan Hero (`frontend/src/App.jsx`, `frontend/src/components/ScannerUpload.jsx`):** Simplified the navbar to **`BIODEX`** (left) and **`Log (X/20)`** (right). Removed the redundant `READY` / `IDENTIFIED` / `LOW CONF.` / `ERROR` pill, the 3 decorative specimen preview cards (`Plain Tiger`, `Honey Bee`, `Banded Hornet`), the duplicate `Scan Specimen` button, and the `STEP 01–03` boxes. Replaced the home screen with one vertically centered glass scan card (`max-w-xl mx-auto`), and hid the dev-mode preset bar behind `?dev=1` in the URL.
- **Balanced Result Plate (`frontend/src/components/PokedexCard.jsx`):** Hid the duplicate upload dock (`filename | Retake`) while viewing a result (`status === "identified" || status === "low_confidence"`). Rebalanced the two-column grid (`lg:grid-cols-12 lg:items-start`) by moving **`Other Close Matches`** and **`Regions` / `Habitat`** underneath the left photo card, filtering out `< 1%` runner-ups, and keeping the subtle **`224×224 model crop`** pill centered at the bottom when AI Focus is active.
- **Chat & Field Log Polish (`frontend/src/components/FieldGuideChat.jsx`, `frontend/src/components/FieldLog.jsx`):** Shortened quick-tap chips to **`Danger?`**, **`ID traits`**, **`Habitat`**, and **`Look-alikes`** (mapping to full natural questions) to prevent orphan wrapping. Updated `FieldLog` to denser frosted glass (`bg-[#0a1624]/80 backdrop-blur-2xl`) with aligned `items-center gap-3` rows, dark translucent `LoadingSkeleton` (`bg-white/10`), and dark-surface focus rings (`focus-visible:ring-offset-[#0f1d2c]`).
- **Safety contrast:** Kept high-contrast crimson (`bg-rose-500/20`) on `Venomous` badges and runner-up danger warnings so alerts stand out unmistakably against the dark glass theme.

### Key Takeaways & Fixes
- **Why CSS gradients didn't look glassy:** `backdrop-blur-xl` needs real visual detail behind it to refract light; dropping in `bg-rainforest.png` immediately gave the cards an authentic frosted-glass look.
- **No nested `backdrop-blur`:** Restricting blur to outer containers keeps inner elements sharper and avoids mobile scroll jank.
- **Zero extra dependencies:** Built purely with Tailwind CSS v4—`backend/`, `frontend/package.json`, `useSpeech.js`, `fieldLog.js`, and `api.js` were left untouched.
<img width="1165" height="905" alt="Screenshot 2026-12-29 123455" src="https://github.com/user-attachments/assets/5e00315d-634f-41ab-b594-6d579ebf040b" />


### Doubt Session
- **Why the redesign initially felt identical to the old layout:** Phase 1/2 dev controls (`Live API | Harmless | Caution | Venomous | Low Conf. | Error`) and duplicate scan buttons were still visible to normal users. Gating dev presets behind `?dev=1` and hiding the upload bar on results fixed the clutter.
- **Large background asset (`5.41 MB`):** `frontend/public/bg-rainforest.png` works on GitHub and localhost, but should be compressed to WebP/JPG (~150–300 KB) before Phase 6 deployment for fast mobile 4G loading.
- **Branch & asset note (`phase-ui-polish`):** `scale-105` on `bg-rainforest.png` covers most of the corner watermark—crop/check it when compressing the `5.41 MB` PNG to WebP/JPG for Phase 6.

### Verification
- `npm.cmd run lint` (`oxlint`, `frontend\`): **0 warnings, 0 errors** (11 files, 104 rules).
- `npm.cmd run build` (`vite build`, `frontend\`): **succeeded** in `576ms` (CSS `46.10 kB → 41.21 kB`, JS `272.93 kB → 266.38 kB`).
- `git diff frontend/package.json`: **empty**.
- Confirmed mock preset bar remains accessible via `http://localhost:5173/?dev=1` without cluttering the default UI.

### Next Step (Phase 6 — Deploy)
- Visual smoke test on desktop and `390×844` mobile, then merge `phase-ui-polish` into `main` and push to GitHub.
- Compress `bg-rainforest.png` to WebP/JPG for fast 4G loading.
- Deploy FastAPI backend (Hugging Face Spaces / Render) and React frontend (Vercel / Netlify), run a live phone camera test, then finish **Phase 7 (README + Resume)**.

## Phase 6 — Deployment & Production Optimization (2026-12-30)

### Live URLs
- **Frontend (Vercel):** https://biodex-eight.vercel.app
- **Backend (Render, Docker):** https://biodex-6rqk.onrender.com
- **Health Check:** https://biodex-6rqk.onrender.com/health

### Architecture & Platform Pivot
- **Original plan:** Hugging Face Spaces (Docker) — pivoted after discovering HF moved Docker/Gradio Spaces behind the paid PRO plan ($9/mo).
- **Final stack:** Render Free Web Service (Docker, 512 MB RAM, 0.1 CPU, `--workers 1`, Singapore region) + Vercel Hobby (Vite/React, `frontend` root directory).
- **Model weights:** Allow-listed `backend/app/weights/best_mobilenetv3.pth` (6.29 MB) in `.gitignore` so Render builds directly from GitHub (`main`) without external download dependencies.
- **Asset optimization:** Compressed rainforest background from PNG (~4.57 MB) to WebP (`bg-rainforest.webp`, ~50.8 KB) for fast mobile loading.

### Key Config
- **Backend (`Dockerfile`):** CPU-only `torch`/`torchvision`, non-root user (`user`, UID 1000), dynamic `${PORT:-8000}`, `OMP_NUM_THREADS=1`, `MALLOC_TRIM_THRESHOLD_=100000`.
- **Render env vars:** `ALLOWED_ORIGINS`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `MODEL_PATH`, `MODEL_VERSION`, `CONFIDENCE_THRESHOLD`.
- **Vercel env var:** `VITE_API_URL=https://biodex-6rqk.onrender.com` (type: **Config**, environment: **Production**).

### Bugs Hit & Fixed
1. **HTTP 404 on `/identify` after initial Vercel deploy:** Render logs showed zero incoming `/identify` requests because Vite didn't bake `VITE_API_URL` into the production build.
   - **Root cause:** `VITE_API_URL` was saved on Vercel as a `Secret` scoped only to `Preview` (Vercel blocks `VITE_*` public prefixes as Secrets).
   - **Fix:** Deleted the Secret entry, re-added `VITE_API_URL` as **Config** for **Production**, and triggered a fresh Vercel redeploy.

### Verification
- `GET /health` → `200 OK` on Render.
- Live end-to-end test on Vercel: normal scan (`/identify`), Grad-CAM (`Show AI Focus`), and Field Guide chat (`/ask` with `gemini-3.5-flash-lite`) all working.
- *Known free-tier behavior:* Render sleeps after 15 min idle (~50s cold start on the first request).

## Phase 7 — v1.0.0 Documentation, UI Polish & Release (2026-12-31)

### What Was Built
- Root `README.md`: Added live Vercel/Render links, architecture diagram, tech stack table, 20-species roster (14 Harmless, 4 Caution, 2 Venomous; 12 Common, 7 Uncommon, 1 Rare), local dev/deployment config, verified Phase 3B/3C ML evaluation tables, and safety disclaimer.
- UI badge polish (`frontend/src/components/PokedexCard.jsx`): Kept the `max-w-7xl` layout and only relocated the Safety pill beside a larger Rarity pill below the specimen photo (`min-h-10 px-4 py-2 text-sm font-semibold`), removed `MODEL MATCH` / `Unconfirmed` and the dot separator, and added tiered rarity styling (`Common` slate, `Uncommon` sky blue, `Rare` violet-fuchsia-gold gradient with `✨` and card glow for *Sternocera chrysis*).
- Release prep: Drafted internship resume bullets and prepared `v1.0.0` Git tag before Phase 8 routing changes.

### Key Takeaways & Fixes
- Honest evaluation reporting: Locked verified Epoch 11 metrics (`Top-1 81.59%`, `Top-3 93.41%`, `Macro-F1 0.8247`, `Loss 0.7026`, parity diff `0.000024`) alongside real limitations—OOD overconfidence (`9/26 = 34.62%` rejected at `0.60`), honeybee swaps (`apis_dorsata` ↔ `apis_cerana`, 10), and `vespa_tropica` recall (`13/23`, F1 `0.634`) mitigated by the `≥ 0.15` runner-up `Venomous` warning.
- Rare-discovery feedback: Differentiated rarity colors (slate/sky/violet-gold) from safety colors (emerald/amber/rose) so users instantly distinguish rarity from danger; kept the full-width red `Venomous` banner pinned at the top of the right card.
- Scope freeze: Closed out BioDex `v1.0.0` cleanly on `main` before introducing multi-page routing in Phase 8.

### Verification
- Vercel Production deploy confirmed Ready for commit `dcdb17d` (`biodex-eight.vercel.app`); Render backend live (`biodex-6rqk.onrender.com`).
- Backend tests referenced in README: `python -m pytest -v` (`8/8` passed in `7.31s`).
- Dataset split note to double-check once later: Phase 3A report logged `2,865` unique images while Phase 3B loaders summed to `2,866` (`2,006 + 420 + 440`); README cites loader counts (`n = 440` test) for consistency.
- Check live site (`Ctrl + Shift + R`) after pushing `PokedexCard.jsx` — especially *Sternocera chrysis* (Jewel Beetle) for the `Rare` violet-gold glow.

### Next Step (Phase 8)
- Phase 8A: Add SPA routing + `vercel.json` rewrite, Home (`/`) landing page, move scanner to `/scan`, and trigger silent Render health pre-warm ping on landing.
- Phase 8B: Add Explore (`/observations`) feed using rate-limited iNaturalist v1 read API + `localStorage` sightings.
- Phase 8C: Add observation detail page (`/observations/:id`).

## Phase 8A — Multi-Page Routing, Shared Layout & Home Page (`2027-01-01`)

**Branch:** `phase8-multipage` (branched from `main` / `v1.0.0`) · **Commit:** `28ab44e`
**Scope:** 100% frontend + docs (zero changes to `backend/`, `ml/`, Docker, or Render).

### Decisions & Changes
- **`SPEC.md` (Section 6):** Locked route map (`/`, `/scan`, `/observations`, `/observations/:id`), explicit Phase 8C ID prefixes (`species-`, `log-`, `inat-`), frosted glass design system (`bg-rainforest.webp`, `#0c1a28/40`, `#0a1929` CTA), static `frontend/src/data/species_db.json` copy rule (canonical source remains `backend/app/data/species_db.json`), and local `.webp` thumbnail strategy for Phase 8B.
- **`frontend/vercel.json`:** Preserved existing `headers` untouched and added SPA catch-all rewrite `{ "source": "/(.*)", "destination": "/index.html" }` so direct loads/refreshes on nested routes never 404.
- **Routing (`frontend/src/App.jsx`):** Installed `react-router-dom` (0 vulnerabilities). Used direct imports (no `React.lazy`, since bundle is small) with `<BrowserRouter>` wrapping `Layout`, `/`, `/scan`, and catch-all redirect to `/`.
- **Shared shell (`frontend/src/components/Layout.jsx`):** Mounted `/bg-rainforest.webp` + dark scrim once, kept frosted navbar (`BIODEX`, `Home`, `Scan`, existing `Log (X/20)` drawer — `Explore` hidden until 8B), and added a one-time non-blocking `GET ${VITE_API_URL}/health` wake-up ping with a 65s `AbortController` timeout so `/` → `/scan` navigation never aborts Render wake-up.
- **Home (`frontend/src/pages/HomePage.jsx`):** Lean layout (skipped 3-card "How It Works"): hero card + `Scan an Insect` CTA + wake-up pill, 1-row stats strip (`20`, `81.59% / 93.41%`, `14 / 4 / 2`, `6.29 MB`), mimicry pair (*Amata polymorpha* ↔ *Vespa tropica*), glowing `Rare` *Sternocera chrysis* teaser card, and disclaimer footer.
- **Scan (`frontend/src/pages/ScanPage.jsx`):** Moved existing `ScannerUpload` + `PokedexCard` + `FieldGuideChat` + `Speak` + `?dev=1` mock presets + `localStorage` auto-save workflow untouched.
- **Static species data:** Copied `backend/app/data/species_db.json` → `frontend/src/data/species_db.json` for Vercel builds and offline Phase 8B.

### Verification
- `npm.cmd run lint` (`oxlint`): **0 warnings, 0 errors** (14 files, 104 rules).
- `npm.cmd run build` (`vite build`): **passed** in 359ms.
- Local browser & DevTools checks:
  - `/`, `/scan`, and hard refresh on `/scan` loaded cleanly without 404s.
  - `/scan?dev=1` presets (`Harmless`, `Venomous`, `Error`) rendered cleanly.
  - Live FastAPI backend check (`uvicorn app.main:app --reload`): `GET /health` returned `200` (6–18 ms), live upload classified *Sternocera chrysis* (`100% Match`, `Show AI Focus`, `Saved ✓`), and navbar counter updated live (`Log (2/20)` → `Log (3/20)`).

### Gotchas Observed
- **No `frontend/.env` / `.env.local`:** `frontend/src/api.js` defaults to `http://localhost:8000`. Initial 21 ms `health` failure and `Identification Failed` occurred simply because local `uvicorn` was stopped. In dev, React `StrictMode` double-mount also produces an expected `(canceled)` first `health` fetch.
- **`vite-plus` Devframe overlay:** Can appear over `/scan` with a 6-digit terminal OTP prompt during dev; opening `/scan?dev=1` directly or closing the overlay bypasses it.
- <img width="1173" height="873" alt="Screenshot 2027-01-01 104441" src="https://github.com/user-attachments/assets/0a441162-7007-4951-98db-5958268fcb6b" />


### Deferred Polish & Next Steps (Phase 8B Prep)
- Mobile `< 640px` navbar alignment (`Log (X/20)` wraps alone on row 2) and `HomePage.jsx` stats grid label wrapping (`81.59% / 93.41%`, `SAFE / CAUTION / VEN.`, `MOBILENETV3-SMALL`).
- Optional future swap of `bg-rainforest.webp` to an `src/assets/` import so Vite auto-hashes filenames against cached Vercel headers.
- Optional `mockData.js` preset thumbnail cleanup (dev presets currently reuse the beetle preview image on non-beetle entries).
- Local Phase 8B prep (uncommitted): 20/20 CC-licensed `.webp` thumbnails (~616 KB total) + `attribution.json` saved to `frontend/public/species/`; spot-check `xylocopa_latipes.webp` (5.4 KB) and `macroglossum_belis.webp` (288×640) before committing.
- Next milestone: Phase 8B (`/observations` Explore Feed, shared `badges.js`, Search + Safety/Rarity pills, cached iNaturalist Community tab, moving `Log (X/20)` to `/observations?tab=log`).
