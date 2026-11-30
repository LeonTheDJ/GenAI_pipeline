import { create } from 'zustand';
import { getStoredCustomKey, setStoredCustomKey, studioApi } from '../api/client';
import type {
  AdvancedParametersInput,
  AspectRatio,
  BudgetSummary,
  GenerationNode,
  KeyStatusResponse,
  ModelDescriptor,
  NodeOperation,
  NodePosition,
  OperationMode,
  SessionGraph,
  SessionSummary,
  StudioToolPanel,
  ViewMode,
} from '../types/studio';
import {
  clearImageCache,
  DEFAULT_ADD_TEXT_STYLED,
  DEFAULT_BLEND,
  DEFAULT_BLUR,
  DEFAULT_COLOR_CORRECT,
  DEFAULT_TRANSFORM,
} from '../utils/imageProcessing';
import { computeDagrePositions } from '../utils/layoutGraph';

interface ComposerState {
  prompt: string;
  modelId: string;
  operation: OperationMode;
  aspectRatio: AspectRatio;
  parentNodeId: string | null;
  parameters: AdvancedParametersInput;
}

interface StudioStore {
  initialized: boolean;
  loadingInit: boolean;
  isRefreshingUi: boolean;
  uiRefreshNonce: number;
  isGenerating: boolean;
  generatingNodeIds: string[];
  errorBanner: string | null;

  viewMode: ViewMode;
  activeStudioTool: StudioToolPanel;
  keyStatus: KeyStatusResponse | null;
  budget: BudgetSummary | null;
  customApiKey: string;
  isApiKeyModalOpen: boolean;
  isCompareModalOpen: boolean;
  compareNodeIds: string[];

  models: ModelDescriptor[];
  sessions: SessionSummary[];
  activeSession: SessionGraph | null;
  composer: ComposerState;

  initialize: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  refreshKeyStatus: () => Promise<void>;
  refreshBudget: () => Promise<void>;
  saveCustomApiKey: (key: string) => Promise<void>;
  setViewMode: (mode: ViewMode) => void;
  setActiveStudioTool: (tool: StudioToolPanel) => void;
  setApiKeyModalOpen: (open: boolean) => void;
  setCompareModalOpen: (open: boolean) => void;
  toggleCompareNode: (nodeId: string) => void;
  clearError: () => void;

  selectSession: (sessionId: string) => Promise<void>;
  createNewSession: (name: string) => Promise<void>;
  selectNode: (nodeId: string | null) => void;

  updateComposer: (patch: Partial<ComposerState>) => void;
  prepareIterationFromNode: (
    parentNode: GenerationNode,
    mode: 'edit' | 'variation' | 'restyle',
  ) => void;
  clearParentIteration: () => void;

  submitStudioGeneration: () => Promise<void>;
  uploadReferenceFile: (file: File) => Promise<void>;

  // Node Canvas & Modular Tool actions
  addCanvasDraftNode: (parentNodeId?: string | null, presetMode?: OperationMode) => Promise<void>;
  addModularNode: (
    operation: Extract<
      NodeOperation,
      'text' | 'add_text_styled' | 'color_correct' | 'blur' | 'transform' | 'remove_bg' | 'blend'
    >,
    opts?: {
      parentNodeId?: string | null;
      sourceHandle?: string | null;
      targetHandle?: string | null;
      prompt?: string;
      toolParams?: Record<string, unknown>;
      bakedImageDataUrl?: string | null;
      position?: NodePosition | null;
    },
  ) => Promise<GenerationNode | null>;
  connectCanvasEdge: (
    sourceId: string,
    targetId: string,
    sourceHandle?: string | null,
    targetHandle?: string | null,
  ) => Promise<void>;
  disconnectCanvasEdge: (edgeId: string) => Promise<void>;
  runRemoveBackground: (
    sourceNodeId: string,
    existingNodeId?: string | null,
    modelId?: string,
  ) => Promise<GenerationNode | null>;
  updateToolNodeParams: (
    nodeId: string,
    toolParams: Record<string, unknown>,
    bakedImageDataUrl?: string | null,
  ) => Promise<void>;
  updateLocalNodeData: (
    nodeId: string,
    patch: Partial<
      Pick<
        GenerationNode,
        | 'label'
        | 'prompt'
        | 'model_id'
        | 'operation'
        | 'aspect_ratio'
        | 'parameters'
        | 'tool_params'
        | 'image_url'
      >
    >,
  ) => void;
  persistNodePatch: (nodeId: string) => Promise<void>;
  updateNodePositionLocal: (nodeId: string, position: NodePosition) => void;
  persistNodePositions: (positions: Record<string, NodePosition>) => Promise<void>;
  autoLayoutCanvas: () => Promise<void>;
  runCanvasNode: (nodeId: string) => Promise<void>;
  deleteCanvasNode: (nodeId: string) => Promise<void>;
}

