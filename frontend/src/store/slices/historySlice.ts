import { studioApi } from '../../api/client';
import type { SessionGraph } from '../../types/studio';
import { resolveStudioToolForSession } from '../helpers/studioTool';
import type { HistorySlice, StudioSliceCreator } from '../types';

const MAX_HISTORY_STEPS = 50;

function cloneSession(session: SessionGraph): SessionGraph {
  return structuredClone(session);
}

async function applyHistorySnapshot(
  set: Parameters<StudioSliceCreator<HistorySlice>>[0],
  get: Parameters<StudioSliceCreator<HistorySlice>>[1],
  targetSnapshot: SessionGraph,
  nextPast: SessionGraph[],
  nextFuture: SessionGraph[],
  fallbackError: string,
): Promise<void> {
  const validCompareIds = get().compareNodeIds.filter((id) =>
    targetSnapshot.nodes.some((n) => n.id === id),
  );

  set({
    activeSession: targetSnapshot,
    historyPast: nextPast,
    historyFuture: nextFuture,
    pendingEditSnapshot: null,
    isRestoringHistory: true,
    compareNodeIds: validCompareIds,
    activeStudioTool: resolveStudioToolForSession(targetSnapshot),
    errorBanner: null,
  });

  try {
    const persisted = await studioApi.restoreSession(targetSnapshot.id, {
      nodes: targetSnapshot.nodes,
      edges: targetSnapshot.edges,
      selected_node_id: targetSnapshot.selected_node_id,
    });
    set({ activeSession: persisted, isRestoringHistory: false });
  } catch (err) {
    set({
      isRestoringHistory: false,
      errorBanner: err instanceof Error ? err.message : fallbackError,
    });
  }
}

export const createHistorySlice: StudioSliceCreator<HistorySlice> = (set, get) => ({
  historyPast: [],
  historyFuture: [],
  pendingEditSnapshot: null,
  isRestoringHistory: false,

  capturePendingEditSnapshot: () => {
    const { activeSession, pendingEditSnapshot, isRestoringHistory } = get();
    if (!activeSession || pendingEditSnapshot || isRestoringHistory) return;
    set({ pendingEditSnapshot: cloneSession(activeSession) });
  },

  recordHistorySnapshot: (explicitSnapshot) => {
    const { activeSession, pendingEditSnapshot, historyPast, isRestoringHistory } = get();
    if (isRestoringHistory) return;
    const source = explicitSnapshot ?? pendingEditSnapshot ?? activeSession;
    if (!source) {
      if (pendingEditSnapshot) set({ pendingEditSnapshot: null });
      return;
    }

    const cloned = cloneSession(source);
    const nextPast = [...historyPast, cloned].slice(-MAX_HISTORY_STEPS);
    set({
      historyPast: nextPast,
      historyFuture: [],
      pendingEditSnapshot: null,
    });
  },

  clearHistory: () =>
    set({
      historyPast: [],
      historyFuture: [],
      pendingEditSnapshot: null,
    }),

  undo: async () => {
    const state = get();
    if (state.isRestoringHistory || !state.activeSession) return;

    let past = state.historyPast;
    if (state.pendingEditSnapshot) {
      past = [...past, cloneSession(state.pendingEditSnapshot)].slice(-MAX_HISTORY_STEPS);
    }
    if (past.length === 0) return;

    const targetSnapshot = cloneSession(past[past.length - 1]);
    const nextPast = past.slice(0, -1);
    const nextFuture = [cloneSession(state.activeSession), ...state.historyFuture].slice(
      0,
      MAX_HISTORY_STEPS,
    );

    await applyHistorySnapshot(
      set,
      get,
      targetSnapshot,
      nextPast,
      nextFuture,
      'Could not undo change.',
    );
  },

  redo: async () => {
    const state = get();
    if (state.isRestoringHistory || !state.activeSession) return;
    if (state.historyFuture.length === 0) return;

    const targetSnapshot = cloneSession(state.historyFuture[0]);
    const nextFuture = state.historyFuture.slice(1);
    const nextPast = [...state.historyPast, cloneSession(state.activeSession)].slice(
      -MAX_HISTORY_STEPS,
    );

    await applyHistorySnapshot(
      set,
      get,
      targetSnapshot,
      nextPast,
      nextFuture,
      'Could not redo change.',
    );
  },
});
