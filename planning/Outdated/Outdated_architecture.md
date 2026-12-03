# System Architecture: GenAI Creative Studio

## 1. Architectural Vision & Guiding Principles

**GenAI Creative Studio** is a local-first web prototype designed for marketing and creative professionals to ideate, evaluate, and iteratively refine visual campaign assets across multiple generative AI image models via **fal.ai**.

The architecture is built around four core engineering goals derived from [task.md](task.md):
1. **Progressive Disclosure via a Shared Session Graph:** Non-technical marketers start in a clean, guided **Studio View** (form + stage + one-click iteration actions), while power users can switch seamlessly to an interactive **Node Canvas View** (`@xyflow/react`) backed by the **exact same Directed Acyclic Graph (DAG)** state.
2. **Clean Multi-Model Abstraction:** Different `fal.ai` model families (Black Forest Labs FLUX, Recraft V3, Google Imagen 4) expose heterogeneous parameter schemas. A Python **Adapter / Strategy Layer** normalizes unified creative intents into model-specific payloads.
3. **Zero-Friction Key Portability & Budget Safety:** Uses `.env` (`FAL_KEY`) out of the box, supports instant runtime API key swapping from the UI via per-request `fal_client.AsyncClient(key=...)`, and enforces a strict **image-only endpoint allowlist** so costly video endpoints can never be invoked.
4. **Copilot-Ready Extension Seam (Zero Token Burn Today):** Architectural hooks (`CopilotProvider` protocol, `/api/copilot` route stub, and UI slot) are cleanly isolated so an LLM-based *Creative Brief & Prompt Copilot* (via `fal-ai/any-llm` or Google ADK) can be plugged in later without touching core generation logic.

---

## 2. High-Level System Diagram

```mermaid
flowchart LR
    subgraph Frontend["Frontend (React + TypeScript + Vite)"]
        Header["Top Bar: View Switcher & API Key Modal"]
        Studio["Studio View (Guided Form + Stage + Filmstrip)"]
        Canvas["Node Canvas View (@xyflow/react Lineage DAG)"]
        Compare["Side-by-Side Comparison Modal"]
        Store["Zustand Session Graph Store (Nodes + Edges)"]
        CopilotUI["Copilot Extension Slot (Phase 2 Ready)"]

        Header --> Studio
        Header --> Canvas
        Studio <--> Store
        Canvas <--> Store
        Compare <-- Store
        CopilotUI -.-> Studio
    end

    subgraph Backend["Backend (Python + FastAPI)"]
        Router["REST API (/api/models, /api/generate, /api/sessions, /api/uploads)"]
        CopilotStub["/api/copilot/* (Interface Ready, Disabled by Default)"]
        KeyResolver["Key Resolver (X-Fal-Key Header -> .env FAL_KEY)"]
        Registry["Model Registry & Allowlist Guard (Images Only)"]
        Adapters["Model Adapters (Pydantic Normalization)"]
        Storage["Local Session & Asset Cache (JSON + Images)"]

        Router --> KeyResolver
        Router --> Registry
        Registry --> Adapters
        Router --> Storage
    end

    subgraph FalCloud["fal.ai Serverless Inference Cloud"]
        subgraph BudgetTier["Ultra-Low-Cost Test & Draft Tier (~0.001–0.003 EUR)"]
            Sana["fal-ai/sana (NVIDIA ~0.001 EUR/MP)"]
            LightningT2I["fal-ai/fast-lightning-sdxl (~0.0015 EUR)"]
            LightningI2I["fal-ai/fast-lightning-sdxl/image-to-image (~0.0015 EUR)"]
            FluxSchnell["fal-ai/flux/schnell (~0.003 EUR/MP)"]
        end
        subgraph StudioTier["Campaign Production Tier (~0.03–0.04 EUR)"]
            FluxKontext["fal-ai/flux-pro/kontext (Instructional Image Edit)"]
            FluxImg2Img["fal-ai/flux/dev/image-to-image (Strength Variation)"]
            Recraft["fal-ai/recraft/v3/text-to-image (Typography & Brand)"]
            Imagen4["fal-ai/imagen4/preview (Studio Realism)"]
        end
        AnyLLM["fal-ai/any-llm (Future Copilot Endpoint)"]
    end

    Store -- "HTTP JSON + Optional X-Fal-Key" --> Router
    Adapters -- "fal_client.AsyncClient(key)" --> BudgetTier
    Adapters --> StudioTier
    CopilotStub -. "Future Phase" .-> AnyLLM
```

