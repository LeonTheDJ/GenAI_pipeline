import { create } from 'zustand';
import { getStoredCustomKey, setStoredCustomKey, studioApi } from '../api/client';
import type {
  AdvancedParametersInput,
  AspectRatio,
  GenerationNode,
  KeyStatusResponse,
  ModelDescriptor,
  NodePosition,
  OperationMode,
  SessionGraph,
  SessionSummary,
  ViewMode,
} from '../types/studio';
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
  isGenerating: boolean;
  generatingNodeIds: string[];
  errorBanner: string | null;

  viewMode: ViewMode;
  keyStatus: KeyStatusResponse | null;
  customApiKey: string;
  isApiKeyModalOpen: boolean;
  isCompareModalOpen: boolean;
  compareNodeIds: string[];

  models: ModelDescriptor[];
  sessions: SessionSummary[];
  activeSession: SessionGraph | null;
  composer: ComposerState;

  initialize: () => Promise<void>;
  refreshKeyStatus: () => Promise<void>;
  saveCustomApiKey: (key: string) => Promise<void>;
  setViewMode: (mode: ViewMode) => void;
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

  // Node Canvas actions
  addCanvasDraftNode: (parentNodeId?: string | null, presetMode?: OperationMode) => Promise<void>;
  updateLocalNodeData: (
    nodeId: string,
    patch: Partial<Pick<GenerationNode, 'prompt' | 'model_id' | 'operation' | 'aspect_ratio' | 'parameters'>>,
  ) => void;
  persistNodePatch: (nodeId: string) => Promise<void>;
  updateNodePositionLocal: (nodeId: string, position: NodePosition) => void;
  persistNodePositions: (positions: Record<string, NodePosition>) => Promise<void>;
  autoLayoutCanvas: () => Promise<void>;
  runCanvasNode: (nodeId: string) => Promise<void>;
  deleteCanvasNode: (nodeId: string) => Promise<void>;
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
  isGenerating: false,
  generatingNodeIds: [],
  errorBanner: null,

  viewMode: 'studio',
  keyStatus: null,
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
      const [keyStatus, models, sessions] = await Promise.all([
        studioApi.getConfig(),
        studioApi.listModels(),
        studioApi.listSessions(),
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

  saveCustomApiKey: async (key: string) => {
    const trimmed = key.trim();
    setStoredCustomKey(trimmed);
    set({ customApiKey: trimmed, errorBanner: null });
    const keyStatus = await studioApi.getConfig();
    set({ keyStatus });
  },

  setViewMode: (mode) => set({ viewMode: mode }),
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
    set({ activeSession: { ...session, selected_node_id: nodeId } });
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

  prepareIterationFromNode: (parentNode, mode) => {
    const models = get().models;
    if (mode === 'edit') {
      const editModel =
        models.find((m) => m.id === 'flux-kontext')?.id ??
        models.find((m) => m.id === 'fast-lightning-img2img')?.id ??
        'flux-kontext';
      set({
        viewMode: 'studio',
        composer: {
          prompt: '',
          modelId: editModel,
          operation: 'edit',
          aspectRatio: (parentNode.aspect_ratio as AspectRatio) || '4:5',
          parentNodeId: parentNode.id,
          parameters: {},
        },
      });
    } else if (mode === 'variation') {
      const varModel =
        models.find((m) => m.id === 'fast-lightning-img2img')?.id ??
        models.find((m) => m.id === 'flux-dev-img2img')?.id ??
        'fast-lightning-img2img';
      set({
        viewMode: 'studio',
        composer: {
          prompt: parentNode.operation === 'upload' ? '' : parentNode.prompt,
          modelId: varModel,
          operation: 'variation',
          aspectRatio: (parentNode.aspect_ratio as AspectRatio) || '4:5',
          parentNodeId: parentNode.id,
          parameters: { strength: 0.75 },
        },
      });
    } else {
      // Restyle prompt in another text-to-image model while preserving lineage edge
      const restyleModel =
        parentNode.model_id === 'recraft-v3' ? 'imagen-4' : 'recraft-v3';
      set({
        viewMode: 'studio',
        composer: {
          prompt: parentNode.operation === 'upload' ? '' : parentNode.prompt,
          modelId: restyleModel,
          operation: 'generate',
          aspectRatio: (parentNode.aspect_ratio as AspectRatio) || '4:5',
          parentNodeId: parentNode.id,
          parameters: {},
        },
      });
    }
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
    const { composer, activeSession, isGenerating } = get();
    if (isGenerating) return;
    if (!composer.prompt.trim()) {
      set({ errorBanner: 'Please enter a prompt or edit instruction before generating.' });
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
      const sessions = await studioApi.listSessions();
      set({
        activeSession: res.session,
        sessions,
        isGenerating: false,
      });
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
      const sessions = await studioApi.listSessions();
      set({
        activeSession: res.session,
        sessions,
        isGenerating: false,
      });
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

    let operation: OperationMode = presetMode ?? (parent?.image_url ? 'variation' : 'generate');
    let modelId = 'sana';

    if (operation === 'edit') {
      modelId = 'flux-kontext';
    } else if (operation === 'variation') {
      modelId = 'fast-lightning-img2img';
    } else {
      modelId = models.find((m) => m.id === 'flux-schnell')?.id ?? 'sana';
    }

    const initialPrompt =
      operation === 'variation' && parent && parent.operation !== 'upload'
        ? parent.prompt
        : '';

    try {
      const res = await studioApi.createDraftNode(activeSession.id, {
        parent_node_id: parentNodeId,
        model_id: modelId,
        operation,
        prompt: initialPrompt,
        aspect_ratio: ((parent?.aspect_ratio as AspectRatio) || '4:5') as AspectRatio,
        parameters: operation === 'variation' ? { strength: 0.75 } : {},
      });
      set({ activeSession: res.session, errorBanner: null });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not create node.' });
    }
  },

  updateLocalNodeData: (nodeId, patch) =>
    set((state) => {
      if (!state.activeSession) return state;
      const models = state.models;
      const updatedNodes = state.activeSession.nodes.map((node) => {
        if (node.id !== nodeId) return node;
        const next = { ...node, ...patch };
        if (patch.model_id) {
          const desc = models.find((m) => m.id === patch.model_id);
          if (desc) {
            next.model_name = desc.name;
            next.provider = desc.provider;
            next.cost_tier = desc.cost_tier;
            next.estimated_cost_eur = desc.estimated_cost_eur;
            if (
              !desc.supported_operations.includes(next.operation as OperationMode) &&
              desc.supported_operations.length > 0
            ) {
              next.operation = desc.supported_operations[0];
            }
          }
        }
        return next;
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
    if (!node || node.operation === 'upload') return;
    try {
      await studioApi.updateNode(activeSession.id, nodeId, {
        model_id: node.model_id,
        operation: node.operation as OperationMode,
        prompt: node.prompt,
        aspect_ratio: (node.aspect_ratio as AspectRatio) || '1:1',
        parameters: node.parameters,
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
    const { activeSession, generatingNodeIds } = get();
    if (!activeSession || generatingNodeIds.includes(nodeId)) return;
    const node = activeSession.nodes.find((n) => n.id === nodeId);
    if (!node || node.operation === 'upload') return;

    if (!node.prompt.trim()) {
      set({ errorBanner: `Please enter a prompt inside "${node.label}" before running.` });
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
        parent_node_id: node.parent_node_id ?? null,
        model_id: node.model_id,
        operation: node.operation as OperationMode,
        prompt: node.prompt.trim(),
        aspect_ratio: (node.aspect_ratio as AspectRatio) || '1:1',
        parameters: node.parameters,
        position: node.position ?? null,
      });
      const sessions = await studioApi.listSessions();
      set((state) => ({
        activeSession: res.session,
        sessions,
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
    try {
      const updated = await studioApi.deleteNode(activeSession.id, nodeId);
      set((state) => ({
        activeSession: updated,
        compareNodeIds: state.compareNodeIds.filter((id) => id !== nodeId),
      }));
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not delete node.' });
    }
  },
}));
