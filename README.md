# BioDex

An AI-powered, Pokédex-inspired field guide web app for identifying **20 Indian insect species** from photos—combining a lightweight CPU-deployed **MobileNetV3-Small** classifier, on-demand **Grad-CAM** visual explanations, a deterministic ground-truth database (`species_db.json`), and a grounded **Gemini** Q&A guide.

> **Live Demo:** [biodex-eight.vercel.app](https://biodex-eight.vercel.app)  
> **API Endpoint:** [biodex-6rqk.onrender.com](https://biodex-6rqk.onrender.com)  
> *Note: The backend runs on Render's free tier and sleeps after 15 minutes of inactivity—the first scan after idle typically takes 30–60 seconds to wake up.*

---

## Key Features

* **Photo & Mobile Camera Identification:** Drag-and-drop upload or mobile camera capture with EXIF orientation correction (`ImageOps.exif_transpose`) and client-side JPEG/PNG/WebP + 5 MB validation.
* **Safety-First Mimicry Handling:** Designed around real-world Indian look-alike pairs (*Episyrphus balteatus* ↔ *Polistes wattii*, and *Amata polymorpha* ↔ *Vespa tropica*), surfacing prominent `Venomous` alerts and a runner-up safety warning whenever a venomous species scores **`≥ 0.15`**.
* **Explainable AI (Grad-CAM):** On-demand **Show AI Focus** overlay highlights the image regions driving MobileNetV3-Small's prediction (`224×224` model crop).
* **Grounded Field Guide Chat:** Conversational Q&A powered by the Google Gemini API (configured via `GEMINI_MODEL`), constrained by `species_db.json` metadata (habitat, regions, ID traits, look-alikes, and safety notes) to curb hallucinations.
* **Voice Readout & Local Field Log:** Browser speech synthesis (`Speak` / `Stop`) and a `localStorage`-backed discovery log (`Log (X/20)`) with tiered rarity badges (`Common`, `Uncommon`, and glowing `Rare`).
* **Low-Confidence Guardrail:** Flags uncertain predictions below the **`0.60`** confidence threshold (`CONFIDENCE_THRESHOLD`) with retake tips instead of forcing a misleading match.

---

## Architecture

```text
Browser (React + Vite + Tailwind CSS v4 on Vercel Hobby)
  │  Static bundle + compressed bg-rainforest.webp (~50.8 KB)
  │  POST /identify (image) | POST /ask (grounded Q&A)
  ▼
FastAPI + Uvicorn (Docker, Python 3.11 on Render Free — Singapore)
  ├─► MobileNetV3-Small (CPU-only PyTorch, best_mobilenetv3.pth — 6.29 MB)
  │     └─► Grad-CAM heatmap overlay (on demand)
  ├─► Ground-Truth Metadata (backend/app/data/species_db.json)
  │     └─► Rarity, safety tier, look-alike IDs, regions, habitat, tips
  └─► Gemini API (GEMINI_MODEL env var)
        └─► Contextual Q&A grounded by species_db.json
```

**Why separated?** Deterministic facts (common/scientific names, safety ratings, venom warnings, regions) always come from `species_db.json`—never from the LLM—while Docker memory tuning keeps PyTorch inference stable inside Render's 512 MB RAM free tier.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS v4, Web Speech API, `localStorage` |
| **Backend** | Python 3.11, FastAPI, Uvicorn, Pillow, NumPy |
| **ML & Explainability** | PyTorch (CPU-only: `torch==2.16.0+cpu`, `torchvision==0.29.2+cpu`), MobileNetV3-Small, Grad-CAM, Google Colab (T4 GPU training) |
| **Generative AI** | Google Gemini API (configured via `GEMINI_MODEL`) |
| **Deployment** | Vercel Hobby (static CDN), Render Free Web Service (Docker, Singapore), GitHub auto-deploy |

---

## Dataset, Training & Evaluation (`ml/`)

### Dataset & Hygiene (`ml/prepare_data.py`)
* **Source & Scope:** Curated from iNaturalist across **20 Indian insect species** (**14 Harmless, 4 Caution, 2 Venomous**; **12 Common, 7 Uncommon, 1 Rare**), capped at up to 150 images per class (16 for *Macroglossum belis*; *Amata passalis* used for `amata_polymorpha`).
* **Deduplication & Splitting:** SHA-256 deduplication dropped 1 duplicate before building a reproducible **70 / 15 / 15** split (`--seed 42`; loaders: `train=2,006`, `val=420`, `test=440`) alongside **26 isolated out-of-distribution (OOD)** test images with **zero SHA-256 overlap**.
* **Class Imbalance:** Flagged a **9.38×** class imbalance (`> 2.0×`), handled with inverse-frequency class-weighted `CrossEntropyLoss` (*Macroglossum belis* weight `9.12` vs. *Amata polymorpha* `0.96`).

### Training Setup (`ml/train.py`)
* **Model:** Pretrained `mobilenet_v3_small` fine-tuned with a 20-class head on a **Google Colab T4 GPU** (`epochs=20`, `batch_size=32`, `lr=3e-4`, `seed=42`).
* **Transforms:** Train-only augmentation (`RandomResizedCrop(224)`, `RandomHorizontalFlip`, `RandomRotation(15)`, `ColorJitter`); parity-safe eval/serve transform (`Resize(256)` → `CenterCrop(224)` → `ToTensor()` → ImageNet `Normalize`), with `ImageOps.exif_transpose()` applied on uploads in production.
* **Checkpoint Selection:** Best weights saved at **Epoch 11** by validation Macro-F1 (**`0.7607`**), avoiding mild overfitting seen by Epoch 20 (train accuracy `99.0%` while validation loss rose `0.768 → 0.887`).
* **Packaged Artifact:** `best_mobilenetv3.pth` (**6.29 MB**) allow-listed in `.gitignore` (`!backend/app/weights/best_mobilenetv3.pth`) alongside alphabetical `class_names.json` (`0..19`).

### Held-Out Test Results (Epoch 11, `n = 440`)

| Metric | Score |
| :--- | :--- |
| **Top-1 Accuracy** | **81.59%** |
| **Top-3 Accuracy** | **93.41%** |
| **Macro-F1** | **0.8247** |
| **Test Loss** | **0.7026** |
| **Train / Serve Parity (top-1 prob diff)** | **`0.000024`** (`< 1e-4`) |
| **OOD Rejection (`< 0.60` threshold)** | **9 / 26 (34.62%)** |
| **Backend Unit Tests (`pytest`)** | **8 / 8 passed** (`7.31s`) |

### Mimicry / Look-Alike Pair Evaluation (Test Set)

| Species | Safety | Test Correct | Cross-Pair Error |
| :--- | :--- | :--- | :--- |
| Marmalade Hoverfly (*Episyrphus balteatus*) | Harmless | 19 / 23 (82.6%) | 1 → *Polistes wattii* |
| Indian Paper Wasp (*Polistes wattii*) | Caution | 18 / 23 (78.3%) | 1 → *Episyrphus balteatus* |
| Wasp Moth (*Amata polymorpha*) | Harmless | 19 / 23 (82.6%) | 0 → *Vespa tropica* |
| Greater Banded Hornet (*Vespa tropica*) | **Venomous** | 13 / 23 (56.5%, F1 `0.634`) | 2 → *Amata polymorpha* |

### Known Limitations & Safety Mitigations
* **OOD Overconfidence:** Softmax thresholding alone (`0.60`) rejected only **9/26 (34.62%)** OOD images; **17/26** scored above `0.60` (e.g., `crow_1.jpg` → *Xylocopa latipes* at `99.96%`, and `apis_dorsata` absorbed 6 OOD images). Planned improvement: temperature scaling or embedding/energy-based OOD scoring.
* **Hardest Classes:** Mutual honeybee confusion (*Apis dorsata* ↔ *Apis cerana*, **10 swaps**) and lower recall on *Vespa tropica* (`13/23`). Mitigated in the API via a **`Venomous` runner-up warning whenever a venomous species scores `≥ 0.15`**.
* **Small-Sample Variance:** *Macroglossum belis* scored `1.000` (`3/3` test), treated as noisy due to only 16 total images.

---

## Supported Species (20)

| Common Name | Scientific Name | Safety | Rarity |
| :--- | :--- | :--- | :--- |
| Marmalade Hoverfly | *Episyrphus balteatus* | Harmless | Common |
| Indian Paper Wasp | *Polistes wattii* | Caution | Common |
| Wasp Moth | *Amata polymorpha* | Harmless | Uncommon |
| Greater Banded Hornet | *Vespa tropica* | Venomous | Uncommon |
| Plain Tiger Butterfly | *Danaus chrysippus* | Harmless | Common |
| Common Mormon Butterfly | *Papilio polytes* | Harmless | Common |
| Lime Swallowtail | *Papilio demoleus* | Harmless | Common |
| Giant Honey Bee | *Apis dorsata* | Caution | Common |
| Indian Honey Bee | *Apis cerana* | Caution | Common |
| Tropical Carpenter Bee | *Xylocopa latipes* | Caution | Uncommon |
| Transverse Ladybird | *Coccinella transversalis* | Harmless | Common |
| Wandering Glider Dragonfly | *Pantala flavescens* | Harmless | Common |
| American Cockroach | *Periplaneta americana* | Harmless | Common |
| Indo-Pacific Praying Mantis | *Hierodula patellifera* | Harmless | Uncommon |
| Two-Spotted Field Cricket | *Gryllus bimaculatus* | Harmless | Common |
| Orange Blister Beetle | *Mylabris pustulata* | Venomous | Uncommon |
| Red Cotton Bug | *Dysdercus cingulatus* | Harmless | Common |
| Common Hummingbird Hawk-Moth | *Macroglossum belis* | Harmless | Uncommon |
| Common Picture Wing Dragonfly | *Rhyothemis variegata* | Harmless | Uncommon |
| Jewel Beetle | *Sternocera chrysis* | Harmless | Rare |

---

## Local Development

### Prerequisites
* Node.js & npm
* Python 3.11+
* A Gemini API key (optional if testing classification only)

### Frontend (`frontend/`)
```bash
cd frontend
npm install
# Set VITE_API_URL=http://localhost:8000 in frontend/.env.local
npm run dev
```

### Backend (`backend/`)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# Configure ALLOWED_ORIGINS, GEMINI_API_KEY, GEMINI_MODEL, MODEL_PATH, MODEL_VERSION, CONFIDENCE_THRESHOLD
python -m pytest -v
```
Start the FastAPI server using the startup command defined in `backend/Dockerfile`.

---

## Production Configuration

* **Render Container Tuning:** `--workers 1`, `OMP_NUM_THREADS=1`, and `MALLOC_TRIM_THRESHOLD_=100000` keep CPU-only PyTorch and Grad-CAM comfortably inside Render's 512 MB RAM ceiling.
* **Environment Variables:**
  * **Render:** `ALLOWED_ORIGINS`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `MODEL_PATH`, `MODEL_VERSION`, `CONFIDENCE_THRESHOLD`
  * **Vercel:** `VITE_API_URL` (must be stored as **Config** for **Production**, not a Secret, so Vite injects it at build time)
* **CORS:** `ALLOWED_ORIGINS` restricts API access to `https://biodex-eight.vercel.app` and `http://localhost:5173`.

---

## Roadmap

* [x] Phase 1: React + Vite + Tailwind CSS v4 mobile-first UI, camera upload, confidence bars, voice readout, and local log
* [x] Phase 2: FastAPI backend grounded in `species_db.json` with mimicry/venom warnings
* [x] Phase 3: Dataset curation, MobileNetV3-Small training (`81.59%` Top-1, `0.8247` Macro-F1), and parity-verified backend integration
* [x] Phase 4–5: Grad-CAM explainability & grounded Gemini Field Guide chat
* [x] Phase 6: $0 production deployment (Render Docker + Vercel Hobby)
* [x] Phase 7: Documentation, badge/rarity UI polish, and `v1.0.0` release
* [ ] Phase 8: Multi-page iNaturalist-style Home (`/`), Explore (`/observations`), and observation detail views

---

## Disclaimer

BioDex is an educational ML project and **not** a substitute for expert entomological or medical advice. Never touch or handle an insect you cannot positively identify—especially potential wasps, hornets, or blister beetles.