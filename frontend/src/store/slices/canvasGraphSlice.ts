import { studioApi } from '../../api/client';
import { getNodeDefinition } from '../../nodes/registry';
import type { AspectRatio, OperationMode } from '../../types/studio';
import { computeDagrePositions } from '../../utils/layoutGraph';
import {
  isClientToolOperation,
  reapplyDownstreamNonAiNodes,
} from '../helpers/downstreamRebake';
import {
  applyLocalNodePatch,
  applyOptimisticConnect,
  applyOptimisticDisconnect,
  buildTextPromptPatch,
} from '../helpers/graphMutations';
import type { CanvasGraphSlice, StudioSliceCreator } from '../types';

function resolveDraftTargetHandle(
  isTextParent: boolean,
  parentNodeId: string | null | undefined,
): string | undefined {
  if (isTextParent) return 'text';
  if (parentNodeId) return 'image';
  return undefined;
}

export const createCanvasGraphSlice: StudioSliceCreator<CanvasGraphSlice> = (set, get) => ({
  addCanvasDraftNode: async (parentNodeId = null, presetMode, position = null) => {
    const { activeSession, models } = get();
    if (!activeSession) return;

    const parent = parentNodeId
      ? activeSession.nodes.find((n) => n.id === parentNodeId) ?? null
      : null;

    const isTextParent = parent?.operation === 'text';
    const hasImageParent = Boolean(parent?.image_url) && !isTextParent;
    let operation: OperationMode = presetMode ?? (hasImageParent ? 'edit' : 'generate');
    if (operation === 'variation') {
      operation = 'edit';
    }

    const modelId =
      operation === 'edit'
        ? models.find((m) => m.id === 'flux-2-turbo-edit')?.id ?? 'flux-2-turbo-edit'
        : models.find((m) => m.id === 'flux-schnell')?.id ?? 'sana';

    try {
      const res = await studioApi.createDraftNode(activeSession.id, {
        parent_node_id: parentNodeId,
        source_handle: isTextParent ? 'text' : undefined,
        target_handle: resolveDraftTargetHandle(isTextParent, parentNodeId),
        model_id: modelId,
        operation,
        prompt: isTextParent ? parent.prompt : '',
        aspect_ratio: ((parent?.aspect_ratio as AspectRatio) || '4:5') as AspectRatio,
        parameters: {},
        position,
      });
      get().recordHistorySnapshot();
      set({ activeSession: res.session, errorBanner: null });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not create node.' });
    }
  },

  addModularNode: async (operation, opts = {}) => {
    const { activeSession } = get();
    if (!activeSession) return null;

    const defaultParams = opts.toolParams ?? getNodeDefinition(operation).getDefaultToolParams();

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
      get().recordHistorySnapshot();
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
    if (!sourceNodeObj || !targetNodeObj) return;

    const existingSlots = new Set(
      activeSession.edges
        .filter((e) => e.target === targetId && e.target_handle)
        .map((e) => e.target_handle as string),
    );

    const resolution = getNodeDefinition(targetNodeObj.operation).resolveConnectTargetHandle(
      targetHandle,
      sourceNodeObj.operation,
      existingSlots,
    );
    if (!resolution.handle) {
      if (resolution.error) set({ errorBanner: resolution.error });
      return;
    }

    const resolvedHandle = resolution.handle;
    get().recordHistorySnapshot();
    set({
      activeSession: applyOptimisticConnect(
        activeSession,
        sourceNodeObj,
        targetId,
        sourceHandle,
        resolvedHandle,
      ),
    });

    try {
      const updated = await studioApi.connectEdge(activeSession.id, {
        source: sourceId,
        target: targetId,
        source_handle: sourceHandle ?? null,
        target_handle: resolvedHandle,
        operation: resolvedHandle,
      });
      const sourceNode = updated.nodes.find((n) => n.id === sourceId);
      const targetNode = updated.nodes.find((n) => n.id === targetId);
      if (sourceNode?.operation === 'text' && targetNode) {
        set({ activeSession: updated });
        get().updateLocalNodeData(targetId, buildTextPromptPatch(targetNode, sourceNode.prompt));
        await get().persistNodePatch(targetId);
      } else {
        set({ activeSession: updated });
        if (targetNode && isClientToolOperation(targetNode.operation) && sourceNode) {
          await reapplyDownstreamNonAiNodes(sourceNode.id, set, get);
        }
      }
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not connect nodes.' });
    }
  },

  disconnectCanvasEdge: async (edgeId) => {
    const { activeSession } = get();
    if (!activeSession || !activeSession.edges.some((e) => e.id === edgeId)) return;
    get().recordHistorySnapshot();
    set({ activeSession: applyOptimisticDisconnect(activeSession, edgeId) });
    try {
      const updated = await studioApi.disconnectEdge(activeSession.id, edgeId);
      set({ activeSession: updated });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not remove connection.' });
    }
  },

  updateToolNodeParams: async (nodeId, toolParams, bakedImageDataUrl = null) => {
    const { activeSession } = get();
    if (!activeSession) return;
    get().updateLocalNodeData(nodeId, { tool_params: toolParams });
    get().recordHistorySnapshot();
    try {
      const res = await studioApi.updateNode(activeSession.id, nodeId, {
        tool_params: toolParams,
        baked_image_data_url: bakedImageDataUrl,
      });
      set({ activeSession: res.session });
      if (bakedImageDataUrl) {
        await reapplyDownstreamNonAiNodes(nodeId, set, get);
      }
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not save tool parameters.' });
    }
  },

  updateLocalNodeData: (nodeId, patch) => {
    get().capturePendingEditSnapshot();
    set((state) => {
      if (!state.activeSession) return state;
      return {
        activeSession: applyLocalNodePatch(state.activeSession, state.models, nodeId, patch),
      };
    });
  },

  persistNodePatch: async (nodeId) => {
    const { activeSession, pendingEditSnapshot } = get();
    if (!activeSession) return;
    if (pendingEditSnapshot) {
      get().recordHistorySnapshot();
    }
    const node = activeSession.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    try {
      if (node.operation === 'upload') {
        await studioApi.updateNode(activeSession.id, nodeId, {
          label: node.label,
          is_favorite: Boolean(node.is_favorite),
        });
        return;
      }
      const res = await studioApi.updateNode(activeSession.id, nodeId, {
        label: node.label,
        is_favorite: Boolean(node.is_favorite),
        model_id: node.model_id,
        operation: node.operation,
        prompt: node.prompt,
        aspect_ratio: (node.aspect_ratio as AspectRatio) || '1:1',
        parameters: node.parameters,
        tool_params: node.tool_params,
      });
      if (node.operation === 'text') {
        set({ activeSession: res.session });
        await reapplyDownstreamNonAiNodes(nodeId, set, get);
      }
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

  autoLayoutCanvas: async (measuredDimensions) => {
    const { activeSession } = get();
    if (!activeSession || activeSession.nodes.length === 0) return;
    get().recordHistorySnapshot();
    const positions = computeDagrePositions(
      activeSession.nodes,
      activeSession.edges,
      measuredDimensions,
    );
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

  deleteCanvasNode: async (nodeId) => {
    await get().deleteCanvasNodes([nodeId]);
  },

  deleteCanvasNodes: async (nodeIds) => {
    const { activeSession } = get();
    if (!activeSession || nodeIds.length === 0) return;
    const idSet = new Set(nodeIds);
    get().recordHistorySnapshot();
    const remainingNodes = activeSession.nodes.filter((n) => !idSet.has(n.id));
    const remainingEdges = activeSession.edges.filter(
      (e) => !idSet.has(e.source) && !idSet.has(e.target),
    );
    set((state) => ({
      activeSession: {
        ...activeSession,
        nodes: remainingNodes,
        edges: remainingEdges,
        selected_node_id:
          activeSession.selected_node_id && idSet.has(activeSession.selected_node_id)
            ? null
            : activeSession.selected_node_id,
      },
      compareNodeIds: state.compareNodeIds.filter((id) => !idSet.has(id)),
    }));
    try {
      let latestSession = activeSession;
      for (const nodeId of idSet) {
        latestSession = await studioApi.deleteNode(activeSession.id, nodeId);
      }
      set({ activeSession: latestSession });
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : 'Could not delete node.' });
    }
  },
});
