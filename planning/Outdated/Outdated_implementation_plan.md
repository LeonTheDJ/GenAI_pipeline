# Implementation Plan: GenAI Creative Studio

## 1. Objective & Scope

Build a local-first web application (**GenAI Creative Studio**) within the 7-day prototype scope defined in [task.md](task.md) that enables marketing and creative users to generate, compare, and iteratively refine images across multiple `fal.ai` models:

- **Frontend:** React + TypeScript + Vite + Tailwind CSS + `@xyflow/react` + Zustand, styled with a modern editorial palette (`Archivo` typography, `#01605B` deep petrol header & active accents, `#CBFCE9` soft mint highlights, `#1D1D1B` rounded-square black CTA buttons with bold white text and `→` arrows, and `#FFFFFF` / `#F4F6F6` surfaces).
- **Dual-Mode UX:** Seamless switching between a marketer-friendly **Guided Studio View** and an interactive **Node Canvas View** operating on the **same underlying Session DAG**.
- **Backend:** Python + FastAPI + `fal-client` (`AsyncClient`) + Pydantic v2 Adapter Layer normalizing **8 endpoints across 5 distinct model providers** (NVIDIA Sana, SDXL-Lightning, Black Forest Labs FLUX, Recraft V3, Google Imagen 4), split into an **Ultra-Low-Cost Test Tier (~0.001–0.003 EUR/img)** and a **Campaign Studio Tier (~0.03–0.04 EUR/img)**.
- **Swappable API Key & Budget Protection:** `.env` default key + UI runtime key switcher (`X-Fal-Key`) + strict image-only endpoint allowlist.
- **Future-Ready Copilot Seam:** Clean protocol, config flag, and UI placeholder for a future *Creative Brief / Prompt Copilot* without spending LLM tokens in v1.

Related documents:
- Architecture Specification: [architecture.md](architecture.md)
- Wireframes & UX Specification: [wireframes.md](wireframes.md)

---

## 2. Phased Execution Roadmap

### Phase 1 — Documentation & Architectural Baseline
1. Document our agreed interaction concept, Studio-vs-Node trade-offs, and progressive disclosure rationale in `documentation/interactions.md` (in English per `skills/prompt-documentation-skill/SKILL.md`).
2. Initialize `documentation/genAiUsage.md` covering tools used, human architectural choices vs. AI generation, verification approach, and critical system components.

### Phase 2 — FastAPI Backend & Multi-Model Adapter Layer (`backend/`)
1. **Project Scaffolding & Configuration (`backend/app/core/`):**
   - `config.py`: `pydantic-settings` reading `FAL_KEY`, `COPILOT_ENABLED=false`, CORS origins, and local storage directories (`backend/data/sessions`, `backend/data/assets`).
   - `security.py`: `resolve_fal_key(x_fal_key_header)` dependency resolving UI override key vs. `.env` fallback, plus `verify_key` check.
2. **Unified Domain Schemas (`backend/app/schemas/`):**
   - `models.py`: `ModelDescriptor`, `OperationMode` (`generate`, `edit`, `variation`), `ParameterSpec`.
   - `generation.py`: `UnifiedGenerationRequest`, `GenerationNode`, `LineageEdge`, `SessionGraph`.
3. **Provider & Model Adapter Registry (`backend/app/adapters/`):**
   - `base.py`: Abstract `BaseImageModelAdapter` enforcing input validation, canonical aspect-ratio mapping, `fal_client.AsyncClient(key=...)` invocation, cost metadata (`cost_tier`, `estimated_cost_eur`), and normalized response parsing.
   - **Ultra-Low-Cost Test & Draft Adapters (~0.001–0.003 EUR / image):**
     - `sana.py`: `fal-ai/sana` (NVIDIA Sana — ~0.001 EUR/MP ultra-cheap text-to-image testing).
     - `fast_lightning_sdxl.py`: `fal-ai/fast-lightning-sdxl` (~0.0015 EUR/img 4-step sub-second text-to-image).
     - `fast_lightning_img2img.py`: `fal-ai/fast-lightning-sdxl/image-to-image` (~0.0015 EUR/img ultra-cheap iterative image-to-image variation for testing branching & uploads).
     - `flux_schnell.py`: `fal-ai/flux/schnell` (~0.003 EUR/MP fast photorealistic ideation).
   - **Campaign Studio Adapters (~0.03–0.04 EUR / image):**
     - `flux_kontext.py`: `fal-ai/flux-pro/kontext` (Instructional image-to-image scene editing).
     - `flux_img2img.py`: `fal-ai/flux/dev/image-to-image` (High-fidelity strength-controlled variations).
     - `recraft_v3.py`: `fal-ai/recraft/v3/text-to-image` (Typography, brand illustration & design styles).
     - `imagen4.py`: `fal-ai/imagen4/preview` (Google studio photorealism).
   - `registry.py`: Strict **Image-Only Allowlist** preventing any non-whitelisted or video endpoint execution.
