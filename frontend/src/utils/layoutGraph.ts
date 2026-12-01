import dagre from '@dagrejs/dagre';
import type { GenerationNode, LineageEdge, NodePosition } from '../types/studio';

export interface NodeDimensions {
  width: number;
  height: number;
}

const DEFAULT_WIDTH = 360;
const DEFAULT_NODE_HEIGHT = 680;
const TEXT_NODE_HEIGHT = 300;
const NODE_MARGIN = 10;
const MIN_GAP_X = 48;
const MIN_GAP_Y = 48;

function getFallbackDimensions(node: GenerationNode): NodeDimensions {
  if (node.operation === 'text') {
    return { width: DEFAULT_WIDTH, height: TEXT_NODE_HEIGHT };
  }
  return { width: DEFAULT_WIDTH, height: DEFAULT_NODE_HEIGHT };
}

function resolveOverlaps(
  nodes: GenerationNode[],
  positions: Record<string, NodePosition>,
  dimsById: Record<string, NodeDimensions>,
): void {
  const ordered = [...nodes].sort((a, b) => {
    const posA = positions[a.id];
    const posB = positions[b.id];
    if (!posA || !posB) return 0;
    if (posA.x !== posB.x) return posA.x - posB.x;
    return posA.y - posB.y;
  });

  const maxPasses = Math.max(ordered.length * 2, 1);
  for (let pass = 0; pass < maxPasses; pass += 1) {
    let moved = false;
    for (let i = 0; i < ordered.length; i += 1) {
      const a = ordered[i];
      const posA = positions[a.id];
      const dimA = dimsById[a.id];
      if (!posA || !dimA) continue;

      for (let j = i + 1; j < ordered.length; j += 1) {
        const b = ordered[j];
        const posB = positions[b.id];
        const dimB = dimsById[b.id];
        if (!posB || !dimB) continue;

        const overlapX =
          posA.x < posB.x + dimB.width + MIN_GAP_X &&
          posB.x < posA.x + dimA.width + MIN_GAP_X;
        const overlapY =
          posA.y < posB.y + dimB.height + MIN_GAP_Y &&
          posB.y < posA.y + dimA.height + MIN_GAP_Y;

        if (overlapX && overlapY) {
          positions[b.id] = {
            x: posB.x,
            y: Math.round(posA.y + dimA.height + MIN_GAP_Y),
          };
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
}

export function computeDagrePositions(
  nodes: GenerationNode[],
  edges: LineageEdge[],
  measuredDimensions?: Record<string, NodeDimensions>,
): Record<string, NodePosition> {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: 'LR',
    nodesep: 70,
    ranksep: 120,
    marginx: 60,
    marginy: 60,
  });

  const nodeIds = new Set(nodes.map((n) => n.id));
  const dimsById: Record<string, NodeDimensions> = {};

  for (const node of nodes) {
    const measured = measuredDimensions?.[node.id];
    const rawDims =
      measured && measured.width > 0 && measured.height > 0
        ? measured
        : getFallbackDimensions(node);
    const paddedDims = {
      width: rawDims.width + NODE_MARGIN * 2,
      height: rawDims.height + NODE_MARGIN * 2,
    };
    dimsById[node.id] = paddedDims;
    g.setNode(node.id, { width: paddedDims.width, height: paddedDims.height });
  }

  for (const edge of edges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target) && edge.source !== edge.target) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  const positions: Record<string, NodePosition> = {};
  for (const node of nodes) {
    const layoutNode = g.node(node.id);
    const dims = dimsById[node.id];
    if (layoutNode && dims) {
      positions[node.id] = {
        x: Math.round(layoutNode.x - dims.width / 2),
        y: Math.round(layoutNode.y - dims.height / 2),
      };
    }
  }

  resolveOverlaps(nodes, positions, dimsById);
  return positions;
}
