# GenAI Creative Studio

A local-first web prototype for creative and marketing teams to generate, evaluate, compare, and iteratively refine campaign visuals across multiple `fal.ai` image generation models and modular post-processing tools.

---

## Architektur (Architecture)

```text
Frontend (React + TypeScript + Vite + @xyflow/react)
   │  Shared Zustand Session DAG (Studio View <-> Node Canvas View + Undo/Redo)
   ├── Client-Side Modular Tools (0.00 EUR): Color Correct, Blur, Text Overlay, Transform, Blend
   ▼  REST JSON + Optional X-Fal-Key Runtime Override Header
Backend API Layer (Python + FastAPI + Pydantic v2)
   ├── Key Resolver (UI X-Fal-Key Override -> .env FAL_KEY Fallback)
   ├── Image-Only Model Registry & Budget Allowlist (Video/3D Blocked)
   ├── Model Adapter Layer (Schema & Aspect-Ratio Normalization)
   ├── Persistent Cost Ledger (backend/data/cost_ledger.jsonl)
   └── Local Session & Asset Mirror (backend/data/sessions + assets)
   ▼  fal_client.AsyncClient(key=...)
GenAI Provider (fal.ai Serverless Queue API)
   ├── Budget Test Tier (~0.001–0.015 EUR): NVIDIA Sana, SDXL-Lightning, FLUX.1 Schnell, FLUX.2 [turbo] Edit
   ├── Studio Pro Tier (~0.04–0.14 EUR): FLUX.2 [pro] Edit, Recraft V3, Google Imagen 4, Nano Banana Pro (T2I & Edit)
   └── AI Utility Endpoints: BiRefNet / Bria Background Removal & Real-ESRGAN / SeedVR2 / AuraSR / Clarity Upscale
```

### Dual-Mode Iterative UX Concept
Every creative session is represented as a **Directed Acyclic Graph (DAG)** shared by two synchronized workspace views:
1. **Studio View (Default for Marketing Users):** Guided prompt composer with plain-language quality presets and transparent cost badges, aspect-ratio format presets (`1:1 Post`, `4:5 Feed`, `3:4 Portrait`, `9:16 Story`, `16:9 Banner`), zoomable hero inspection stage with alpha-mask preview, one-click iterative actions (*Refine/Restyle*, *Remove Bg*, *Upscale*, *Color Correct*, *Blur*, *Add Text Styled*, *Transform*, *Blend Images*, *Compare Side-by-Side*, *Upload Reference*), and a chronological session history sidebar.
2. **Node Canvas View (`@xyflow/react`):** Renders the exact same session as connected **Creative Cards** with typed image, mask, and text handles. Power users can expand **Advanced Parameters** (`seed`, `guidance_scale`, `strength`, `num_inference_steps`, `style_preset`, `negative_prompt`), wire reusable prompt/mask/layer nodes, branch new iterations by dragging from any output handle, and compare multiple outputs side-by-side.

---

## Technologieentscheidungen (Technology Decisions)

| Component | Choice | Rationale |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS | Fast local startup, strict end-to-end typing, and clean responsive styling with bundled `Archivo` variable typography (`@fontsource-variable/archivo`) for offline reliability. |
| **Graph Canvas** | `@xyflow/react` v12 + `@dagrejs/dagre` | Interactive lineage visualization, custom interactive node cards, mini-map, viewport controls, and automatic left-to-right tree layout. |
| **State Management** | Zustand | Single shared store keeping Studio View, Node Canvas View, Undo/Redo history, and Side-by-Side Comparison synchronized without state duplication. |
| **Backend** | Python 3.11+, FastAPI, Pydantic v2 | Native `async`/`await` concurrency, automatic OpenAPI docs (`http://localhost:8000/docs`), and declarative schema validation across heterogeneous model APIs. |
| **GenAI SDK** | `fal-client` (`AsyncClient`) | Official async queue subscription client supporting per-request dynamic API keys (`AsyncClient(key=...)`) for runtime key switching. |
| **Storage** | Local JSON + Static Image Mirror | Persists session graphs, cost ledger entries, and mirrored generated/uploaded images into `backend/data/` so history survives restarts without requiring an external database. |

---

## Modellintegration (Model Integration & Parameter Abstraction)

Different `fal.ai` endpoints expect different sizing schemas (`image_size` presets vs. `{width, height}` objects vs. `aspect_ratio` strings), step constraints, and source-image inputs. Each model implements `BaseImageModelAdapter` (`backend/app/adapters/`), normalizing canonical frontend requests into provider-specific arguments:

