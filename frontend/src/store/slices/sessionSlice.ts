import { studioApi } from '../../api/client';
import type { AspectRatio, OperationMode } from '../../types/studio';
import { resolveStudioToolForSession } from '../helpers/studioTool';
import type { SessionSlice, StudioSliceCreator } from '../types';
import { DEFAULT_COMPOSER } from './composerSlice';

export const createSessionSlice: StudioSliceCreator<SessionSlice> = (set, get) => ({
  models: [],
  sessions: [],
  activeSession: null,

  selectSession: async (sessionId) => {
    try {
      const session = await studioApi.getSession(sessionId);
      set({
        activeSession: session,
        compareNodeIds: [],
        composer: { ...get().composer, parentNodeId: null, operation: 'generate' },
      });
      get().clearHistory();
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
      get().clearHistory();
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not create session.' });
    }
  },

  selectNode: (nodeId) => {
    const session = get().activeSession;
    if (!session) return;
    const selectedNode = nodeId ? session.nodes.find((n) => n.id === nodeId) : undefined;
    const isComposerStep =
      selectedNode &&
      (selectedNode.operation === 'generate' ||
        selectedNode.operation === 'edit' ||
        selectedNode.operation === 'variation');

    set((state) => ({
      activeSession: { ...session, selected_node_id: nodeId },
      activeStudioTool: resolveStudioToolForSession(session, nodeId),
      studioToolForceNew: false,
      ...(isComposerStep
        ? {
            composer: {
              ...state.composer,
              prompt: selectedNode.prompt ?? '',
              modelId: selectedNode.model_id || state.composer.modelId,
              operation: selectedNode.operation as OperationMode,
              aspectRatio: (selectedNode.aspect_ratio as AspectRatio) || state.composer.aspectRatio,
              parentNodeId:
                selectedNode.operation === 'generate'
                  ? null
                  : (selectedNode.parent_node_id ?? null),
              parameters: selectedNode.parameters ?? {},
            },
          }
        : {
            composer: {
              ...state.composer,
              parentNodeId: null,
              operation: 'generate',
            },
          }),
    }));
    if (nodeId) {
      void studioApi.patchSession(session.id, { selected_node_id: nodeId }).catch(() => { });
    }
  },
});
