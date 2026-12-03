# Nodes Specification & Dual-Mode UI Integration

This document defines the functional node architecture, data contracts, execution engines, and reciprocal synchronization between the Guided Studio UI (non-node view) and the Node Canvas.

---

## 1. Node Types & Data Contracts

### 1.1 Load Image Node
- **Inputs:** None
- **Outputs:**
  - `image` (`Image (RGBA)`): Decoded raster image buffer or data URL.
- **Mask Compatibility:** Any image output can be plugged into a `mask` input port on downstream nodes. Downstream nodes extract the **Red channel (`R`)** or luminosity as the grayscale mask, allowing users to import precision masks created in third-party tools (Photoshop, Figma, etc.).
- **Studio (Non-Node) UI Implementation:**
  - "Upload Reference Image" button triggers native file selection.
  - Dropdown selector to choose from uploaded assets, with a delete/remove button.
  - **Bidirectional Sync:** Uploading an image in Studio view instantiates a `Load Image` node connected to the active branch. Loading an image on the Canvas populates the Studio asset dropdown.

---

### 1.2 Text (Prompt) Node
- **Inputs:** None
- **Outputs:**
  - `text` (`string`): Text content.
- **Functionality:**
  - Reusable, modular text snippet. Pluggable into either the `prompt` or `negative_prompt` input handle of any Generation Card Node.
- **Studio (Non-Node) UI Implementation:**
  - "Latest Prompts" dropdown beneath the primary prompt text field.
  - **Bidirectional Sync:** Changing prompt text in Studio updates the wired `Text Node`. Selecting or reconnecting a different `Text Node` on canvas immediately updates the Studio prompt field.

---

### 1.3 Transform Node (Move & Scale)
- **Inputs:**
  - `image` (`Image (RGBA)`): Source image.
- **Parameters:**
  - `position_x` (`number`): Horizontal offset (px or percentage).
  - `position_y` (`number`): Vertical offset (px or percentage).
  - `scale` (`number`, default: 1.0): Uniform scale factor.
  - `rotation` (`number`, default: 0.0): Degrees of rotation.
  - `flip_h` / `flip_v` (`boolean`): Mirroring flags.
  - `fit_mode` (`enum`: `contain`, `cover`, `custom`): Canvas fit behavior.
- **Outputs:**
  - `image` (`Image (RGBA)`): Transformed canvas buffer.
- **Functionality:**
  - Transforms, positions, and aligns images prior to blending or generation reference.
  - Computes instantly client-side via HTML5 Canvas 2D / WebGL matrix transform.
- **Studio (Non-Node) UI Implementation:**
  - Interactive transform gizmo / sliders (Position, Scale, Fit) in the side drawer when using the Blend tool.
  - **Bidirectional Sync:** Adjusting transform sliders in Studio spawns or updates a `Transform Node` placed between the source image and the `Blend Images` node on the Canvas.

---

### 1.4 Color Correct Node
- **Inputs (1 Wire per Handle):**
  - `image` (`Image (RGBA)`): Source image (singular dot).
  - `mask` (`Mask (Grayscale)`, optional): Restricts adjustment to unmasked regions (singular dot).
- **Parameters:**
  - `hue` (`number [-180, 180]`, default: 0): Hue rotation.
  - `saturation` (`number [0.0, 2.0]`, default: 1.0): Color intensity.
  - `brightness` / `value` (`number [0.0, 2.0]`, default: 1.0): Luminosity multiplier.
  - `contrast` (`number [0.0, 2.0]`, default: 1.0): Contrast expansion.
- **Outputs:**
  - `image` (`Image (RGBA)`): Color-graded image.
- **Execution Engine:**
  - **Client-Side (HTML5 Canvas 2D):** Real-time 60fps slider updates, 0ms backend latency, 0.00€ API cost. Baked to server storage only when committed to history or downloaded.
- **Studio (Non-Node) UI Implementation:**
  - "Color Correct" panel in the Left Sidebar with real-time sliders and optional mask selector.
  - **Bidirectional Sync:** Committing in Studio creates and wires a `Color Correct Node` downstream of the active generation.

---

### 1.5 Blur Node
- **Inputs (1 Wire per Handle):**
  - `image` (`Image (RGBA)`): Source image (singular dot).
  - `mask` (`Mask (Grayscale)`, optional): Restricts blur intensity to masked/unmasked regions (singular dot).
