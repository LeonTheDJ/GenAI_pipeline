# Frontend Wireframes & UX Specification

## 1. Visual Design Direction

The interface follows a clean modern editorial design system—combining a bold `#01605B` deep petrol header bar, crisp white sub-navigation, fresh `#CBFCE9` mint highlight blocks, and rounded-square `#1D1D1B` black CTA buttons with white bold text and leading `→` arrows:

- **Typography:** **`Archivo`** (geometric sans-serif typeface optimized for high legibility across headlines and UI controls).
  - *Top Header Brand Title:* `Archivo ExtraBold` (`800`), uppercase, white (`#FFFFFF`) on `#01605B`.
  - *Sub-Navigation & Section Headings:* `Archivo Bold` (`700`), tight letter-spacing (`-0.02em`), `#191919`.
  - *Controls / Body Copy:* `Archivo Regular / Medium` (`400`–`500`), `14px`–`15px`, line-height `1.55`.
- **Color & Button System:**
  - **Primary Brand Petrol (`#01605B`):** Full-width top header banner, active navigation underline, selected model/node borders, active lineage edges, and parameter sliders.
  - **Editorial Mint Accent (`#CBFCE9` / soft tint `#E8FDF5`):** Used for contextual banners (e.g., *"Iterating on #1"*, Copilot teaser banner) and active card highlights.
  - **Primary Action Buttons (`#1D1D1B` background + `#FFFFFF` bold text, `8px` rounded-square corners):** High-contrast action buttons (`[ → Generate Image ]`, `[ → Run Node ]`, `[ → Refine Scene ]`).
  - **Workspace Surfaces:** Pure white (`#FFFFFF`) sub-header, sidebars, and node cards over a neutral daylight stage (`#F4F6F6`) so generated imagery is evaluated without color cast.

---

## 2. High-Fidelity Visual Mockups

### 2.1 Mode 1 — Guided Studio View (Default for Marketing Users)
![Studio View Wireframe](assets/wireframe_studio_view.jpg)

### 2.2 Mode 2 — Interactive Node Canvas View (Lineage & Power Controls)
![Node Canvas Wireframe](assets/wireframe_node_canvas.jpg)

---

## 3. Structural Wireframes & Layout Specification

### 3.1 Mode 1: Guided Studio View (`viewMode === 'studio'`)

Designed for goal-driven creative workflows without exposing low-level diffusion plumbing.

```text
+----------------------------------------------------------------------------------------------------------+
| [#01605B Petrol Bar]  GENAI CREATIVE STUDIO                                    [● API Key Ready]  [⚙]    |
+----------------------------------------------------------------------------------------------------------+
| [#FFFFFF Sub-Nav]     Studio View (━━)     Node Canvas                         Session: Summer Campaign  |
+---------------------------+--------------------------------------------------+---------------------------+
| PROMPT & BRIEF            |                                                  | SESSION HISTORY (4)       |
| +-----------------------+ |      Derived from: #1 Base Draft  [View in Tree] | +-----------------------+ |
| | Fresh organic         | |                                                  | | [Thumb] #1 Base Draft | |
| | strawberries...       | |          +----------------------------+          | | FLUX.1 Schnell • 4:5  | |
| +-----------------------+ |          |                            |          | +-----------------------+ |
| [✨ AI Copilot (Soon)  ] |          |                            |          | | [Thumb] #2 Lighting   | |
|                           |          |       HERO STAGE           |          | | FLUX Kontext • 4:5    | |
| PARENT CONTEXT (#CBFCE9)  |          |     (Selected Output)      |          | +-----------------------+ |
| [x] Iterating on #1       |          |                            |          | | [Thumb] #3 Poster     | |
|     Mode: Scene Edit      |          |                            |          | | Recraft V3 • 9:16     | |
|                           |          +----------------------------+          | +-----------------------+ |
| MODEL                     |         ( FLUX.1 Schnell • 4:5 • #482910 )       | | [Thumb] #4 Current  ◄ | |
| +-----------------------+ |                                                  | | FLUX.1 Schnell • 4:5  | |
| | ● FLUX.1 Schnell      | |  +----------------+ +--------------+ +---------+ | +-----------------------+ |
| |   Fast Photorealism   | |  | → Refine Scene | | Restyle in   | | Compare | |                           |
| +-----------------------+ |  |   (Kontext)    | | Other Model  | | 2-Up    | | [+ Upload Reference Img]  |
| | ○ Recraft V3          | |  +----------------+ +--------------+ +---------+ |                           |
| |   Brand & Typography  | |                                                  |                           |
| +-----------------------+ |                                                  |                           |
| | ○ Imagen 4            | |                                                  |                           |
| |   Studio Quality      | |                                                  |                           |
| +-----------------------+ |                                                  |                           |
| | ○ FLUX Kontext [Pro]  | |                                                  |                           |
| |   Smart Image Edit    | |                                                  |                           |
| +-----------------------+ |                                                  |                           |
|                           |                                                  |                           |
| FORMAT                    |                                                  |                           |
| [1:1 Post] [■ 4:5 Feed]   |                                                  |                           |
| [9:16 Story] [16:9 Web]   |                                                  |                           |
|                           |                                                  |                           |
| [■  → Generate Image   ] |  <-- #1D1D1B rounded-square black button         |                           |
+---------------------------+--------------------------------------------------+---------------------------+
```

