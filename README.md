# GenAI Creative Studio

A local-first web prototype for creative and marketing teams to generate, evaluate, compare, and iteratively refine campaign visuals across multiple `fal.ai` image generation models.

---

## Architektur (Architecture)

```text
Frontend (React + TypeScript + Vite + @xyflow/react)
   │  Shared Zustand Session DAG (Studio View <-> Node Canvas View)
   ▼  REST JSON + Optional X-Fal-Key Runtime Override Header
Backend API Layer (Python + FastAPI + Pydantic v2)
   ├── Key Resolver (UI X-Fal-Key Override -> .env FAL_KEY Fallback)
   ├── Image-Only Model Registry & Budget Allowlist (Video Blocked)
   ├── Model Adapter Layer (Schema & Aspect-Ratio Normalization)
   ├── Local Session & Asset Mirror (backend/data/sessions + assets)
   └── CopilotServiceProtocol (Phase 2 Extension Seam, Disabled in v1)
   ▼  fal_client.AsyncClient(key=...)
GenAI Provider (fal.ai Serverless Queue API)
   ├── Budget Test Tier (~0.001–0.003 EUR): NVIDIA Sana, SDXL-Lightning (T2I & Img2Img), FLUX.1 Schnell
   └── Studio Pro Tier (~0.03–0.04 EUR): FLUX.1 Kontext [Pro], FLUX.1 Dev Img2Img, Recraft V3, Google Imagen 4
```

### Dual-Mode Iterative UX Concept
Every creative session is represented as a **Directed Acyclic Graph (DAG)** shared by two synchronized workspace views:
1. **Studio View (Default for Marketing Users):** Guided prompt composer, plain-language model cards with transparent cost badges, aspect-ratio format presets (`1:1 Post`, `4:5 Feed`, `9:16 Story`, `16:9 Banner`), hero inspection stage, one-click iterative actions (*Refine Scene with Kontext*, *Budget Img2Img Variation*, *Restyle with Another Model*, *Compare Side-by-Side*, *Upload Reference*), and a chronological session history panel.
2. **Node Canvas View (`@xyflow/react`):** Renders the exact same session as connected **Creative Cards** (rather than low-level technical spaghetti). Power users can expand **Advanced Parameters** (`seed`, `guidance_scale`, `strength`, `num_inference_steps`, `style_preset`, `negative_prompt`), drag from any output handle to branch new iterations, and compare multiple models side-by-side.

Detailed planning documents:
- System Architecture: [architecture.md](planning/architecture.md)
- Frontend Wireframes & UX Spec: [wireframes.md](planning/wireframes.md)
- Implementation Plan: [implementation_plan.md](planning/implementation_plan.md)

---

## Technologieentscheidungen (Technology Decisions)

| Component | Choice | Rationale |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS | Fast local startup, strict end-to-end typing, and clean responsive styling with bundled `Archivo` variable typography (`@fontsource-variable/archivo`) for offline reliability. |
| **Graph Canvas** | `@xyflow/react` v12 + `@dagrejs/dagre` | Interactive lineage visualization, custom interactive node cards, mini-map, viewport controls, and automatic left-to-right tree layout. |
| **State Management** | Zustand | Single shared store keeping Studio View, Node Canvas View, and Side-by-Side Comparison synchronized without state duplication. |
| **Backend** | Python 3.11+, FastAPI, Pydantic v2 | Native `async`/`await` concurrency, automatic OpenAPI docs (`http://localhost:8000/docs`), and declarative schema validation across heterogeneous model APIs. |
| **GenAI SDK** | `fal-client` (`AsyncClient`) | Official async queue subscription client supporting per-request dynamic API keys (`AsyncClient(key=...)`) for runtime key switching. |
| **Storage** | Local JSON + Static Image Mirror | Persists session graphs and mirrors generated/uploaded images into `backend/data/` so history survives restarts without requiring an external database. |

---

## Modellintegration (Model Integration & Parameter Abstraction)

Different `fal.ai` endpoints expect different sizing schemas (`image_size` presets vs. `{width, height}` objects vs. `aspect_ratio` strings), step constraints, and source-image inputs. Each model implements `BaseImageModelAdapter` (`backend/app/adapters/`), normalizing canonical frontend requests into provider-specific arguments:

| Model | Provider | `fal.ai` Endpoint | Supported Modes | Parameter Normalization Highlights | Tier & Est. Cost |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **NVIDIA Sana** | NVIDIA | `fal-ai/sana` | `generate` | Maps canonical ratios (`4:5` -> `{1024, 1280}`), steps, CFG, negative prompt | Budget (~0.001 EUR/MP) |
| **SDXL Lightning** | Stability / ByteDance | `fal-ai/fast-lightning-sdxl` | `generate` | Snaps `num_inference_steps` to valid distilled steps (`"1"`, `"2"`, `"4"`, `"8"`) | Budget (~0.0015 EUR/img) |
| **SDXL Lightning Img2Img** | Stability / ByteDance | `fal-ai/fast-lightning-sdxl/image-to-image` | `variation`, `edit` | Converts local `/assets/*` images to inline base64 data URIs + `strength` (`0.10–0.95`) | Budget (~0.0015 EUR/img) |
| **FLUX.1 Schnell** | Black Forest Labs | `fal-ai/flux/schnell` | `generate` | Maps canonical ratios to `image_size`, clamps steps (`1–12`) | Budget (~0.003 EUR/MP) |
| **FLUX.1 Kontext [Pro]** | Black Forest Labs | `fal-ai/flux-pro/kontext` | `edit` | Instructional scene editing (`image_url` + edit instruction + `4:5` -> `3:4` fallback) | Studio (~0.04 EUR/img) |
| **FLUX.1 Dev Img2Img** | Black Forest Labs | `fal-ai/flux/dev/image-to-image` | `variation`, `edit` | High-fidelity `image_url` transformation with `strength`, CFG, and step controls | Studio (~0.03 EUR/MP) |
| **Recraft V3** | Recraft | `fal-ai/recraft/v3/text-to-image` | `generate` | Exposes `style` (`realistic_image`, `digital_illustration`, `vector_illustration`), maps `4:5` -> `portrait_4_3` | Studio (~0.04 EUR/img) |
| **Google Imagen 4** | Google | `fal-ai/imagen4/preview` | `generate` | Uses native `aspect_ratio` strings (`16:9`, `9:16`, `1:1`) with transparent `4:5` -> `3:4` fallback | Studio (~0.04 EUR/img) |

