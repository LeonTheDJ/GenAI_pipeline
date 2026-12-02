import type {
  GenerationNode,
  ModelDescriptor,
  OperationMode,
  SessionGraph,
} from '../../types/studio';
import type { UpdatableNodePatch } from '../types';

const PRIMARY_IMAGE_HANDLES: ReadonlySet<string | null | undefined> = new Set([
  'input',
  'image',
  'image_1',
  'base_image',
  null,
  undefined,
]);

/** Normalizes handle aliases into canonical slot buckets for single-wire enforcement. */
function canonicalSlot(handle?: string | null): 'image_2' | 'mask' | 'text' | 'primary' {
  if (handle === 'image_2' || handle === 'layer_image') return 'image_2';
  if (handle === 'mask') return 'mask';
  if (handle === 'text') return 'text';
  return 'primary';
}

export function isPrimaryImageHandle(handle?: string | null): boolean {
  return PRIMARY_IMAGE_HANDLES.has(handle);
}

export function buildTextPromptPatch(targetNode: GenerationNode, prompt: string): UpdatableNodePatch {
  if (targetNode.operation === 'add_text_styled') {
    return {
      prompt,
      tool_params: { ...(targetNode.tool_params ?? {}), text: prompt },
    };
  }
  return { prompt };
}

export function applyOptimisticConnect(
  session: SessionGraph,
  sourceNode: GenerationNode,
  targetId: string,
  sourceHandle: string | null | undefined,
  resolvedHandle: string,
): SessionGraph {
  const isTextSource = sourceNode.operation === 'text';
  const incomingSlot = canonicalSlot(resolvedHandle);
  const filteredEdges = session.edges.filter(
    (e) => !(e.target === targetId && canonicalSlot(e.target_handle) === incomingSlot),
  );

  const optimisticEdge = {
    id: `edge_${sourceNode.id}_${targetId}_${resolvedHandle}`,
    source: sourceNode.id,
    target: targetId,
    source_handle: sourceHandle ?? null,
    target_handle: resolvedHandle,
    operation: resolvedHandle,
  };

  const primarySlot = isPrimaryImageHandle(resolvedHandle);

  return {
    ...session,
    edges: [...filteredEdges, optimisticEdge],
    nodes: session.nodes.map((n) => {
      if (n.id !== targetId) return n;
      if (!isTextSource && primarySlot) {
        const inputChanged = n.parent_node_id !== sourceNode.id;
        const shouldResetAiOutput =
          inputChanged &&
          (n.operation === 'edit' ||
            n.operation === 'variation' ||
            n.operation === 'remove_bg' ||
            n.operation === 'upscale');
        return {
          ...n,
          parent_node_id: sourceNode.id,
          source_image_url: sourceNode.image_url ?? n.source_image_url,
          status: shouldResetAiOutput ? 'draft' : n.status,
          image_url: shouldResetAiOutput ? null : n.image_url,
          remote_image_url: shouldResetAiOutput ? null : n.remote_image_url,
          mask_url: shouldResetAiOutput ? null : n.mask_url,
        };
      }
      return n;
    }),
  };
}

export function applyOptimisticDisconnect(session: SessionGraph, edgeId: string): SessionGraph {
  const removed = session.edges.find((e) => e.id === edgeId);
  const isImageHandle = removed ? isPrimaryImageHandle(removed.target_handle) : false;

  return {
    ...session,
    edges: session.edges.filter((e) => e.id !== edgeId),
    nodes:
      removed && isImageHandle
        ? session.nodes.map((n) =>
            n.id === removed.target && n.parent_node_id === removed.source
              ? { ...n, parent_node_id: null, source_image_url: null }
              : n,
          )
        : session.nodes,
  };
}

/** Applies a local node patch and propagates text prompt changes to downstream text-wired nodes. */
export function applyLocalNodePatch(
  session: SessionGraph,
  models: ModelDescriptor[],
  nodeId: string,
  patch: UpdatableNodePatch,
): SessionGraph {
  const sourceNode = session.nodes.find((n) => n.id === nodeId);
  const isTextPromptUpdate = sourceNode?.operation === 'text' && typeof patch.prompt === 'string';
  const downstreamTextTargets = isTextPromptUpdate
    ? new Set(
        session.edges
          .filter((e) => e.source === nodeId && e.target_handle === 'text')
          .map((e) => e.target),
      )
    : new Set<string>();

  const updatedNodes = session.nodes.map((node) => {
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
      return { ...node, ...buildTextPromptPatch(node, nextPrompt) };
    }

    return node;
  });

  return {
    ...session,
    nodes: updatedNodes,
  };
}