| Model | Provider | `fal.ai` Endpoint | Supported Modes | Parameter Normalization Highlights | Tier & Est. Cost |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **NVIDIA Sana** | NVIDIA | `fal-ai/sana` | `generate` | Maps canonical ratios (`4:5` -> `{1024, 1280}`), steps, CFG, negative prompt | Budget (~0.001 EUR/MP) |
| **SDXL Lightning** | Stability / ByteDance | `fal-ai/fast-lightning-sdxl` | `generate` | Snaps `num_inference_steps` to valid distilled steps (`"1"`, `"2"`, `"4"`, `"8"`) | Budget (~0.0015 EUR/img) |
| **FLUX.1 Schnell** | Black Forest Labs | `fal-ai/flux/schnell` | `generate` | Maps canonical ratios to `image_size`, clamps steps (`1–12`) | Budget (~0.003 EUR/MP) |
| **FLUX.2 [turbo] Edit** | Black Forest Labs | `fal-ai/flux-2/turbo/edit` | `edit`, `variation` | Distilled instructional image editing (`image_urls` + native `4:5` `image_size`) | Budget (~0.015 EUR/img) |
| **FLUX.2 [pro] Edit** | Black Forest Labs | `fal-ai/flux-2-pro/edit` | `edit`, `variation` | High-fidelity instructional scene editing and restyling with native `4:5` support | Studio (~0.04 EUR/img) |
| **Recraft V3** | Recraft | `fal-ai/recraft/v3/text-to-image` | `generate` | Exposes `style` (`realistic_image`, `digital_illustration`, `vector_illustration`), maps `4:5` -> `portrait_4_3` | Studio (~0.04 EUR/img) |
| **Google Imagen 4** | Google | `fal-ai/imagen4/preview` | `generate` | Uses native `aspect_ratio` strings (`16:9`, `9:16`, `1:1`) with transparent `4:5` -> `3:4` fallback | Studio (~0.04 EUR/img) |
| **Nano Banana Pro** | Google | `fal-ai/nano-banana-pro` | `generate` | Flagship Gemini 3 Pro Image generation with native `4:5` support and accurate typography | Studio (~0.14 EUR/img) |
| **Nano Banana Pro Edit** | Google | `fal-ai/nano-banana-pro/edit` | `edit`, `variation` | Multimodal identity- and typography-preserving scene editing (`image_urls` + `aspect_ratio`) | Studio (~0.14 EUR/img) |

#### AI Utility Models (Background Removal & Upscaling)

In addition to the 9 generative/editing adapters above, `backend/app/adapters/` provides dedicated adapters for segmentation (`birefnet_rembg.py`) and AI upscaling (`upscale.py`):

| Model | Category | `fal.ai` Endpoint | Parameter Normalization & Output | Tier & Est. Cost |
| :--- | :--- | :--- | :--- | :--- |
| **BiRefNet (Fast)** | Background Removal | `fal-ai/birefnet` | `output_format="png"`, `refine_foreground=True`; extracts RGBA cutout + grayscale alpha mask | Budget (~0.001 EUR/img) |
| **BiRefNet v2 (Fine Edges)** | Background Removal | `fal-ai/birefnet/v2` | `output_format="png"`, `refine_foreground=True`; fine hair & fur edge segmentation | Budget (~0.002 EUR/img) |
| **Bria Commercial Cutout** | Background Removal | `fal-ai/bria/background/remove` | Commercial-grade subject isolation; extracts RGBA cutout + grayscale alpha mask | Studio (~0.018 EUR/img) |
| **Real-ESRGAN (Medium)** | Upscale | `fal-ai/esrgan` | Proportional scaling (`scale`, PNG output) capped at 4x with alpha preservation | Budget (~0.002 EUR/img) |
| **AuraSR v2 (Fast 4x)** | Upscale | `fal-ai/aura-sr` | Fast 4x super-resolution (`upscaling_factor=4`) with alpha preservation | Budget (~0.004 EUR/img) |
| **SeedVR2 (High)** | Upscale | `fal-ai/seedvr/upscale/image` | High-detail factor upscaling (`upscale_mode="factor"`) capped at 4x | Studio (~0.015 EUR/img) |
| **Clarity Upscaler (Creative)** | Upscale | `fal-ai/clarity-upscaler` | Creative detail-enhancing upscaler (`upscale_factor`, `enable_safety_checker=True`) | Studio (~0.030 EUR/img) |

**Budget Safety Guardrail:** `ModelRegistry` (`backend/app/adapters/registry.py`) strictly whitelists only the 9 image generation/editing endpoints above (paired with the 3 background-removal and 4 upscaling endpoints) and explicitly blocks video/3D endpoints.

---

## Agentic Coding / AI Usage