const VALID_ASPECT_RATIOS: AspectRatio[] = ['1:1', '4:5', '16:9', '9:16', '4:3', '3:4'];
const ASPECT_NUMERIC: Record<AspectRatio, number> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '3:4': 3 / 4,
  '4:3': 4 / 3,
  '9:16': 9 / 16,
  '16:9': 16 / 9,
};

function inferClosestAspectRatio(node: GenerationNode): AspectRatio {
  if (node.operation !== 'upload') {
    if (VALID_ASPECT_RATIOS.includes(node.aspect_ratio as AspectRatio)) {
      return node.aspect_ratio as AspectRatio;
    }
    if (VALID_ASPECT_RATIOS.includes(node.effective_aspect_ratio as AspectRatio)) {
      return node.effective_aspect_ratio as AspectRatio;
    }
  }
  if (node.width && node.height && node.height > 0) {
    const target = node.width / node.height;
    let best: AspectRatio = '1:1';
    let bestDiff = Infinity;
    for (const ratio of VALID_ASPECT_RATIOS) {
      const diff = Math.abs(ASPECT_NUMERIC[ratio] - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = ratio;
      }
    }
    return best;
  }
  if (VALID_ASPECT_RATIOS.includes(node.aspect_ratio as AspectRatio)) {
    return node.aspect_ratio as AspectRatio;
  }
  return '4:5';
}

const DEFAULT_COMPOSER: ComposerState = {
  prompt: '',
  modelId: 'sana',
  operation: 'generate',
  aspectRatio: '4:5',
  parentNodeId: null,
  parameters: {},
};

