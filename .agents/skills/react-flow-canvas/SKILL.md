---
name: react-flow-canvas
description: Engineering rules, state synchronization patterns, and UX guidelines for building marketer-friendly interactive node canvases with @xyflow/react v12 and Zustand.
---

# React Flow Canvas Skill (`@xyflow/react` v12)

This skill defines strict implementation rules and UX patterns when building or modifying the interactive **Node Canvas View** so it stays bug-free, performant, accessible to non-developers, and synchronized with **Studio View**.

---

## 1. Package & TypeScript v12 Contract

1. **Use `@xyflow/react` v12 Exclusively**:
   - Import components, hooks, and types from `@xyflow/react` and stylesheet `@xyflow/react/dist/style.css`.
   - Never import from the deprecated `reactflow` v11 package or mix v11/v12 `NodeProps` signatures.
2. **Typed Custom Nodes**:
   - Define explicit node data records and pass the full `Node<DataType, 'typeName'>` union generic to `NodeProps`:
     ```tsx
     export type GenerationCardData = {
       nodeId: string;
       prompt: string;
       modelId: string;
       operation: 'generate' | 'edit' | 'variation';
       status: 'idle' | 'running' | 'completed' | 'error';
       imageUrl?: string;
     };

     export type GenerationFlowNode = Node<GenerationCardData, 'generationCard'>;
     ```
3. **Immutable Updates**:
   - Never mutate `node.data` or `node.position` in place. Always return new object references when updating Zustand state so `@xyflow/react` detects changes reliably.

---

## 2. UX Abstraction Rule (Creative Cards, Never Plumbing Spaghetti)

1. **One Node Equals One Self-Contained Creative Step**:
   - Each node on the canvas represents a complete, understandable marketing step (*Base Generation*, *Instructional Edit*, *Strength Variation*, *Cross-Model Restyle*, or *Reference Upload*).
   - Never force users to wire low-level technical primitives (such as separate string, conditioner, sampler, or decoder sub-nodes).
2. **Progressive Disclosure via Collapsible Drawer**:
   - Keep the default card surface clean: thumbnail preview, model & cost badge, prompt preview/input, and primary action button (`→ Run Node`).
   - Place power-user controls (`seed`, `guidance_scale`, `strength` slider, `style_preset`, `negative_prompt`) inside an expandable **Advanced Parameters** section on the card.

---

## 3. Shared Zustand Session DAG Synchronization

1. **Single Source of Truth**:
   - Both **Studio View** and **Node Canvas View** read from and dispatch to the same central Zustand session graph (`nodes`, `edges`, `selectedNodeId`).
   - Creating an iteration in Studio View must automatically append a child node + lineage edge with computed layout coordinates so switching to Node Canvas immediately displays the updated tree.
   - Running or branching a node in Node Canvas must immediately update the session history and `selectedNodeId` available in Studio View.
2. **Controlled React Flow Wiring**:
   - Pass `nodes`, `edges`, `onNodesChange`, `onEdgesChange`, and `onNodeClick` from the central store (using `applyNodeChanges` / `applyEdgeChanges` from `@xyflow/react`) rather than duplicating isolated local `useNodesState` copies that drift out of sync.

---

## 4. Critical Rendering & Interaction Pitfalls to Avoid

1. **Declare `nodeTypes` and `edgeTypes` Outside Components**:
   - Always define `const nodeTypes = { generationCard: GenerationCardNode };` at module scope (outside any React component body). Defining `nodeTypes` inline causes every node to unmount and lose input cursor focus on every keystroke.
2. **Prevent Drag/Scroll Conflicts Inside Custom Cards (`nodrag` & `nowheel`)**:
   - Every interactive HTML control inside a custom node (`<textarea>`, `<input>`, `<input type="range">`, `<select>`, `<button>`) **must** include the `nodrag` class so dragging a `strength` slider or selecting prompt text never drags the entire card across the canvas.
   - Scrollable textareas or parameter drawers inside a node **must** include `nowheel` so scrolling text does not zoom the canvas.
3. **Explicit Container Dimensions & Provider Boundary**:
   - The immediate parent wrapper of `<ReactFlow>` must have explicit non-zero dimensions (e.g., `flex-1 w-full h-full min-h-0` inside a full-height flex column).
   - Any component calling `useReactFlow()` (for `fitView`, zoom controls, or viewport centering) must be rendered as a child inside `<ReactFlowProvider>`.

---

## 5. Layout, Handles & Visual Styling

1. **Deterministic Left-to-Right (`LR`) Lineage Layout**:
   - Use `dagre` (left-to-right orientation, adequate horizontal rank separation for `320px–360px` cards) to position newly created branches cleanly without overlapping sibling cards, while preserving manual `position` overrides when a user repositions cards.
2. **Accessible Connection Handles & Lineage Edges**:
   - Place target handles on `Position.Left` and source handles on `Position.Right` with generous hit areas (`w-3.5 h-3.5`) for effortless branching and 1-to-many model fan-out.
   - Style active selection borders and active lineage paths in primary petrol (`#01605B`), capability badges in soft mint (`#CBFCE9` / `#E8FDF5`), and primary node actions as rounded-square (`8px` radius) `#1D1D1B` buttons with bold white text.