Developed using **Antigravity** (AI IDE & coding agent) paired with custom workspace skills (`.agents/skills/fal-cost-monitor`, `.agents/skills/git-commit-version`, `.agents/skills/prompt-documentation-skill`, `.agents/skills/react-flow-canvas`):
- **AI-Assisted Work:** Wireframe mockup generation, FastAPI adapter boilerplate, Pydantic schemas, React/Tailwind/`@xyflow/react` component scaffolding, client-side canvas tools, and mocked `pytest` unit tests.
- **Human Decisions & Interventions:** Selecting the Dual-Mode Studio + Node Canvas progressive-disclosure concept for non-technical marketers, restricting the architecture to image generation and zero-spend client post-processing tools to preserve the 30 EUR API budget, adding the ~0.001 EUR Budget Test model tier, refining visual design tokens (`#01605B` petrol, `#CBFCE9` mint, `#1D1D1B` rounded-square action buttons), and enforcing pre-commit secret/path/URL checks via `safe_commit.py`.
- **Verification:** Mocked backend unit tests (`pytest`) for model adapters, budget guardrails, and cost ledger persistence, combined with human review of UX flows and edge cases.

---

## Setup & Execution (Windows)

### Option 1: Quick Local Setup (Windows)

```powershell
git clone <repo-url>
cd GenAI_pipeline
.\setup.bat
```
`setup.bat` automatically creates `backend/.env`, installs Python 3.11 (via `uv` + `winget` if needed) and Node.js LTS (if needed), installs all dependencies, and builds `frontend/dist`.

> [!NOTE]
> On a fresh Windows machine or VM where `uv` or Node.js are not yet installed, `setup.bat` installs them via `winget` and may not pick up the updated `PATH` within the same shell session. If a step fails or stops after installing a prerequisite, reopen your terminal (if needed) and run `.\setup.bat` again—you may need to run it multiple times until it finishes with `Setup complete!`.

- **Start dev servers:** `start_dev.cmd` (opens `http://localhost:5173`, API docs at `http://localhost:8000/docs`)
- **Stop dev servers:** `stop_dev.cmd`

#### Swapping the `fal.ai` API Key
You can set `FAL_KEY=...` in `backend/.env` as the default key, or enter/swap your `fal.ai` API key anytime at runtime inside the web UI via the top-right **API Key Configured / Settings** button (sent per request via `X-Fal-Key`).

---

### Option 2: Windows Desktop App (`GenAIStudio.exe`)

Package the app into a standalone native desktop window (`pywebview` + FastAPI + bundled `frontend/dist`):
```powershell
.\build_desktop.bat
```
Output: `dist\GenAIStudio\GenAIStudio.exe` (stores user sessions and assets in `%LOCALAPPDATA%\GenAIStudio\data`).

---

### Run Automated Tests (Spends 0.00 EUR API Budget)
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

---

## How to Use the App

1. **Configure Your API Key:** Click the **API Key** pill or **Settings** icon in the top-right header to enter or update your `fal.ai` key at runtime (or set `FAL_KEY` in `backend/.env`).

> [!IMPORTANT]
> **Sessions: Example Session & New Sessions**
> - **Bundled Example Session:** On first launch, the app automatically seeds a pre-built **Example Session** with sample assets and a full creative graph so you can explore **Studio View**, **Node Canvas**, and all client-side post-processing tools right away (0.00 EUR spend).
> - **Create a New Session:** Click **`New Session`** in the top navigation bar at any time to start a fresh campaign, or use the session dropdown to switch between or delete sessions.

2. **Explore the Example Session or Create a New One:**
   - Use the **Session** dropdown in the navigation bar to explore the pre-seeded **Example Session** and see a complete multi-step creative workflow.
   - Click **`New Session`**, enter a campaign name, and press **Create** to start a fresh workspace.
3. **Generate & Iterate in Studio View:**
   - Enter a prompt in the **Prompt Composer**, choose a quality preset (Budget or Studio tier) and target format (`1:1`, `4:5`, `3:4`, `9:16`, `16:9`), and click **Generate**.
   - Select any generated image on the stage or in the **Session History** sidebar to apply downstream actions:
     - **AI Tools:** *Refine / Restyle* (instructional editing), *Remove Bg* (`BiRefNet` / `Bria` cutout + mask extraction), or *Upscale* (`2K` / `4K` / `Custom` up to 4x).
     - **Zero-Cost Local Tools (`0.00 EUR`):** *Color Correct*, *Blur*, *Add Text Styled*, *Transform*, and *Blend Images* (all rendered client-side in real time).
   - Click any existing effect step in **Session History** to re-open and adjust its parameters in-place.
4. **Switch to Node Canvas View:**
   - Click **Node Canvas** in the navigation bar to view and edit the exact same session as an interactive node graph.
   - Drag from any output handle to branch variations, wire reusable **Text (Prompt)** or **Load Image** nodes, or expand **Advanced Parameters** (`seed`, `guidance_scale`, `strength`, `steps`, `negative_prompt`) on any generation card.
5. **Compare & Monitor Budget:**
   - Toggle **Compare** on two or more completed nodes and click **Compare Side-by-Side** in the header to inspect differences.
   - Click the **Budget Monitor** in the top-right header to track cumulative `fal.ai` spend against the project budget, and use **Undo / Redo** in the navigation bar to revert or replay graph changes.