export const useStudioStore = create<StudioStore>((set, get) => ({
  initialized: false,
  loadingInit: false,
  isRefreshingUi: false,
  uiRefreshNonce: 0,
  isGenerating: false,
  generatingNodeIds: [],
  errorBanner: null,

  viewMode: 'studio',
  activeStudioTool: 'none',
  keyStatus: null,
  budget: null,
  customApiKey: getStoredCustomKey(),
  isApiKeyModalOpen: false,
  isCompareModalOpen: false,
  compareNodeIds: [],

  models: [],
  sessions: [],
  activeSession: null,
  composer: DEFAULT_COMPOSER,

  initialize: async () => {
    if (get().loadingInit) return;
    set({ loadingInit: true, errorBanner: null });
    try {
      const [keyStatus, models, sessions, budget] = await Promise.all([
        studioApi.getConfig(),
        studioApi.listModels(),
        studioApi.listSessions(),
        studioApi.getBudget().catch(() => null),
      ]);

      let activeSession: SessionGraph | null = null;
      if (sessions.length > 0) {
        activeSession = await studioApi.getSession(sessions[0].id);
      }

      const defaultModel =
        models.find((m) => m.id === 'flux-schnell')?.id ??
        models.find((m) => m.id === 'sana')?.id ??
        models[0]?.id ??
        'sana';

      set((state) => ({
        initialized: true,
        loadingInit: false,
        keyStatus,
        budget,
        models,
        sessions,
        activeSession,
        composer: {
          ...state.composer,
          modelId: defaultModel,
        },
      }));
    } catch (err) {
      set({
        loadingInit: false,
        errorBanner: err instanceof Error ? err.message : 'Failed to connect to backend API.',
      });
    }
  },

  refreshKeyStatus: async () => {
    try {
      const keyStatus = await studioApi.getConfig();
      set({ keyStatus });
    } catch (err) {
      set({
        errorBanner: err instanceof Error ? err.message : 'Could not refresh API key status.',
      });
    }
  },

  refreshWorkspace: async () => {
    const current = get();
    if (current.isRefreshingUi) return;
    const currentSessionId = current.activeSession?.id ?? null;
    const preservedSelectedId = current.activeSession?.selected_node_id ?? null;

    set({ isRefreshingUi: true, errorBanner: null });
    clearImageCache();

    try {
      const [keyStatus, models, sessions, budget] = await Promise.all([
        studioApi.getConfig(),
        studioApi.listModels(),
        studioApi.listSessions(),
        studioApi.getBudget().catch(() => null),
      ]);

      const targetSessionId = currentSessionId ?? sessions[0]?.id ?? null;
      let freshSession: SessionGraph | null = null;
      if (targetSessionId) {
        freshSession = await studioApi.getSession(targetSessionId);
      }

      let nextStudioTool: StudioToolPanel = 'none';
      if (freshSession) {
        if (preservedSelectedId && freshSession.nodes.some((n) => n.id === preservedSelectedId)) {
          freshSession = { ...freshSession, selected_node_id: preservedSelectedId };
        }
        const activeNode = freshSession.nodes.find(
          (n) => n.id === freshSession?.selected_node_id,
        );
        const editableToolOps: StudioToolPanel[] = [
          'color_correct',
          'blur',
          'add_text_styled',
          'transform',
          'blend',
          'remove_bg',
        ];
        if (activeNode && editableToolOps.includes(activeNode.operation as StudioToolPanel)) {
          nextStudioTool = activeNode.operation as StudioToolPanel;
        }
      }

      set((state) => ({
        isRefreshingUi: false,
        uiRefreshNonce: state.uiRefreshNonce + 1,
        keyStatus,
        models,
        sessions,
        budget: budget ?? state.budget,
        activeSession: freshSession,
        activeStudioTool: nextStudioTool,
      }));
    } catch (err) {
      set({
        isRefreshingUi: false,
        errorBanner: err instanceof Error ? err.message : 'Failed to refresh workspace.',
      });
    }
  },

  refreshBudget: async () => {
    const budget = await studioApi.getBudget().catch(() => null);
    if (budget) set({ budget });
  },

  saveCustomApiKey: async (key: string) => {
    const trimmed = key.trim();
    setStoredCustomKey(trimmed);
    set({ customApiKey: trimmed, errorBanner: null });
    const keyStatus = await studioApi.getConfig();
    set({ keyStatus });
  },

  setViewMode: (mode) => set({ viewMode: mode }),
  setActiveStudioTool: (tool) => set({ activeStudioTool: tool }),
  setApiKeyModalOpen: (open) => set({ isApiKeyModalOpen: open }),
  setCompareModalOpen: (open) => set({ isCompareModalOpen: open }),

  toggleCompareNode: (nodeId) =>
    set((state) => {
      const exists = state.compareNodeIds.includes(nodeId);
      if (exists) {
        return { compareNodeIds: state.compareNodeIds.filter((id) => id !== nodeId) };
      }
      const next = [...state.compareNodeIds, nodeId].slice(-3);
      return { compareNodeIds: next };
    }),

  clearError: () => set({ errorBanner: null }),

  selectSession: async (sessionId) => {
    try {
      const session = await studioApi.getSession(sessionId);
      set({
        activeSession: session,
        compareNodeIds: [],
        composer: { ...get().composer, parentNodeId: null, operation: 'generate' },
      });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not load session.' });
    }
  },

  createNewSession: async (name) => {
    try {
      const session = await studioApi.createSession(name);
      const sessions = await studioApi.listSessions();
      set({
        activeSession: session,
        sessions,
        compareNodeIds: [],
        composer: { ...DEFAULT_COMPOSER, modelId: get().composer.modelId },
      });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not create session.' });
    }
  },

  selectNode: (nodeId) => {
    const session = get().activeSession;
    if (!session) return;
    const clickedNode = nodeId ? session.nodes.find((n) => n.id === nodeId) : null;
    const editableToolOps: StudioToolPanel[] = [
      'color_correct',
      'blur',
      'add_text_styled',
      'transform',
      'blend',
      'remove_bg',
    ];
    const nextStudioTool: StudioToolPanel =
      clickedNode && editableToolOps.includes(clickedNode.operation as StudioToolPanel)
        ? (clickedNode.operation as StudioToolPanel)
        : 'none';
    set({
      activeSession: { ...session, selected_node_id: nodeId },
      activeStudioTool: nextStudioTool,
    });
    if (nodeId) {
      void studioApi.patchSession(session.id, { selected_node_id: nodeId }).catch(() => {});
    }
  },

  updateComposer: (patch) =>
    set((state) => {
      const nextComposer = { ...state.composer, ...patch };
      if (patch.modelId) {
        const model = state.models.find((m) => m.id === patch.modelId);
        if (model) {
          if (model.requires_source_image && !nextComposer.parentNodeId) {
            // Auto-attach currently selected completed image node if available
            const currentSelected = state.activeSession?.nodes.find(
              (n) => n.id === state.activeSession?.selected_node_id && n.image_url,
            );
            if (currentSelected) {
              nextComposer.parentNodeId = currentSelected.id;
              nextComposer.operation = model.supported_operations[0] ?? 'edit';
            }
          } else if (
            !model.supported_operations.includes(nextComposer.operation) &&
            model.supported_operations.length > 0
          ) {
            nextComposer.operation = model.supported_operations[0];
          }
        }
      }
      return { composer: nextComposer };
    }),

  prepareIterationFromNode: (parentNode, _mode) => {
    const models = get().models;
    const baseAspectRatio = inferClosestAspectRatio(parentNode);
    const defaultModel =
      models.find((m) => m.id === 'fast-lightning-img2img')?.id ?? 'fast-lightning-img2img';

    set({
      viewMode: 'studio',
      activeStudioTool: 'none',
      composer: {
        prompt: '',
        modelId: defaultModel,
        operation: 'edit',
        aspectRatio: baseAspectRatio,
        parentNodeId: parentNode.id,
        parameters: { strength: 0.75 },
      },
    });
  },

  clearParentIteration: () =>
    set((state) => {
      const currentModel = state.models.find((m) => m.id === state.composer.modelId);
      const fallbackModelId = currentModel?.requires_source_image
        ? state.models.find((m) => !m.requires_source_image)?.id ?? 'flux-schnell'
        : state.composer.modelId;
      return {
        composer: {
          ...state.composer,
          parentNodeId: null,
          operation: 'generate',
          modelId: fallbackModelId,
        },
      };
    }),

  submitStudioGeneration: async () => {
    const { composer, activeSession, isGenerating, models } = get();
    if (isGenerating) return;
    if (!composer.prompt.trim()) {
      set({ errorBanner: 'Please enter a prompt or edit instruction before generating.' });
      return;
    }

    const selectedModel = models.find((m) => m.id === composer.modelId);
    if (composer.parentNodeId && selectedModel && !selectedModel.requires_source_image) {
      set({
        errorBanner: `${selectedModel.name} is text-to-image only and cannot process a parent image. Choose an Img2Img model or detach the parent image.`,
      });
      return;
    }

    set({ isGenerating: true, errorBanner: null });
    try {
      const res = await studioApi.generate({
        session_id: activeSession?.id ?? null,
        parent_node_id: composer.parentNodeId,
        model_id: composer.modelId,
        operation: composer.operation,
        prompt: composer.prompt.trim(),
        aspect_ratio: composer.aspectRatio,
        parameters: composer.parameters,
      });
      const [sessions, budget] = await Promise.all([
        studioApi.listSessions(),
        studioApi.getBudget().catch(() => null),
      ]);
      set((state) => ({
        activeSession: res.session,
        sessions,
        budget: budget ?? state.budget,
        isGenerating: false,
      }));
    } catch (err) {
      set({
        isGenerating: false,
        errorBanner: err instanceof Error ? err.message : 'Image generation failed.',
      });
      // Reload session so any failed node status is visible
      if (activeSession?.id) {
        const refreshed = await studioApi.getSession(activeSession.id).catch(() => null);
        if (refreshed) set({ activeSession: refreshed });
      }
    }
  },

  uploadReferenceFile: async (file) => {
    const { activeSession } = get();
    set({ isGenerating: true, errorBanner: null });
    try {
      const res = await studioApi.uploadReference(file, activeSession?.id);
      const [sessions, budget] = await Promise.all([
        studioApi.listSessions(),
        studioApi.getBudget().catch(() => null),
      ]);
      set((state) => ({
        activeSession: res.session,
        sessions,
        budget: budget ?? state.budget,
        isGenerating: false,
      }));
    } catch (err) {
      set({
        isGenerating: false,
        errorBanner: err instanceof Error ? err.message : 'Reference upload failed.',
      });
    }
  },

  addCanvasDraftNode: async (parentNodeId = null, presetMode) => {
    const { activeSession, models } = get();
    if (!activeSession) return;

    const parent = parentNodeId
      ? activeSession.nodes.find((n) => n.id === parentNodeId) ?? null
      : null;

    const isTextParent = parent?.operation === 'text';
    const hasImageParent = Boolean(parent?.image_url) && !isTextParent;
    let operation: OperationMode =
      presetMode ?? (hasImageParent ? 'edit' : 'generate');
    if (operation === 'variation') {
      operation = 'edit';
    }

    let modelId = 'sana';
    if (operation === 'edit') {
      modelId =
        models.find((m) => m.id === 'fast-lightning-img2img')?.id ??
        'fast-lightning-img2img';
    } else {
      modelId = models.find((m) => m.id === 'flux-schnell')?.id ?? 'sana';
    }

    const initialPrompt = isTextParent ? parent.prompt : '';

    try {
      const res = await studioApi.createDraftNode(activeSession.id, {
        parent_node_id: parentNodeId,
        source_handle: isTextParent ? 'text' : undefined,
        target_handle: isTextParent ? 'text' : parentNodeId ? 'image' : undefined,
        model_id: modelId,
        operation,
        prompt: initialPrompt,
        aspect_ratio: ((parent?.aspect_ratio as AspectRatio) || '4:5') as AspectRatio,
        parameters: operation === 'edit' && modelId === 'fast-lightning-img2img' ? { strength: 0.75 } : {},
      });
      set({ activeSession: res.session, errorBanner: null });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not create node.' });
    }
  },

  addModularNode: async (operation, opts = {}) => {
    const { activeSession } = get();
    if (!activeSession) return null;

    let defaultParams: Record<string, unknown> = opts.toolParams ?? {};
    if (operation === 'color_correct' && !opts.toolParams) {
      defaultParams = { ...DEFAULT_COLOR_CORRECT };
    } else if (operation === 'blur' && !opts.toolParams) {
      defaultParams = { ...DEFAULT_BLUR };
    } else if (operation === 'add_text_styled' && !opts.toolParams) {
      defaultParams = { ...DEFAULT_ADD_TEXT_STYLED };
    } else if (operation === 'transform' && !opts.toolParams) {
      defaultParams = { ...DEFAULT_TRANSFORM };
    } else if (operation === 'blend' && !opts.toolParams) {
      defaultParams = { ...DEFAULT_BLEND };
    }

    try {
      const res = await studioApi.createDraftNode(activeSession.id, {
        parent_node_id: opts.parentNodeId ?? null,
        source_handle: opts.sourceHandle ?? null,
        target_handle: opts.targetHandle ?? null,
        model_id: 'local-tool',
        operation,
        prompt: opts.prompt ?? '',
        aspect_ratio: '1:1',
        tool_params: defaultParams,
        baked_image_data_url: opts.bakedImageDataUrl ?? null,
        position: opts.position ?? null,
      });
      set({ activeSession: res.session, errorBanner: null });
      return res.node;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not add modular node.' });
      return null;
    }
  },

  connectCanvasEdge: async (sourceId, targetId, sourceHandle, targetHandle) => {
    const { activeSession } = get();
    if (!activeSession || sourceId === targetId) return;

    const targetNodeObj = activeSession.nodes.find((n) => n.id === targetId);
    const sourceNodeObj = activeSession.nodes.find((n) => n.id === sourceId);
    const isTextSource = sourceNodeObj?.operation === 'text';
    const targetOp = targetNodeObj?.operation;
    const isBlend = targetOp === 'blend';

    // Determine effective slot: every dot (handle) accepts strictly 1 wire
    let resolvedHandle: string = 'input';
    if (isBlend) {
      if (targetHandle === 'image_1' || targetHandle === 'image_2' || targetHandle === 'mask') {
        resolvedHandle = targetHandle;
      } else {
        const existingSlots = new Set(
          activeSession.edges.filter((e) => e.target === targetId).map((e) => e.target_handle),
        );
        resolvedHandle = existingSlots.has('image_1') ? 'image_2' : 'image_1';
      }
    } else if (targetOp === 'blur' || targetOp === 'color_correct') {
      resolvedHandle = targetHandle === 'mask' ? 'mask' : 'image';
    } else if (targetOp === 'add_text_styled') {
      resolvedHandle = targetHandle === 'text' || isTextSource ? 'text' : 'image';
    } else if (targetOp === 'generate' || targetOp === 'edit' || targetOp === 'variation') {
      if (isTextSource) {
        if (targetHandle && targetHandle !== 'text') {
          set({ errorBanner: 'Text Prompt nodes can only connect to the "text" input.' });
          return;
        }
        resolvedHandle = 'text';
      } else {
        if (targetHandle === 'text') {
          set({ errorBanner: 'Only Text Prompt nodes can connect to the "text" input.' });
          return;
        }
        resolvedHandle = 'image';
      }
    }

    const canonicalSlot = (h?: string | null) => {
      if (h === 'image_2' || h === 'layer_image') return 'image_2';
      if (h === 'mask') return 'mask';
      if (h === 'text') return 'text';
      return 'primary';
    };
    const incomingSlot = canonicalSlot(resolvedHandle);

    // Optimistic wire replacement on that specific target dot
    const filteredEdges = activeSession.edges.filter(
      (e) => !(e.target === targetId && canonicalSlot(e.target_handle) === incomingSlot),
    );

    const optimisticEdge = {
      id: `edge_${sourceId}_${targetId}_${resolvedHandle}`,
      source: sourceId,
      target: targetId,
      source_handle: sourceHandle ?? null,
      target_handle: resolvedHandle,
      operation: resolvedHandle,
    };

    const isPrimaryImageSlot =
      resolvedHandle === 'input' || resolvedHandle === 'image' || resolvedHandle === 'image_1';

    set({
      activeSession: {
        ...activeSession,
        edges: [...filteredEdges, optimisticEdge],
        nodes: activeSession.nodes.map((n) => {
          if (n.id !== targetId) return n;
          if (!isTextSource && isPrimaryImageSlot) {
            const inputChanged = n.parent_node_id !== sourceId;
            return {
              ...n,
              parent_node_id: sourceId,
              source_image_url: sourceNodeObj?.image_url ?? n.source_image_url,
              status: inputChanged && n.status === 'completed' ? 'draft' : n.status,
            };
          }
          return n;
        }),
      },
    });

    try {
      const updated = await studioApi.connectEdge(activeSession.id, {
        source: sourceId,
        target: targetId,
        source_handle: sourceHandle ?? null,
        target_handle: resolvedHandle,
        operation: resolvedHandle,
      });
      // Bidirectional sync: if a Text Node connects to a Generation or Add Text Styled node, sync its text
      const sourceNode = updated.nodes.find((n) => n.id === sourceId);
      const targetNode = updated.nodes.find((n) => n.id === targetId);
      if (sourceNode?.operation === 'text' && targetNode) {
        set({ activeSession: updated });
        if (targetNode.operation === 'add_text_styled') {
          get().updateLocalNodeData(targetId, {
            prompt: sourceNode.prompt,
            tool_params: { ...(targetNode.tool_params ?? {}), text: sourceNode.prompt },
          });
        } else {
          get().updateLocalNodeData(targetId, { prompt: sourceNode.prompt });
        }
        await get().persistNodePatch(targetId);
      } else {
        set({ activeSession: updated });
      }
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not connect nodes.' });
    }
  },

  disconnectCanvasEdge: async (edgeId) => {
    const { activeSession } = get();
    if (!activeSession) return;
    const removed = activeSession.edges.find((e) => e.id === edgeId);
    const isImageHandle =
      removed &&
      ['input', 'image', 'image_1', 'base_image', null, undefined].includes(removed.target_handle);
    // Optimistic edge removal for instant Delete/Backspace feedback
    set({
      activeSession: {
        ...activeSession,
        edges: activeSession.edges.filter((e) => e.id !== edgeId),
        nodes:
          removed && isImageHandle
            ? activeSession.nodes.map((n) =>
                n.id === removed.target && n.parent_node_id === removed.source
                  ? { ...n, parent_node_id: null, source_image_url: null }
                  : n,
              )
            : activeSession.nodes,
      },
    });
    try {
      const updated = await studioApi.disconnectEdge(activeSession.id, edgeId);
      set({ activeSession: updated });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not remove connection.' });
    }
  },

  runRemoveBackground: async (sourceNodeId, existingNodeId = null, modelId = 'fal-ai/birefnet') => {
    const { activeSession, generatingNodeIds } = get();
    if (!activeSession) return null;
    set({
      errorBanner: null,
      isGenerating: true,
      generatingNodeIds: existingNodeId ? [...generatingNodeIds, existingNodeId] : generatingNodeIds,
    });
    try {
      const res = await studioApi.removeBackground(
        activeSession.id,
        sourceNodeId,
        existingNodeId,
        null,
        modelId,
      );
      const budget = await studioApi.getBudget().catch(() => null);
      set((state) => ({
        activeSession: res.session,
        budget: budget ?? state.budget,
        generatingNodeIds: existingNodeId
          ? state.generatingNodeIds.filter((id) => id !== existingNodeId)
          : state.generatingNodeIds,
        isGenerating: false,
      }));
      return res.node;
    } catch (err) {
      set((state) => ({
        generatingNodeIds: existingNodeId
          ? state.generatingNodeIds.filter((id) => id !== existingNodeId)
          : state.generatingNodeIds,
        isGenerating: false,
        errorBanner: err instanceof Error ? err.message : 'Background removal failed.',
      }));
      return null;
    }
  },

  updateToolNodeParams: async (nodeId, toolParams, bakedImageDataUrl = null) => {
    const { activeSession } = get();
    if (!activeSession) return;
    get().updateLocalNodeData(nodeId, { tool_params: toolParams });
    try {
      const res = await studioApi.updateNode(activeSession.id, nodeId, {
        tool_params: toolParams,
        baked_image_data_url: bakedImageDataUrl,
      });
      set({ activeSession: res.session });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not save tool parameters.' });
    }
  },

  updateLocalNodeData: (nodeId, patch) =>
    set((state) => {
      if (!state.activeSession) return state;
      const models = state.models;
      const sourceNode = state.activeSession.nodes.find((n) => n.id === nodeId);
      const isTextPromptUpdate =
        sourceNode?.operation === 'text' && typeof patch.prompt === 'string';
      const downstreamTextTargets = isTextPromptUpdate
        ? new Set(
            state.activeSession.edges
              .filter((e) => e.source === nodeId && e.target_handle === 'text')
              .map((e) => e.target),
          )
        : new Set<string>();

      const updatedNodes = state.activeSession.nodes.map((node) => {
        if (node.id === nodeId) {
          const next = { ...node, ...patch };
          if (patch.model_id) {
            const desc = models.find((m) => m.id === patch.model_id);
            if (desc) {
              next.model_name = desc.name;
              next.provider = desc.provider;
              next.cost_tier = desc.cost_tier;
              next.estimated_cost_eur = desc.estimated_cost_eur;
              if (
                next.operation !== 'generate' &&
                !desc.supported_operations.includes(next.operation as OperationMode) &&
                desc.supported_operations.length > 0
              ) {
                next.operation = desc.supported_operations[0];
              }
            }
          }
          return next;
        }
        if (isTextPromptUpdate && downstreamTextTargets.has(node.id)) {
          const nextPrompt = patch.prompt ?? node.prompt;
          if (node.operation === 'add_text_styled') {
            return {
              ...node,
              prompt: nextPrompt,
              tool_params: { ...(node.tool_params ?? {}), text: nextPrompt },
            };
          }
          return { ...node, prompt: nextPrompt };
        }
        return node;
      });
      return {
        activeSession: {
          ...state.activeSession,
          nodes: updatedNodes,
        },
      };
    }),

  persistNodePatch: async (nodeId) => {
    const { activeSession } = get();
    if (!activeSession) return;
    const node = activeSession.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    try {
      if (node.operation === 'upload') {
        await studioApi.updateNode(activeSession.id, nodeId, {
          label: node.label,
        });
        return;
      }
      await studioApi.updateNode(activeSession.id, nodeId, {
        label: node.label,
        model_id: node.model_id,
        operation: node.operation,
        prompt: node.prompt,
        aspect_ratio: (node.aspect_ratio as AspectRatio) || '1:1',
        parameters: node.parameters,
        tool_params: node.tool_params,
      });
    } catch {
      // Non-blocking background sync
    }
  },

  updateNodePositionLocal: (nodeId, position) =>
    set((state) => {
      if (!state.activeSession) return state;
      return {
        activeSession: {
          ...state.activeSession,
          nodes: state.activeSession.nodes.map((n) =>
            n.id === nodeId ? { ...n, position } : n,
          ),
        },
      };
    }),

  persistNodePositions: async (positions) => {
    const { activeSession } = get();
    if (!activeSession) return;
    try {
      await studioApi.patchSession(activeSession.id, { node_positions: positions });
    } catch {
      // Non-blocking position sync
    }
  },

  autoLayoutCanvas: async () => {
    const { activeSession } = get();
    if (!activeSession || activeSession.nodes.length === 0) return;
    const positions = computeDagrePositions(activeSession.nodes, activeSession.edges);
    set({
      activeSession: {
        ...activeSession,
        nodes: activeSession.nodes.map((n) =>
          positions[n.id] ? { ...n, position: positions[n.id] } : n,
        ),
      },
    });
    await get().persistNodePositions(positions);
  },

  runCanvasNode: async (nodeId) => {
    const { activeSession, generatingNodeIds, models } = get();
    if (!activeSession || generatingNodeIds.includes(nodeId)) return;
    const node = activeSession.nodes.find((n) => n.id === nodeId);
    if (!node || node.operation === 'upload') return;

    const nodeMap = new Map(activeSession.nodes.map((n) => [n.id, n]));
    const wiredImageEdge = [...activeSession.edges]
      .reverse()
      .find(
        (e) =>
          e.target === node.id &&
          nodeMap.get(e.source)?.operation !== 'text' &&
          ['image', 'input', 'image_1', null, undefined].includes(e.target_handle),
      );
    const wiredTextEdge = [...activeSession.edges]
      .reverse()
      .find(
        (e) =>
          e.target === node.id &&
          nodeMap.get(e.source)?.operation === 'text' &&
          e.target_handle === 'text',
      );

    const effectiveParentId = wiredImageEdge?.source ?? node.parent_node_id ?? null;
    const effectivePrompt =
      (wiredTextEdge ? nodeMap.get(wiredTextEdge.source)?.prompt : undefined) ?? node.prompt;

    if (!effectivePrompt.trim()) {
      set({ errorBanner: `Please enter a prompt inside "${node.label}" before running.` });
      return;
    }

    const modelDesc = models.find((m) => m.id === node.model_id);
    if (effectiveParentId && modelDesc && !modelDesc.requires_source_image) {
      const msg = `${modelDesc.name} is text-to-image only and does not support a wired image input. Select an Img2Img model (SDXL Lightning Img2Img, FLUX.1 Dev Img2Img, or FLUX.1 Kontext [Pro]) or disconnect the image wire.`;
      set({
        errorBanner: msg,
        activeSession: {
          ...activeSession,
          nodes: activeSession.nodes.map((n) =>
            n.id === nodeId ? { ...n, status: 'error', error_message: msg } : n,
          ),
        },
      });
      return;
    }

    set({
      errorBanner: null,
      isGenerating: true,
      generatingNodeIds: [...generatingNodeIds, nodeId],
      activeSession: {
        ...activeSession,
        nodes: activeSession.nodes.map((n) =>
          n.id === nodeId ? { ...n, status: 'running', error_message: null } : n,
        ),
      },
    });

    try {
      const res = await studioApi.generate({
        session_id: activeSession.id,
        node_id: node.id,
        parent_node_id: effectiveParentId,
        model_id: node.model_id,
        operation: node.operation as OperationMode,
        prompt: effectivePrompt.trim(),
        aspect_ratio: (node.aspect_ratio as AspectRatio) || '1:1',
        parameters: node.parameters,
        position: node.position ?? null,
      });
      const [sessions, budget] = await Promise.all([
        studioApi.listSessions(),
        studioApi.getBudget().catch(() => null),
      ]);
      set((state) => ({
        activeSession: res.session,
        sessions,
        budget: budget ?? state.budget,
        generatingNodeIds: state.generatingNodeIds.filter((id) => id !== nodeId),
        isGenerating: state.generatingNodeIds.filter((id) => id !== nodeId).length > 0,
      }));
    } catch (err) {
      const refreshed = await studioApi.getSession(activeSession.id).catch(() => null);
      set((state) => ({
        activeSession: refreshed ?? state.activeSession,
        generatingNodeIds: state.generatingNodeIds.filter((id) => id !== nodeId),
        isGenerating: state.generatingNodeIds.filter((id) => id !== nodeId).length > 0,
        errorBanner: err instanceof Error ? err.message : 'Node execution failed.',
      }));
    }
  },

  deleteCanvasNode: async (nodeId) => {
    const { activeSession } = get();
    if (!activeSession) return;
    // Optimistic node + connected edges removal for instant Delete/Backspace feedback
    const remainingNodes = activeSession.nodes.filter((n) => n.id !== nodeId);
    const remainingEdges = activeSession.edges.filter(
      (e) => e.source !== nodeId && e.target !== nodeId,
    );
    set((state) => ({
      activeSession: {
        ...activeSession,
        nodes: remainingNodes,
        edges: remainingEdges,
        selected_node_id:
          activeSession.selected_node_id === nodeId
            ? remainingNodes[remainingNodes.length - 1]?.id ?? null
            : activeSession.selected_node_id,
      },
      compareNodeIds: state.compareNodeIds.filter((id) => id !== nodeId),
    }));
    try {
      const updated = await studioApi.deleteNode(activeSession.id, nodeId);
      set({ activeSession: updated });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not delete node.' });
    }
  },
}));