---

## 3. Technology Stack & Rationale

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 19 + TypeScript + Vite** | Fast local dev startup, strict typing across unified generation parameters and graph nodes. |
| **Styling & Design System** | **Tailwind CSS + `Archivo` Font** | Rapid implementation of a clean modern editorial design system (`#01605B` deep petrol header/brand color, `#CBFCE9` soft mint accents, `#1D1D1B` rounded-square black buttons with white text, and `#FFFFFF` / `#F4F6F6` surfaces). |
| **Node Graph Engine** | **`@xyflow/react` (React Flow v12)** | Industry-standard interactive canvas for custom React card nodes, curved lineage edges, zoom/pan, mini-map, and multi-node selection. |
| **Frontend State** | **Zustand** | Lightweight single source of truth holding the session DAG (`nodes`, `edges`, `selectedNodeId`, `viewMode`) shared identically by Studio View and Node Canvas View. |
| **Backend Framework** | **Python 3.11+ & FastAPI** | Native `async`/`await` concurrency (crucial when fanning out a prompt to 2–3 models in parallel), automatic OpenAPI `/docs`, and Pydantic v2 validation. |
| **Provider SDK** | **`fal-client` (`AsyncClient`)** | Official async SDK supporting queue subscriptions (`subscribe_async`), file uploads (`upload_file_async`), and dynamic per-request API keys. |
| **Persistence** | **Local JSON + Static Image Mirror** | Saves session graphs (`backend/data/sessions/*.json`) and mirrors generated/uploaded images locally (`backend/data/assets/`) so history survives browser refreshes without needing a database server. |

---

## 4. Multi-Model Abstraction Layer & Cost Tiers (Requirement #2)

Even on a single platform like `fal.ai`, models differ significantly in how they accept dimensions, styles, reference images, and tuning parameters. To protect the **30 EUR budget** during iterative testing while still showcasing flagship campaign models, we organize adapters into two explicit **Cost Tiers** (surfaced as cost badges in the UI):

| Tier | Model Purpose & Provider | `fal.ai` Endpoint ID | Native Sizing Parameter | Iterative Input | Model-Specific Parameters | Approx. Cost |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Budget / Test** | **Ultra-Cheap Drafts (NVIDIA Sana)** | `fal-ai/sana` | `image_size` (preset or `{width, height}`) | Text-only | `num_inference_steps` (default `18`), `guidance_scale`, `negative_prompt`, `seed` | **~0.001 EUR / MP** |
| **Budget / Test** | **Sub-Second Drafts (SDXL-Lightning)** | `fal-ai/fast-lightning-sdxl` | `image_size` (`"square_hd"`, `"landscape_16_9"`, etc.) | Text-only | `num_inference_steps` (`4` steps), `seed` | **~0.0015 EUR / img** |
| **Budget / Test** | **Ultra-Cheap Img2Img Iteration (SDXL-Lightning)** | `fal-ai/fast-lightning-sdxl/image-to-image` | Inherits from source image | `image_url` + `prompt` | `strength` (`0.1`–`0.95`), `num_inference_steps` (`4`), `seed` | **~0.0015 EUR / img** |
| **Budget / Fast** | **Fast Photorealistic Ideation (BFL FLUX)** | `fal-ai/flux/schnell` | `image_size` (`"square_hd"`, `"landscape_16_9"`, `"portrait_16_9"`) | Text-only | `num_inference_steps` (`1`–`4`), `seed` | **~0.003 EUR / MP** |
| **Studio Pro** | **Instructional Scene Editing (BFL FLUX)** | `fal-ai/flux-pro/kontext` | Preserves input / `aspect_ratio` | `image_url` + edit instruction `prompt` | `guidance_scale`, `seed` | ~0.04 EUR / img |
| **Studio Pro** | **High-Fidelity Variation (BFL FLUX)** | `fal-ai/flux/dev/image-to-image` | Inherits from source image | `image_url` + descriptive `prompt` | `strength` (`0.1`–`0.95`), `num_inference_steps`, `guidance_scale` | ~0.03 EUR / MP |
| **Studio Pro** | **Brand Design & Typography (Recraft)** | `fal-ai/recraft/v3/text-to-image` | `image_size` (`"square_hd"`, `"landscape_16_9"`, `"portrait_4_3"`) | Text-only | `style` (`"realistic_image"`, `"digital_illustration"`, `"vector_illustration"`) | ~0.04 EUR / img |
| **Studio Pro** | **Flagship Studio Photography (Google)** | `fal-ai/imagen4/preview` | `aspect_ratio` (`"1:1"`, `"16:9"`, `"9:16"`, `"3:4"`, `"4:3"`) | Text-only | `resolution` (`"1K"`), `seed` | ~0.04 EUR / img |

