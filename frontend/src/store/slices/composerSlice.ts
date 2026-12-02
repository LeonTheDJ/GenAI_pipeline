import { studioApi } from '../../api/client';
import type { SessionGraph } from '../../types/studio';
import { inferClosestAspectRatio } from '../helpers/aspectRatio';
import type { ComposerSlice, ComposerState, StudioSliceCreator } from '../types';

export const DEFAULT_COMPOSER: ComposerState = {
  prompt: '',
  modelId: 'sana',
  operation: 'generate',
  aspectRatio: '4:5',
  parentNodeId: null,
  parameters: {},
};

async function finalizeSessionMutation(
  set: Parameters<StudioSliceCreator<ComposerSlice>>[0],
  get: Parameters<StudioSliceCreator<ComposerSlice>>[1],
  previousSession: SessionGraph | null,
  nextSession: SessionGraph,
): Promise<void> {
  const [sessions, budget] = await Promise.all([
    studioApi.listSessions(),
    studioApi.getBudget().catch(() => null),
  ]);
  if (previousSession) {
    get().recordHistorySnapshot(previousSession);
  }
  set((state) => ({
    activeSession: nextSession,
    sessions,
    budget: budget ?? state.budget,
    isGenerating: false,
  }));
}

export const createComposerSlice: StudioSliceCreator<ComposerSlice> = (set, get) => ({
  composer: DEFAULT_COMPOSER,

  updateComposer: (patch) =>
    set((state) => {
      const nextComposer = { ...state.composer, ...patch };
      if (patch.modelId) {
        const model = state.models.find((m) => m.id === patch.modelId);
        if (model) {
          if (model.requires_source_image && !nextComposer.parentNodeId) {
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

  prepareIterationFromNode: (parentNode) => {
    const models = get().models;
    const baseAspectRatio = inferClosestAspectRatio(parentNode);
    const defaultModel =
      models.find((m) => m.id === 'flux-2-turbo-edit')?.id ?? 'flux-2-turbo-edit';
    const session = get().activeSession;

    set({
      viewMode: 'studio',
      activeStudioTool: 'none',
      studioToolForceNew: false,
      activeSession: session ? { ...session, selected_node_id: parentNode.id } : session,
      composer: {
        prompt: '',
        modelId: defaultModel,
        operation: 'edit',
        aspectRatio: baseAspectRatio,
        parentNodeId: parentNode.id,
        parameters: {},
      },
    });
    if (session) {
      void studioApi.patchSession(session.id, { selected_node_id: parentNode.id }).catch(() => { });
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
      await finalizeSessionMutation(set, get, activeSession, res.session);
    } catch (err) {
      set({
        isGenerating: false,
        errorBanner: err instanceof Error ? err.message : 'Image generation failed.',
      });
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
      await finalizeSessionMutation(set, get, activeSession, res.session);
    } catch (err) {
      set({
        isGenerating: false,
        errorBanner: err instanceof Error ? err.message : 'Reference upload failed.',
      });
    }
  },
});
