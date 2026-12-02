import { studioApi } from '../../api/client';
import { resolveNodeInputs } from '../../nodes/useResolvedNodeInputs';
import type {
  AddTextStyledParams,
  BlendParams,
  BlurParams,
  ColorCorrectParams,
  GenerationNode,
  NodeOperation,
  SessionGraph,
  TransformParams,
} from '../../types/studio';
import {
  DEFAULT_ADD_TEXT_STYLED,
  DEFAULT_BLEND,
  DEFAULT_BLUR,
  DEFAULT_COLOR_CORRECT,
  DEFAULT_TRANSFORM,
  renderAddTextStyled,
  renderBlendImages,
  renderBlur,
  renderColorCorrect,
  renderTransform,
} from '../../utils/imageProcessing';
import type { StudioStore } from '../types';

const CLIENT_TOOL_OPERATIONS = new Set<NodeOperation>([
  'add_text_styled',
  'color_correct',
  'blur',
  'transform',
  'blend',
]);

export function isClientToolOperation(operation: NodeOperation): boolean {
  return CLIENT_TOOL_OPERATIONS.has(operation);
}

function buildChildrenMap(session: SessionGraph): Map<string, Set<string>> {
  const children = new Map<string, Set<string>>();
  const addLink = (source: string | null | undefined, target: string) => {
    if (!source || source === target) return;
    let bucket = children.get(source);
    if (!bucket) {
      bucket = new Set<string>();
      children.set(source, bucket);
    }
    bucket.add(target);
  };

  for (const edge of session.edges) {
    addLink(edge.source, edge.target);
  }
  for (const node of session.nodes) {
    addLink(node.parent_node_id, node.id);
  }
  return children;
}

function sortClientSubgraph(
  reachable: Set<string>,
  childrenMap: Map<string, Set<string>>,
): string[] {
  if (reachable.size === 0) return [];

  const inDegree = new Map<string, number>();
  const subgraphChildren = new Map<string, string[]>();
  for (const id of reachable) {
    inDegree.set(id, 0);
    subgraphChildren.set(id, []);
  }

  for (const id of reachable) {
    for (const childId of childrenMap.get(id) ?? []) {
      if (!reachable.has(childId)) continue;
      subgraphChildren.get(id)!.push(childId);
      inDegree.set(childId, (inDegree.get(childId) ?? 0) + 1);
    }
  }

  const ready: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) ready.push(id);
  }

  const ordered: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift()!;
    ordered.push(id);
    for (const childId of subgraphChildren.get(id) ?? []) {
      const nextDeg = (inDegree.get(childId) ?? 1) - 1;
      inDegree.set(childId, nextDeg);
      if (nextDeg === 0) {
        ready.push(childId);
      }
    }
  }

  return ordered;
}

/**
 * Collects all downstream non-AI client tool nodes reachable from `rootNodeId`
 * without traversing through AI nodes, sorted in topological execution order.
 */
function collectTopologicalClientSubgraph(session: SessionGraph, rootNodeId: string): string[] {
  const nodeMap = new Map(session.nodes.map((n) => [n.id, n]));
  const childrenMap = buildChildrenMap(session);

  const reachable = new Set<string>();
  const queue: string[] = Array.from(childrenMap.get(rootNodeId) ?? []);

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (reachable.has(currentId) || currentId === rootNodeId) continue;
    const node = nodeMap.get(currentId);
    if (!node || !isClientToolOperation(node.operation)) continue;

    reachable.add(currentId);
    for (const nextId of childrenMap.get(currentId) ?? []) {
      if (!reachable.has(nextId)) {
        queue.push(nextId);
      }
    }
  }

  return sortClientSubgraph(reachable, childrenMap);
}

/**
 * Collects all non-AI client tool nodes in the session, sorted in topological
 * execution order so upstream non-AI effects are baked before downstream ones.
 */
function collectAllTopologicalClientNodes(session: SessionGraph): string[] {
  const childrenMap = buildChildrenMap(session);
  const reachable = new Set<string>(
    session.nodes.filter((n) => isClientToolOperation(n.operation)).map((n) => n.id),
  );
  return sortClientSubgraph(reachable, childrenMap);
}

