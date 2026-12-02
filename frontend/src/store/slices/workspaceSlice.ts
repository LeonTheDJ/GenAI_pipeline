import { getStoredCustomKey, setStoredCustomKey, studioApi } from '../../api/client';
import { getNodeDefinition } from '../../nodes/registry';
import type { StudioToolPanel } from '../../types/studio';
import { clearImageCache } from '../../utils/imageProcessing';
import { reapplyAllNonAiNodes } from '../helpers/downstreamRebake';
import type { StudioSliceCreator, WorkspaceSlice } from '../types';

export const createWorkspaceSlice: StudioSliceCreator<WorkspaceSlice> = (set, get) => ({
  initialized: false,
  loadingInit: false,
  isRefreshingUi: false,
  uiRefreshNonce: 0,
  isGenerating: false,
  generatingNodeIds: [],
  errorBanner: null,

  viewMode: 'studio',
  activeStudioTool: 'none',
  studioToolForceNew: false,
  keyStatus: null,
  budget: null,
  customApiKey: getStoredCustomKey(),
  isApiKeyModalOpen: false,
  isCompareModalOpen: false,
  compareNodeIds: [],
  previewModalImage: null,
  pendingDeleteNodeId: null,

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

      const activeSession = sessions.length > 0 ? await studioApi.getSession(sessions[0].id) : null;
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
      let freshSession = targetSessionId ? await studioApi.getSession(targetSessionId) : null;

      let nextStudioTool: StudioToolPanel = 'none';
      if (freshSession) {
        if (preservedSelectedId && freshSession.nodes.some((n) => n.id === preservedSelectedId)) {
          freshSession = { ...freshSession, selected_node_id: preservedSelectedId };
        }
        const activeNode = freshSession.nodes.find((n) => n.id === freshSession?.selected_node_id);
        if (activeNode && getNodeDefinition(activeNode.operation).isStudioTool) {
          nextStudioTool = activeNode.operation as StudioToolPanel;
        }
      }

      set((state) => ({
        keyStatus,
        models,
        sessions,
        budget: budget ?? state.budget,
        activeSession: freshSession,
        activeStudioTool: nextStudioTool,
        studioToolForceNew: false,
      }));

      if (freshSession) {
        await reapplyAllNonAiNodes(set, get);
        if (preservedSelectedId) {
          set((state) => {
            if (
              state.activeSession &&
              state.activeSession.selected_node_id !== preservedSelectedId &&
              state.activeSession.nodes.some((n) => n.id === preservedSelectedId)
            ) {
              return {
                activeSession: { ...state.activeSession, selected_node_id: preservedSelectedId },
              };
            }
            return {};
          });
        }
      }

      set((state) => ({
        isRefreshingUi: false,
        uiRefreshNonce: state.uiRefreshNonce + 1,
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
  setActiveStudioTool: (tool, forceNew = false) =>
    set({ activeStudioTool: tool, studioToolForceNew: forceNew }),
  setApiKeyModalOpen: (open) => set({ isApiKeyModalOpen: open }),
  setCompareModalOpen: (open) => set({ isCompareModalOpen: open }),
  setPreviewModalImage: (preview) => set({ previewModalImage: preview }),
  setPendingDeleteNodeId: (nodeId) => set({ pendingDeleteNodeId: nodeId }),

  toggleCompareNode: (nodeId) =>
    set((state) => {
      if (state.compareNodeIds.includes(nodeId)) {
        return { compareNodeIds: state.compareNodeIds.filter((id) => id !== nodeId) };
      }
      return { compareNodeIds: [...state.compareNodeIds, nodeId].slice(-3) };
    }),

  clearError: () => set({ errorBanner: null }),
});