- **Parameters:**
  - `radius` (`number [0, 50]`, default: 8): Gaussian blur radius in pixels.
  - `invert_mask` (`boolean`, default: false): Invert mask application (e.g., blur background while keeping subject sharp).
- **Outputs:**
  - `image` (`Image (RGBA)`): Blurred image.
- **Execution Engine:**
  - **Client-Side (HTML5 Canvas 2D):** Real-time 60fps `ctx.filter = blur(...)` compositing with optional Red-channel mask blending (`0.00€` API cost).
- **Studio (Non-Node) UI Implementation:**
  - "Blur" panel in the Left Sidebar with blur radius slider, mask selector, and invert-mask toggle.
  - **Bidirectional Sync:** Committing in Studio creates and wires a `Blur Node` downstream of the active node (and wires the selected mask if any).

---

### 1.6 Add Text Styled Node
- **Inputs (1 Wire per Handle):**
  - `image` (`Image (RGBA)`): Base image (used to match exact output aspect ratio and pixel dimensions; singular dot).
  - `text` (`string`, optional): Optional upstream `Text (Prompt)` connection (singular dot).
- **Parameters:**
  - `text` (`string`): Display text content.
  - `color` (`string`, default: `#FFFFFF`): Hex text fill color.
  - `font_family` (`enum`): `Archivo`, `Sans-Serif`, `Serif`, `Monospace`, `Display (Impact)`.
  - `font_weight` (`enum`: `400`, `500`, `600`, `700`, `800`): Numeric font weight.
  - `bold` (`boolean`, default: false): Bold toggle.
  - `italic` (`boolean`, default: false): Italic toggle.
  - `scale` (`float [0.2, 4.0]`, default: 1.0): Text scale / size multiplier relative to image width.
  - `position_x` (`number [-50, 50]`, default: 0): Horizontal offset percentage.
  - `position_y` (`number [-50, 50]`, default: 0): Vertical offset percentage.
  - `align` (`enum`: `left`, `center`, `right`, default: `center`): Text alignment within its container.
- **Outputs:**
  - `image` (`Image (RGBA)`): Composite image matching the input image's aspect ratio with the styled text rendered on top.
- **Execution Engine:**
  - **Client-Side (HTML5 Canvas 2D):** Real-time 60fps typography rendering over the base image (`0.00€` API cost).
- **Studio (Non-Node) UI Implementation:**
  - "Add Text" panel in the Left Sidebar with live stage preview, font/color/weight/bold/italic controls, alignment (`left` / `center` / `right`), position & scale sliders, and "Apply & Commit Text Node".

---

### 1.7 Remove Background Node
- **Inputs:**
  - `image` (`Image (RGBA)`): Input image containing a salient subject (singular dot).
- **Parameters:**
  - `model_id` (`enum`, default: `fal-ai/birefnet`):
    - `fal-ai/birefnet` (~0.001€ — Fast & sharp default)
    - `fal-ai/birefnet/v2` (~0.002€ — Fine hair & fur edges)
    - `fal-ai/bria/background/remove` (~0.018€ — Commercial studio cutout)
- **Outputs:**
  - `cutout_image` (`Image (RGBA)`): Foreground subject with transparent alpha channel.
  - `mask` (`Mask (Grayscale)`): Binary/gradient alpha matte of the segmented subject.
- **Execution Engine:**
  - **Budget-Tier `fal.ai` Segmentation + Local Alpha Mask Extraction:** Runs on-demand via **"Apply & Commit Remove Bg"** (Studio) or **"Run"** (Canvas) and logs exact spend in the budget ledger.
- **Studio (Non-Node) UI Implementation:**
  - "Remove Bg" panel in the Left Sidebar with pre-selected `BiRefNet` model, expandable **Advanced Options** for choosing an alternative AI model, and an explicit **"Apply & Commit Remove Bg"** button.

---

### 1.8 Upscale Image Node (`upscale`)
- **Inputs (1 Wire per Handle):**
  - `input` (`Image (RGBA)`): Source image to upscale (singular dot).
