import { studioApi } from '../../api/client';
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
    set({
      activeSession: { ...session, selected_node_id: nodeId },
      activeStudioTool: resolveStudioToolForSession(session, nodeId),
      studioToolForceNew: false,
    });
    if (nodeId) {
      void studioApi.patchSession(session.id, { selected_node_id: nodeId }).catch(() => { });
    }
  },
});
