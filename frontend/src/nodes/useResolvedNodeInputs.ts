import { useStudioStore } from '../store/useStudioStore';
import type { GenerationNode, LineageEdge, SessionGraph } from '../types/studio';

export interface ResolvedNodeInputs {
  incomingEdges: LineageEdge[];
  primaryUpstream: GenerationNode | null;
  primaryUrl: string | null;
  layerUpstream: GenerationNode | null;
  layerUrl: string | null;
  maskUpstream: GenerationNode | null;
  maskUrl: string | null;
  textUpstream: GenerationNode | null;
}

const PRIMARY_HANDLES: ReadonlyArray<string | null | undefined> = [
  'input',
  'image_1',
  'image',
  'base_image',
  null,
  undefined,
];

export function resolveNodeInputs(
  session: Pick<SessionGraph, 'nodes' | 'edges'> | null | undefined,
  record: GenerationNode,
): ResolvedNodeInputs {
  const nodes = session?.nodes ?? [];
  const edges = session?.edges ?? [];

  const incomingEdges = edges.filter((edge) => edge.target === record.id);
  const reversedEdges = [...incomingEdges].reverse();

  const findNode = (id: string | null | undefined): GenerationNode | null => {
    if (!id) return null;
    return nodes.find((n) => n.id === id) ?? null;
  };

  const primaryEdge = reversedEdges.find((edge) => {
    const src = findNode(edge.source);
    if (src?.operation === 'text') return false;
    return PRIMARY_HANDLES.includes(edge.target_handle);
  });

  const primaryUpstream =
    (primaryEdge ? findNode(primaryEdge.source) : null) ?? findNode(record.parent_node_id);

  const layerEdge = reversedEdges.find(
    (edge) => edge.target_handle === 'image_2' || edge.target_handle === 'layer_image',
  );
  const layerUpstream = layerEdge ? findNode(layerEdge.source) : null;

  const maskEdge = reversedEdges.find((edge) => edge.target_handle === 'mask');
  const maskUpstream = maskEdge ? findNode(maskEdge.source) : null;

  const textEdge = reversedEdges.find((edge) => {
    const src = findNode(edge.source);
    return src?.operation === 'text' || edge.target_handle === 'text';
  });
  const textUpstream = textEdge ? findNode(textEdge.source) : null;

  const primaryUrl = primaryUpstream?.image_url ?? record.source_image_url ?? null;

  let layerUrl = layerUpstream?.image_url ?? null;
  if (layerEdge?.source_handle === 'mask' && layerUpstream?.mask_url) {
    layerUrl = layerUpstream.mask_url;
  }

  let maskUrl = maskUpstream?.mask_url ?? maskUpstream?.image_url ?? null;
  if (maskEdge?.source_handle === 'image' && maskUpstream?.image_url) {
    maskUrl = maskUpstream.image_url;
  }

  return {
    incomingEdges,
    primaryUpstream,
    primaryUrl,
    layerUpstream,
    layerUrl,
    maskUpstream,
    maskUrl,
    textUpstream,
  };
}

export function useResolvedNodeInputs(record: GenerationNode): ResolvedNodeInputs {
  const activeSession = useStudioStore((s) => s.activeSession);
  return resolveNodeInputs(activeSession, record);
}
