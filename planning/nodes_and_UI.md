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
- **Inputs:**
  - `image` (`Image (RGBA)`): Source image.
  - `mask` (`Mask (Grayscale)`, optional): Restricts adjustment to unmasked regions.
- **Parameters:**
  - `hue` (`number [-180, 180]`, default: 0): Hue rotation.
  - `saturation` (`number [0.0, 2.0]`, default: 1.0): Color intensity.
  - `brightness` / `value` (`number [0.0, 2.0]`, default: 1.0): Luminosity multiplier.
  - `contrast` (`number [0.0, 2.0]`, default: 1.0): Contrast expansion.
- **Outputs:**
  - `image` (`Image (RGBA)`): Color-graded image.
- **Execution Engine:**
  - **Client-Side (HTML5 Canvas 2D / WebGL Shader):** Real-time 60fps slider updates, 0ms backend latency, 0.00€ API cost. Baked to server storage only when committed to history or downloaded.
- **Studio (Non-Node) UI Implementation:**
  - "Adjust & Grade" side panel with real-time sliders.
  - **Bidirectional Sync:** Adjusting sliders in Studio creates and wires a `Color Correct Node` downstream of the active generation.

---

### 1.5 Remove Background Node
- **Inputs:**
  - `image` (`Image (RGBA)`): Input image containing a salient subject.
- **Outputs:**
  - `cutout_image` (`Image (RGBA)`): Foreground subject with transparent alpha channel.
  - `mask` (`Mask (Grayscale)`): Binary/gradient alpha matte of the segmented subject.
- **Execution Engine:**
  - **Local FastAPI Endpoint via Python `rembg` (U2Net/BiRefNet):**
    - 100% Free: **0.00€ API spend**, conserving the entire 30€ budget for generative models.
    - Fast local execution (~1-2 seconds on CPU/GPU).
    - Executed on-demand via an explicit "Run" button.
- **Studio (Non-Node) UI Implementation:**
  - "Remove Background" action button in the image detail drawer. Displays a split preview of the cutout and isolated mask.
  - **Bidirectional Sync:** Triggering background removal in Studio instantiates a `Remove Background Node` wired to the active generation card.

---

### 1.6 Blend Images Node
- **Inputs (2 Singular Slots):**
  - `image_1` (`Image (RGBA)`): Bild 1 — Bottom background layer (singular input; dropping a new wire replaces the existing one).
  - `image_2` (`Image (RGBA)`): Bild 2 — Top overlay layer (singular input; dropping a new wire replaces the existing one).
- **Connection Multiplicity & Shortcuts Rule:**
  - `Blend Images` is the **only** node with 2 input ports (`image_1` and `image_2`).
  - **All other nodes** (`Color Correct`, `Transform`, `Remove Background`, `Generation Card`) accept strictly **1 single incoming connection** (`input`) and automatically disconnect any existing wire when a new connection is dropped.
  - Selecting any wire or node on the canvas and pressing `Delete` or `Backspace` deletes it immediately (alongside the trash-bin icon on nodes).
- **Parameters:**
  - `blend_mode` (`enum`: `normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten`): Compositing blend formula.
  - `opacity` (`float [0.0, 1.0]`, default: 1.0): Global overlay transparency.
- **Outputs:**
  - `image` (`Image (RGBA)`): Composited multi-layer image.
- **Execution Engine:**
  - **Client-Side Canvas Compositing:** Uses standard HTML5 Canvas `globalCompositeOperation` and pixel manipulation for instant real-time feedback.
- **Studio (Non-Node) UI Implementation:**
  - "Composite / Blend" panel in the side drawer allowing selection of a second asset, blend mode dropdown, opacity slider, and transform controls.
  - **Bidirectional Sync:** Assembling a composite in Studio wires `base_image`, `layer_image`, and optional `mask` into a `Blend Images Node` on the Canvas.

---

### 1.7 Generation Card Node
- **Inputs:**
  - `prompt` (`string`, wired from `Text Node` or internal input).
  - `negative_prompt` (`string`, optional, wired from `Text Node`).
  - `reference_image` (`Image (RGBA)`, optional, wired from `Load Image`, upstream generation, or `Blend Images`).
- **Outputs:**
  - `image` (`Image (RGBA)`): Generated AI image.
- **Execution Engine:**
  - On-demand execution via "Generate" button, routing through the FastAPI multi-model adapter registry to fal.ai endpoints.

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

1. **Focused Branch Principle:**
   - The Guided Studio View acts as an ergonomic, high-level inspector for the **currently selected node** in the Canvas DAG.
   - When a user selects a Generation Card, Studio View populates its prompt from the upstream `Text Node`, reference image from the upstream `Load Image` or composite node, and shows applicable post-processing tools in the drawer.
2. **Action-to-Node Projection:**
   - Performing an action in Studio View (e.g. clicking "Remove Background", tweaking "Color Grade", or combining via "Blend") automatically appends and connects the corresponding specialized node (`Remove Background`, `Color Correct`, `Transform` + `Blend`) to the active branch on the canvas.
3. **Execution Separation:**
   - **Zero-Latency Local Nodes:** `Transform`, `Color Correct`, and `Blend Images` execute client-side at 60fps.
   - **Local AI Node:** `Remove Background` calls local FastAPI `rembg` (0.00€ API cost).
   - **Cloud Generative Nodes:** `Generation Card` runs through Fal.ai with cost estimation and credit protection.