> **Why the Budget / Test Tier Matters:** Including `fal-ai/sana` (~0.001 EUR), `fal-ai/fast-lightning-sdxl` (~0.0015 EUR), and `fal-ai/fast-lightning-sdxl/image-to-image` (~0.0015 EUR) allows end-to-end live testing of **both** text-to-image multi-model fan-out **and** iterative image-to-image branching at **20x–40x lower cost** than flagship models (~650–1,000 test generations per 1 EUR).

### Unified Domain Schema & Adapter Contract

The frontend never hardcodes `fal.ai` schemas. Instead:
1. **`GET /api/models`** returns a list of `ModelDescriptor` objects declaring each model's human-readable marketing profile, `cost_tier` (`"budget"` | `"studio"`), `estimated_cost_eur`, supported `operation_modes` (`text_to_image`, `image_edit`, `image_variation`), supported `aspect_ratios`, and optional `advanced_parameters` (for Node View).
2. **`POST /api/generate`** accepts a single normalized `UnifiedGenerationRequest`:
   - `model_id`: Registered internal slug (validated against the **Image-Only Allowlist**).
   - `operation`: `"generate"` | `"edit"` | `"variation"`.
   - `prompt`: User prompt or edit instruction.
   - `aspect_ratio`: Canonical ratio (`"1:1"`, `"4:5"`, `"16:9"`, `"9:16"`, `"4:3"`).
   - `parent_node_id` / `source_image_url`: Optional parent artifact for iterative workflows.
   - `parameters`: Normalized optional overrides (`seed`, `guidance_scale`, `strength`, `style_preset`, `negative_prompt`).
3. **`BaseImageModelAdapter` subclasses** (`SanaAdapter`, `FastLightningSdxlAdapter`, `FastLightningSdxlImg2ImgAdapter`, `FluxSchnellAdapter`, `FluxKontextAdapter`, `FluxDevImg2ImgAdapter`, `RecraftV3Adapter`, `Imagen4Adapter`) translate canonical values (e.g., mapping `"16:9"` to `"landscape_16_9"` for Sana/SDXL/FLUX/Recraft vs. `"16:9"` for Imagen 4) and parse heterogeneous `fal.ai` responses into a uniform `GenerationNode` object.

---

## 5. Iterative Workflow & Shared Session DAG (Requirements #3 & #4)

Every generation in a session is stored as a **Node** in a **Directed Acyclic Graph (DAG)**:

```mermaid
flowchart LR
    N1["Node #1 (Root)\nModel: FLUX.1 Schnell\nMode: Text-to-Image\n'Fresh strawberries in yogurt'"]
    N2["Node #2 (Child of #1)\nModel: FLUX Kontext\nMode: Instructional Edit\n'Change background to dark slate marble'"]
    N3["Node #3 (Child of #1)\nModel: Recraft V3\nMode: Cross-Model Restyle\n'Promotional poster with headline FRISCHE'"]
    N4["Node #4 (Child of #2)\nModel: FLUX Dev Img2Img\nMode: Variation (Strength 0.65)\n'Add warm golden morning rim light'"]

    N1 -- "edit (image_url)" --> N2
    N1 -- "restyle (prompt)" --> N3
    N2 -- "variation (image_url)" --> N4
```

### How Both Views Operate on the Same Graph:
- **In Studio View:**
  - Selecting any item in the **History Filmstrip** sets `selectedNodeId` and displays it on the main stage with a clickable **"Derived from Node #1"** breadcrumb.
  - Clicking **"Edit This Image"**, **"Create Variation"**, or **"Try in Another Model"** sets `activeParentNodeId = selectedNodeId` and creates a new child node connected by an edge.
- **In Node Canvas View:**
  - Renders the exact same `nodes` and `edges` on an infinite pan/zoom canvas using `@xyflow/react` + automatic `dagre` layout (with manual drag positioning preserved).
  - Power users can expand **Advanced Parameters** (`seed`, `strength`, `guidance_scale`, `style_preset`) directly on a node card, branch off any ancestor node, or connect one prompt/reference node to **multiple model nodes** to compare outputs side-by-side.

