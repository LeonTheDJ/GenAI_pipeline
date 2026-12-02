import { studioApi } from '../../api/client';
import type { AspectRatio, GenerationResponse, OperationMode } from '../../types/studio';
import { reapplyDownstreamNonAiNodes } from '../helpers/downstreamRebake';
import type { NodeExecutionSlice, StudioSliceCreator } from '../types';

async function executeToolAction(
  set: Parameters<StudioSliceCreator<NodeExecutionSlice>>[0],
  get: Parameters<StudioSliceCreator<NodeExecutionSlice>>[1],
  existingNodeId: string | null,
  fallbackError: string,
  request: (sessionId: string) => Promise<GenerationResponse>,
) {
  const { activeSession, generatingNodeIds } = get();
  if (!activeSession) return null;
  set({
    errorBanner: null,
    isGenerating: true,
    generatingNodeIds: existingNodeId ? [...generatingNodeIds, existingNodeId] : generatingNodeIds,
  });
  try {
    const res = await request(activeSession.id);
    const budget = await studioApi.getBudget().catch(() => null);
    get().recordHistorySnapshot(activeSession);
    set((state) => ({
      activeSession: res.session,
      budget: budget ?? state.budget,
      generatingNodeIds: existingNodeId
        ? state.generatingNodeIds.filter((id) => id !== existingNodeId)
        : state.generatingNodeIds,
      isGenerating: false,
    }));
    await reapplyDownstreamNonAiNodes(res.node.id, set, get);
    return res.node;
  } catch (err) {
    set((state) => ({
      generatingNodeIds: existingNodeId
        ? state.generatingNodeIds.filter((id) => id !== existingNodeId)
        : state.generatingNodeIds,
      isGenerating: false,
      errorBanner: err instanceof Error ? err.message : fallbackError,
    }));
    return null;
  }
}

export const createNodeExecutionSlice: StudioSliceCreator<NodeExecutionSlice> = (set, get) => ({
  runRemoveBackground: (sourceNodeId, existingNodeId = null, modelId = 'fal-ai/birefnet') =>
    executeToolAction(set, get, existingNodeId, 'Background removal failed.', (sessionId) =>
      studioApi.removeBackground(sessionId, sourceNodeId, existingNodeId, null, modelId),
    ),

  runUpscaleImage: (
    sourceNodeId,
    targetWidth,
    targetHeight,
    existingNodeId = null,
    modelId = 'fal-ai/esrgan',
  ) =>
    executeToolAction(set, get, existingNodeId, 'Image upscale failed.', (sessionId) =>
      studioApi.upscaleImage(
        sessionId,
        sourceNodeId,
        targetWidth,
        targetHeight,
        existingNodeId,
        null,
        modelId,
      ),
    ),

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
    const effectiveSourceImageUrl =
      (wiredImageEdge ? nodeMap.get(wiredImageEdge.source)?.image_url : undefined) ??
      (effectiveParentId ? nodeMap.get(effectiveParentId)?.image_url : undefined) ??
      node.source_image_url ??
      null;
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

    const preRunSnapshot = structuredClone(activeSession);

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
        source_image_url: effectiveSourceImageUrl,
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
      get().recordHistorySnapshot(preRunSnapshot);
      set((state) => ({
        activeSession: res.session,
        sessions,
        budget: budget ?? state.budget,
        generatingNodeIds: state.generatingNodeIds.filter((id) => id !== nodeId),
        isGenerating: state.generatingNodeIds.filter((id) => id !== nodeId).length > 0,
      }));
      await reapplyDownstreamNonAiNodes(res.node.id, set, get);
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
});