async function renderClientNodeOutput(
  session: SessionGraph,
  node: GenerationNode,
): Promise<string | null> {
  const { primaryUpstream, primaryUrl, layerUrl, maskUrl, textUpstream } = resolveNodeInputs(
    session,
    node,
  );
  if (!primaryUrl) return null;

  switch (node.operation) {
    case 'add_text_styled': {
      const params: AddTextStyledParams = {
        ...DEFAULT_ADD_TEXT_STYLED,
        ...(node.tool_params as Partial<AddTextStyledParams>),
      };
      const effectiveText = textUpstream?.prompt ?? params.text;
      return renderAddTextStyled(primaryUrl, { ...params, text: effectiveText });
    }
    case 'color_correct': {
      const params: ColorCorrectParams = {
        ...DEFAULT_COLOR_CORRECT,
        ...(node.tool_params as Partial<ColorCorrectParams>),
      };
      return renderColorCorrect(primaryUrl, params, maskUrl);
    }
    case 'blur': {
      const params: BlurParams = {
        ...DEFAULT_BLUR,
        ...(node.tool_params as Partial<BlurParams>),
      };
      return renderBlur(primaryUrl, params, maskUrl);
    }
    case 'transform': {
      const params: TransformParams = {
        ...DEFAULT_TRANSFORM,
        ...(node.tool_params as Partial<TransformParams>),
      };
      const width = primaryUpstream?.width || node.width || 1024;
      const height = primaryUpstream?.height || node.height || 1024;
      return renderTransform(primaryUrl, params, width, height);
    }
    case 'blend': {
      if (!layerUrl) return null;
      const params: BlendParams = {
        ...DEFAULT_BLEND,
        ...(node.tool_params as Partial<BlendParams>),
      };
      return renderBlendImages(primaryUrl, layerUrl, params, maskUrl);
    }
    default:
      return null;
  }
}

async function rebakeClientNodes(
  orderedIds: string[],
  set: (partial: Partial<StudioStore>) => void,
  get: () => StudioStore,
): Promise<void> {
  if (orderedIds.length === 0) return;

  for (const targetId of orderedIds) {
    const currentSession = get().activeSession;
    if (!currentSession) break;

    const targetNode = currentSession.nodes.find((n) => n.id === targetId);
    if (!targetNode) continue;

    try {
      const bakedDataUrl = await renderClientNodeOutput(currentSession, targetNode);
      if (!bakedDataUrl || !bakedDataUrl.startsWith('data:image/')) continue;

      const res = await studioApi.updateNode(currentSession.id, targetNode.id, {
        tool_params: targetNode.tool_params,
        baked_image_data_url: bakedDataUrl,
      });
      set({ activeSession: res.session });
    } catch {
      // Continue updating remaining independent branches if one node fails
    }
  }
}

/**
 * Re-applies and rebakes all downstream non-AI client tool nodes that depend on
 * `rootNodeId` (or its non-AI children), stopping before any AI generation/tool nodes.
 */
export async function reapplyDownstreamNonAiNodes(
  rootNodeId: string,
  set: (partial: Partial<StudioStore>) => void,
  get: () => StudioStore,
): Promise<void> {
  const initialSession = get().activeSession;
  if (!initialSession) return;

  const orderedIds = collectTopologicalClientSubgraph(initialSession, rootNodeId);
  await rebakeClientNodes(orderedIds, set, get);
}

/**
 * Re-applies and rebakes all non-AI client tool nodes in the active session
 * without re-running any AI generation or image edit nodes.
 */
export async function reapplyAllNonAiNodes(
  set: (partial: Partial<StudioStore>) => void,
  get: () => StudioStore,
): Promise<void> {
  const initialSession = get().activeSession;
  if (!initialSession) return;

  const orderedIds = collectAllTopologicalClientNodes(initialSession);
  await rebakeClientNodes(orderedIds, set, get);
}