---

## 6. Swappable API Key & Security Architecture

1. **Key Resolution Priority:**
   - **Priority 1 (Runtime UI Override):** User enters a key in the frontend *API Key Settings* dialog. Stored only in browser `sessionStorage` (cleared when tab closes, or toggleable to `localStorage`) and sent via `X-Fal-Key` HTTP header over `localhost`.
   - **Priority 2 (Server `.env` Fallback):** Backend reads `FAL_KEY` from `.env` via `pydantic-settings`.
   - **Verification Endpoint (`POST /api/settings/verify-key`):** Lightweight check confirming whether an active key is configured and valid without spending generation credits, plus masked status indicator (`Key source: .env` vs `Key source: Custom UI Key`).
2. **Budget & Safety Guardrails:**
   - **Strict Endpoint Allowlist:** `ModelRegistry` rejects any model ID not explicitly registered as an image model—video/3D endpoints cannot be called even via crafted API payloads.
   - **Batch Cap:** `num_images` capped to `1–2` per call to prevent accidental budget drain.
   - **Upload Validation:** Local reference image uploads (`POST /api/uploads`) enforce MIME allowlist (`image/png`, `image/jpeg`, `image/webp`) and max file size (`10 MB`).

---

## 7. Future-Ready Extension Seam: Creative Brief / Prompt Copilot

Per project scope, the **Creative Brief / Prompt Copilot** is **not active in v1** to preserve the 30 EUR `fal.ai` budget and focus on core iterative image workflows. However, the architecture reserves clean, zero-cost extension boundaries:

1. **Backend Protocol (`backend/app/services/copilot/base.py`):**
   ```python
   class CopilotServiceProtocol(Protocol):
       async def enhance_prompt(self, brief: str, target_model_id: str) -> list[PromptSuggestion]: ...
       async def suggest_iterations(self, node: GenerationNode) -> list[IterationSuggestion]: ...
   ```
   - `DisabledCopilotService` is bound by default (`COPILOT_ENABLED=false` in `.env`), returning `501 Not Implemented` / capability flag `copilot_enabled: false` on `GET /api/config`.
   - Later, `FalAnyLLMCopilotService` (calling `fal-ai/any-llm` with the exact same `FAL_KEY`) or a Google ADK agent can be injected via FastAPI `Depends(get_copilot_service)` without modifying any generation route or adapter.
2. **Frontend Extension Slot (`frontend/src/components/copilot/CopilotSlot.tsx`):**
   - Renders a subtle, non-intrusive badge/slot in the Prompt Composer when `copilot_enabled === false`, ready to mount an interactive Brief-to-Prompt assistant drawer as soon as the backend flag is enabled.

---

## 8. Visual Design Tokens

Defined around a clean, high-contrast modern editorial palette:

| Token | Value | Usage |
| :--- | :--- | :--- |
| **Font Family** | `'Archivo', system-ui, sans-serif` | Bold uppercase brand header (`800`), bold navigation & headings (`700`, `-0.02em` tracking), and clean body copy (`400`–`500`). |
| **Primary Brand Petrol** | `#01605B` (Hover: `#014C48`) | Full-width top brand header bar, active view underline/indicator, selected card/node borders, active lineage edges, and sliders. |
| **Editorial Mint Accent** | `#CBFCE9` (Soft Tint: `#E8FDF5`) | Highlight callout banners, model capability badges, and subtle active selection surface tints. |
| **Primary CTA Button** | `#1D1D1B` bg + `#FFFFFF` bold text (`8px` radius) | Rounded-square black CTA buttons with leading arrow (`→ Generate Image`, `→ Run Node`). |
| **Canvas & Surfaces** | `#FFFFFF` (Sub-nav, Sidebars, Node Cards), `#F4F6F6` (Stage / Dot Grid) | Daylight-neutral center canvas so generated campaign photography has zero color cast, framed by crisp white panels. |
| **Typography Ink** | `#191919` (Primary), `#525858` (Secondary), `#848C8B` (Muted) | High-contrast accessible text across light and mint surfaces. |
| **Borders & Radii** | `#DCE2E1` border, `8px` rounded-square buttons/inputs, `12px` cards | Crisp geometric structure for a modern creative studio UI. |