4. **Local Session Persistence & Asset Mirror (`backend/app/services/storage.py`):**
   - Persist `SessionGraph` JSON files locally and mirror generated/uploaded images into `backend/data/assets/` (served statically via `/assets/*`) so session history and local reference uploads remain available across restarts.
5. **Future Copilot Seam (`backend/app/services/copilot/`):**
   - `base.py` & `disabled.py`: `CopilotServiceProtocol` + default no-op implementation (`copilot_enabled: false`) ready for future `fal-ai/any-llm` or ADK integration.
6. **REST Endpoints (`backend/app/api/`):**
   - `GET /api/health` & `GET /api/config` (key status + `copilot_enabled` flag)
   - `POST /api/settings/verify-key`
   - `GET /api/models`
   - `POST /api/generate`
   - `POST /api/uploads` (upload local reference photo & prepare data URI / `fal.ai` upload URL)
   - `GET /api/sessions`, `GET /api/sessions/{id}`, `POST /api/sessions`, `PATCH /api/sessions/{id}`

### Phase 3 — Frontend Foundation & Editorial Design System (`frontend/`)
1. **Vite + React + TypeScript + Tailwind Setup:**
   - Load Google Font **`Archivo`** (`400`, `500`, `600`, `700`, `800`) in `index.html`.
   - Configure Tailwind theme tokens (`--brand-petrol: #01605B`, `--brand-mint: #CBFCE9`, `--btn-dark: #1D1D1B`, `--surface-canvas: #F4F6F6`, `--ink-primary: #191919`).
2. **Typed API Client & Shared Zustand Graph Store (`frontend/src/store/useSessionStore.ts`):**
   - Manage `nodes`, `edges`, `selectedNodeId`, `compareNodeIds`, `viewMode` (`'studio' | 'canvas'`), `activeParentNodeId`, `customApiKey`, and async generation states.
   - Ensure every action in Studio View automatically appends a properly linked node + edge in the graph, and every node run in Canvas View immediately reflects in Studio View's stage & history filmstrip.

### Phase 4 — Dual-Mode Interface & Iterative Workflows
1. **Top Navigation Bar (`HeaderBar.tsx`):**
   - Brand header, centered `[ Studio View | Node Canvas ]` pill switcher, API Key status pill, and `ApiKeyModal.tsx`.
2. **Mode 1 — Guided Studio View (`StudioView.tsx`):**
   - `PromptComposer.tsx`: Prompt/instruction input, parent context chip (*"Editing #1 Base Draft"*), and disabled `CopilotSlot.tsx` badge (*"AI Brief Copilot — Coming Soon"*).
   - `ModelSelector.tsx` & `FormatSelector.tsx`: Dynamic model cards and aspect ratio pills driven by `GET /api/models`.
   - `HeroStage.tsx` & `IterationToolbar.tsx`: High-res output preview, metadata pills, download button, and 1-click iterative actions (*Refine Scene with Kontext*, *Create Strength Variation*, *Restyle in Another Model*, *Compare Side-by-Side*, *Upload Reference*).
   - `HistoryFilmstrip.tsx`: Right-hand chronological/lineage card list showing image thumbnail, prompt snippet, model badge, and parent link.
3. **Mode 2 — Interactive Node Canvas View (`NodeCanvasView.tsx`):**
   - `@xyflow/react` workspace with dot-grid background, mini-map, zoom/fit controls, and `dagre` auto-layout button.
   - Custom `GenerationCardNode.tsx`: Displays thumbnail, model badge, prompt/instruction editor, collapsible **Advanced Parameters** drawer (`seed`, `guidance_scale`, `strength` slider, `style_preset`, `negative_prompt`), *Run Node* CTA, and quick `+ Branch` handles for 1-to-many model comparisons.
4. **Side-by-Side Comparison Overlay (`CompareModal.tsx`):**
   - 2-up / 3-up synchronized view comparing selected iterations across models, prompts, and parameters.

### Phase 5 — Verification, Polish & Documentation
1. **Automated Backend Unit Tests (`backend/tests/`):**
   - Test adapter parameter normalization (aspect ratio & schema mapping for FLUX, Kontext, Recraft, Imagen 4), allowlist enforcement, key-override resolution, and session graph CRUD using mocked `fal_client` responses (spending **0.00 EUR** of API budget).
2. **Frontend Build & Smoke Check + Live End-to-End Test:**
   - Verify TypeScript compilation (`npm run build`), UI responsiveness, Studio <-> Node Canvas synchronization, and run a minimal 2–3 image live test once `.env` key is provided (~0.05 EUR total).
3. **Final Documentation (`README.md`, `documentation/interactions.md`, `documentation/genAiUsage.md`):**
   - Complete setup instructions, architecture overview, technology rationale, model table, and AI usage reflection per [task.md](task.md).