- **Parameters:**
  - `preset` (`enum`: `2k`, `4k`, `custom`, default: `2k`): Proportional target resolution preset (`2k` = 2048px long edge, `4k` = 4096px long edge, or `custom` width/height, capped at 4x input dimensions).
  - `model_id` (`enum`, default: `fal-ai/esrgan`):
    - `fal-ai/esrgan` (~0.002€ — Real-ESRGAN Medium, Budget)
    - `fal-ai/aura-sr` (~0.004€ — AuraSR v2 Fast 4x, Budget)
    - `fal-ai/seedvr/upscale/image` (~0.015€ — SeedVR2 High, Studio)
    - `fal-ai/clarity-upscaler` (~0.030€ — Clarity Upscaler Creative, Studio)
- **Outputs:**
  - `image` (`Image (RGBA)`): Upscaled image preserving aspect ratio and RGBA alpha channel.
- **Execution Engine:**
  - **AI Cloud Upscaling (`fal.ai`):** Runs on-demand via **"Apply & Commit Upscale"** (Studio) or **"Run Upscale"** (Canvas), enforces a strict 4x max scale cap, and logs exact spend in the budget ledger.
- **Studio (Non-Node) UI Implementation:**
  - "Upscale" panel in the Left Sidebar with `2K` / `4K` / `Custom` resolution controls, quality/model selector, and explicit commit button.

---

### 1.9 Blend Images Node (`blend_images`)
- **Inputs (1 Wire per Handle):**
  - `image_1` (`Image (RGBA)`): Bottom background layer (singular dot).
  - `image_2` (`Image (RGBA)`): Top overlay layer — preserves `image_2`'s native RGBA alpha channel so cutouts blend cleanly without background (singular dot).
  - `mask` (`Mask (Grayscale / Alpha)`, optional): Multiplies with `image_2`'s alpha channel (singular dot).
- **Per-Handle Connection Rule & Shortcuts:**
  - **Every input dot (handle) across all nodes accepts strictly 1 wire.** Dropping a new wire onto an already-occupied input dot automatically disconnects and replaces the existing wire on that specific dot.
  - Nodes may expose multiple distinct input dots (e.g., `image` + `mask` on `Blur` and `Color Correct`; `image` + `text` on `Add Text Styled`; `image_1` + `image_2` + `mask` on `Blend Images`).
  - Selecting any wire or node on the canvas and pressing `Delete` or `Backspace` deletes it immediately (alongside the trash-bin icon on nodes).
- **Parameters:**
  - `blend_mode` (`enum`: `normal`, `multiply`, `screen`, `overlay`): Compositing blend formula.
  - `opacity` (`float [0, 100]`, default: `100`): Overlay transparency.
  - `scale` (`float [0.1, 3.0]`, default: `1.0`), `x` / `y` (`number [-100, 100]%`), `rotation` (`number [-180, 180]`), `flip_h` / `flip_v` (`boolean`): Built-in overlay transform settings directly inside the Blend node (standalone `Transform` node remains available separately).
  - `invert_mask` (`boolean`, default: `false`): Invert mask multiplication on `image_2`.
- **Outputs:**
  - `image` (`Image (RGBA)`): Composited multi-layer image.
- **Execution Engine:**
  - **Client-Side Canvas Compositing:** Uses standard HTML5 Canvas `globalCompositeOperation` and pixel manipulation for instant real-time feedback.
- **Studio (Non-Node) UI Implementation:**
  - "Blend Images" panel in the Left Sidebar allowing selection of a second asset, blend mode dropdown, opacity slider, and transform controls.

---

### 1.10 Base Generation Node (`generate`)
- **Inputs:**
  - `image` (`Image (RGBA)`, optional): Optional reference image wired from `Load Image`, upstream generation, or tool node.
  - `text` (`string`, optional): Optional upstream prompt wired from `Text (Prompt)` Node (overrides/augments internal prompt).
- **Parameters:**
  - `model_id`: Text-to-image model (`NVIDIA Sana`, `SDXL Lightning`, `FLUX.1 Schnell`, `Recraft V3`, `Google Imagen 4`, `Nano Banana Pro`) selected via Quality Presets or Advanced Parameters.
  - `aspect_ratio`: Target format (`1:1`, `4:5`, `3:4`, `9:16`, `16:9`).
  - `advanced_parameters`: Model-specific parameters (`seed`, `steps`, `guidance_scale`, `style_preset`, `negative_prompt`, etc.).
- **Outputs:**
  - `image` (`Image (RGBA)`): Generated AI image.
- **Execution Engine:**
  - On-demand execution via **"Generate"** button, routing through the FastAPI multi-model adapter registry to `fal.ai` endpoints.