#### Key UX Interactions in Studio View:
1. **Dynamic Control Adaptation:** Selecting `Recraft V3` reveals a clean *Visual Style* selector (*Realistic Photo*, *Brand Illustration*, *Vector Art*); selecting `FLUX Kontext` switches the prompt label to *"What would you like to change?"* and attaches the active stage image as the visual base.
2. **Explicit Iterative Actions Bar (Below Stage):**
   - **Refine / Edit Scene (Kontext):** Attaches the current image as parent, pre-selects `FLUX.1 Kontext`, and focuses the prompt box for natural-language edits (*"Swap background to rustic wooden table"*).
   - **Restyle with Another Model:** Keeps the prompt (or image via `FLUX Dev Img2Img`) and lets the marketer test how `Imagen 4` or `Recraft V3` interprets the same creative concept.
   - **Compare Side-by-Side:** Opens a 2-up comparison overlay to inspect visual differences, prompts, and models side-by-side.
   - **Upload Reference:** Lets the marketer start an iterative chain from an existing brand/product photo.

---

### 3.2 Mode 2: Interactive Node Canvas View (`viewMode === 'canvas'`)

Toggling **Node Canvas** reveals the **exact same session graph** on an interactive `@xyflow/react` dot-grid workspace—adding non-destructive branching, multi-model fan-out, and fine-grained parameter control.

```text
+----------------------------------------------------------------------------------------------------------+
| [#01605B Petrol Bar]  GENAI CREATIVE STUDIO                                    [● API Key Ready]  [⚙]    |
+----------------------------------------------------------------------------------------------------------+
| [#FFFFFF Sub-Nav]     Studio View     Node Canvas (━━)             [■ → Add Node] [Compare (2)]          |
+----------------------------------------------------------------------------------------------------------+
|  .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   |
|                                                         +---------------------------------------------+  |
|                                                         | Step 2A • Instructional Edit [FLUX Kontext] |  |
|  +--------------------------------------+               | [Thumb] "Change background to dark slate    |  |
|  | Step 1 • Base Generation [FLUX.1]    |      +------->|          marble, add warm rim light"        |  |
|  | +----------------------------------+ |      |        | ------------------------------------------- |  |
|  | |          [Image Preview]         | |      |        | ▼ Advanced Parameters                       |  |
|  | +----------------------------------+ |------+        | Seed: [482910]   Guidance: [3.5]            |  |
|  | "Fresh organic strawberries..."      |      |        | Strength: [=======●---] 0.75 [■ → Run Node] |  |
|  | [Branch Edit]  [Branch Variation]    |      |        +---------------------------------------------+  |
|  +--------------------------------------+      |                                                         |
|                                                |        +---------------------------------------------+  |
|                                                +------->| Step 2B • Brand Poster      [Recraft V3]    |  |
|  +-------------------+                                  | [Thumb 9:16] Headline "FRISCHE ERNTE"       |  |
|  | [Mini-Map]        |                                  | Style: Design • Format: 9:16 Story          |  |
|  +-------------------+                                  +---------------------------------------------+  |
|  [+] [-] [Fit View]                                                                                      |
+----------------------------------------------------------------------------------------------------------+
```

#### Why This Solves the Non-Developer vs. Power-User Dilemma:
- **No Spaghetti Plumbing:** Unlike ComfyUI (which requires wiring `CLIPTextEncode -> KSampler -> VAEDecode`), every node is a **complete Creative Card** representing a meaningful marketing step.
- **Extra Power in Node View:**
  - **Collapsible "Advanced Parameters" Drawer:** Gives full control over `seed` locking, `guidance_scale`, `strength` (denoising factor `0.10`–`0.95`), `style_preset`, and `negative_prompt` without cluttering Studio View.
  - **Visual Branching & Fan-Out:** Dragging from any node's output handle (`○`) creates a child branch (Edit, Variation, or Alternate Model) so marketers never lose earlier ideas.

---

### 3.3 Supporting Overlays: Side-by-Side Comparison & Swappable API Key Modal

```text
+--------------------------------------------------------------------+
| API Key & Workspace Settings                                   [✕] |
+--------------------------------------------------------------------+
| Active Key Status:  ● Connected (Using default .env FAL_KEY)       |
|                                                                    |
| Override fal.ai API Key (Optional)                                 |
| +----------------------------------------------------+ [Verify]    |
| | fal_••••••••••••••••••••••••••••••••               |             |
| +----------------------------------------------------+             |
| Stored locally in your browser session and sent via X-Fal-Key.     |
| Leave blank to fall back to the server's .env configuration.       |
|                                                                    |
| Budget Guardrail: ✓ Image-only allowlist active (Video blocked)    |
|                                                                    |
|                           [Reset to .env Default]  [Save Settings] |
+--------------------------------------------------------------------+
```
