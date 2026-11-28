import dagre from '@dagrejs/dagre';
import type { GenerationNode, LineageEdge, NodePosition } from '../types/studio';

const CARD_WIDTH = 360;
const CARD_HEIGHT = 360;

export function computeDagrePositions(
  nodes: GenerationNode[],
  edges: LineageEdge[],
): Record<string, NodePosition> {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: 'LR',
    nodesep: 60,
    ranksep: 110,
    marginx: 60,
    marginy: 60,
  });

  for (const node of nodes) {
    g.setNode(node.id, { width: CARD_WIDTH, height: CARD_HEIGHT });
  }

  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  const positions: Record<string, NodePosition> = {};
  for (const node of nodes) {
    const layoutNode = g.node(node.id);
    if (layoutNode) {
      positions[node.id] = {
        x: Math.round(layoutNode.x - CARD_WIDTH / 2),
        y: Math.round(layoutNode.y - CARD_HEIGHT / 2),
      };
    }
  }
  return positions;
}