---

### 1.11 Instructional Edit / Refine Image Node (`edit`)
- **Inputs:**
  - `image` (`Image (RGBA)`): Source image to modify or restyle.
  - `text` (`string`, optional): Optional upstream edit instruction wired from `Text (Prompt)` Node.
- **Parameters:**
  - `model_id`: Image-to-image / instructional edit model (`FLUX.2 [turbo] Edit`, `FLUX.2 [pro] Edit`, `Nano Banana Pro Edit`). Also normalizes legacy `variation` operations.
  - `aspect_ratio`: Target output format (`1:1`, `4:5`, `3:4`, `9:16`, `16:9`).
  - `advanced_parameters`: Model-specific parameters (`seed`, `strength`, `guidance_scale`, `num_inference_steps`, etc.).
- **Outputs:**
  - `image` (`Image (RGBA)`): Edited / refined AI image.
- **Execution Engine:**
  - On-demand execution via **"Generate"** / **"Refine"** button, routing through the FastAPI adapter registry to `fal.ai` image-editing endpoints.
- **Studio (Non-Node) UI Implementation:**
  - **"Refine / Restyle"** action in Studio View opens the guided instructional edit composer with quality presets (`FLUX.2 [turbo] Edit` vs `FLUX.2 [pro] Edit` / `Nano Banana Pro Edit`) and branches a new `edit` node downstream.

---

## 2. Dual-Mode Synchronization Architecture

```
                  ┌──────────────────────────────────────────────┐
                  │                 Zustand Store                │
                  │   - Session DAG Nodes & Edges                │
                  │   - Active / Selected Node ID                │
                  │   - Asset Cache & Prompt History             │
                  └──────────────┬───────────────────────────────┘
                                 │
                 ┌───────────────┴───────────────┐
                 ▼                               ▼
  ┌──────────────────────────────┐ ┌──────────────────────────────┐
  │         Studio View          │ │       Node Canvas View       │
  │ (Focused Branch Inspector)   │ │   (Full Topological DAG)     │
  │ - Inspects selected node     │ │ - Visual React Flow Canvas   │
  │ - Instant slider adjustments │ │ - Freeform wiring & branches │
  │ - Quick action side drawer   │ │ - Drag & drop modular nodes  │
  └──────────────────────────────┘ └──────────────────────────────┘
```

1. **Focused Branch & In-Place Effect Re-Editing Principle:**
   - The Guided Studio View acts as an ergonomic, high-level inspector for the **currently selected node** in the Canvas DAG.
   - When a user selects a Generation Card, Studio View populates its prompt from the upstream `Text Node`, reference image from the upstream `Load Image` or composite node, and shows applicable post-processing tools.
   - **In-Place Effect Re-Adjustment:** Clicking an existing effect/tool step (`Color Correct`, `Blur`, `Add Text Styled`, `Transform`, `Blend Images`, `Remove Background`) in the Right Sidebar (`Session History`) automatically opens that node's settings in the Left Sidebar hydrated with its saved `tool_params` and upstream source image. Adjusting sliders live-previews against the upstream input image and updates that node **in-place** (identical to editing the node directly on the Canvas), with an optional secondary action to commit as a new downstream step.
2. **Action-to-Node Projection:**
   - Performing a *different* action on a selected step in Studio View appends and wires the corresponding specialized node (`Remove Background`, `Color Correct`, `Blur`, `Add Text Styled`, `Transform` + `Blend`) downstream on the Canvas.
3. **Execution Separation:**
   - **Zero-Latency Local Nodes (`0.00€`):** `Transform`, `Color Correct`, `Blur`, `Add Text Styled`, and `Blend Images` execute deterministically client-side at 60fps via HTML5 Canvas 2D (no AI model).
   - **Budget Segmentation Node:** `Remove Background` calls `fal-ai/birefnet` (`~0.001€` default, or `birefnet/v2` / `bria` via Advanced Options) and extracts both RGBA cutout and grayscale alpha mask.
   - **Cloud Generative & AI Utility Nodes:** `Base Generation` (`generate`), `Instructional Edit` (`edit`), and `Upscale Image` (`upscale`, `fal-ai/esrgan` default or `aura-sr` / `seedvr` / `clarity-upscaler`) run through `fal.ai` with cost estimation and budget protection.
