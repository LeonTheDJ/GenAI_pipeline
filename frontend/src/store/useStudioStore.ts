import { create } from 'zustand';
import { createCanvasGraphSlice } from './slices/canvasGraphSlice';
import { createComposerSlice } from './slices/composerSlice';
import { createHistorySlice } from './slices/historySlice';
import { createNodeExecutionSlice } from './slices/nodeExecutionSlice';
import { createSessionSlice } from './slices/sessionSlice';
import { createWorkspaceSlice } from './slices/workspaceSlice';
import type { StudioStore } from './types';

export type { ComposerState, StudioStore } from './types';

export const useStudioStore = create<StudioStore>()((...args) => ({
  ...createWorkspaceSlice(...args),
  ...createSessionSlice(...args),
  ...createComposerSlice(...args),
  ...createCanvasGraphSlice(...args),
  ...createNodeExecutionSlice(...args),
  ...createHistorySlice(...args),
}));