**Budget Safety Guardrail:** `ModelRegistry` (`backend/app/adapters/registry.py`) strictly whitelists only the 8 image endpoints above and explicitly blocks video/3D endpoints.

---

## Agentic Coding / AI Usage

Developed using **Antigravity** (AI IDE & coding agent) paired with custom workspace skills (`skills/git-commit-version`, `skills/prompt-documentation-skill`, `skills/react-flow-canvas`, `skills/stride-threat-model`):
- **AI-Assisted Work:** Wireframe mockup generation, FastAPI adapter boilerplate, Pydantic schemas, React/Tailwind/`@xyflow/react` component scaffolding, and mocked `pytest` unit tests.
- **Human Decisions & Interventions:** Selecting the Dual-Mode Studio + Node Canvas progressive-disclosure concept for non-technical marketers, deferring the live LLM Brief Copilot to Phase 2 (preserving the 30 EUR budget while keeping the `CopilotServiceProtocol` seam), adding the ~0.001 EUR Budget Test model tier, refining visual design tokens (`#01605B` petrol, `#CBFCE9` mint, `#1D1D1B` rounded-square action buttons), and enforcing pre-commit secret/path/URL checks via `safe_commit.py`.
- Detailed reflection: [genAiUsage.md](documentation/genAiUsage.md)

---

## Setup & Execution

### Option 1: Windows One-Click Launcher (`start.bat` — Recommended on Windows)

No manual Python or Node.js installation required:
```powershell
git clone <repo-url>
cd GenAI_pipeline
.\start.bat
```
*(Or simply double-click `start.bat` in Windows Explorer.)*

`start.bat` automatically:
1. Creates `backend/.env` from `backend/.env.example` if missing.
2. Installs `uv` via `winget` (if needed), creates a Python 3.11 `.venv`, and installs `backend/requirements.txt`.
3. Installs Node.js LTS via `winget` (if needed) and builds `frontend/dist`.
4. Starts the app at **`http://localhost:8000`** and opens your browser. Enter your `fal.ai` API key in the web UI Settings modal (or edit `backend/.env`).

---

### Option 2: Docker (Linux, macOS, Windows)

Requires **Docker** and a **`fal.ai` API Key** (which can also be entered directly in the web UI after startup).

#### A. Run the pre-built image from GitHub Container Registry (`ghcr.io`)
```bash
docker run -p 8000:8000 -v genai_data:/app/backend/data ghcr.io/<owner>/<repo>:latest
```
Open **`http://localhost:8000`** in your browser. All session history, generated images, and background-removal model caches are persisted locally in the `genai_data` Docker volume. You can optionally pass `-e FAL_KEY=your_fal_api_key_here` or enter your key in the UI Settings modal.

#### B. Build and run from a cloned repository (`docker compose`)
```bash
git clone <repo-url>
cd GenAI_pipeline
# Optional: set FAL_KEY in .env (or enter it in the web UI)
docker compose up --build
```
Open **`http://localhost:8000`** in your browser. Local sessions and assets are persisted in `./backend/data`.

---

### Option 2: Native Local Development (with Live Reload)

#### Prerequisites
- **Python 3.11 or 3.12** (recommended for `rembg[cpu]` / `onnxruntime` wheel compatibility)
- **Node.js 18+ & npm**
- A **`fal.ai` API Key**

#### 1. Configure Environment (`.env`)
Copy `backend/.env.example` to `backend/.env` (or root `.env`) and insert your key:

* **Linux / macOS:**
  ```bash
  cp backend/.env.example backend/.env
  ```
* **Windows (PowerShell):**
  ```powershell
  Copy-Item backend\.env.example backend\.env
  ```

Edit `backend/.env`:
```env
FAL_KEY=your_fal_api_key_here
```

*(Note: You can also start the app without editing `.env` and enter or swap your `fal.ai` API key anytime inside the web UI via the top-right **API Key Configured / Settings** button.)*

#### 2. Install Dependencies

**Backend (Linux / macOS):**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

**Backend (Windows PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**Frontend (all platforms):**
```bash
cd frontend
npm install
```

#### 3. Run Automated Tests (Spends 0.00 EUR API Budget)
* **Linux / macOS:**
  ```bash
  cd backend
  ./.venv/bin/pytest -v
  ```
* **Windows (PowerShell):**
  ```powershell
  cd backend
  .\.venv\Scripts\pytest -v
  ```

#### 4. Start the Application Locally

* **Linux / macOS (one-command launcher):**
  ```bash
  chmod +x start_dev.sh
  ./start_dev.sh
  ```
* **Windows (one-command PowerShell launcher):**
  ```powershell
  .\start_dev.ps1
  ```

Open **`http://localhost:5173`** in your browser (FastAPI interactive Swagger docs are available at `http://localhost:8000/docs`).
