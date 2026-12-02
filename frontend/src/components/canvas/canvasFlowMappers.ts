import type { Edge } from '@xyflow/react';
import {
  getNodeDefinition,
  resolveFlowNodeType,
  type CanvasFlowNode,
} from '../../nodes/registry';
import type { SessionGraph } from '../../types/studio';

function getEdgeStyle(isEdgeSelected: boolean, isSelectedTarget: boolean) {
  if (isEdgeSelected) {
    return { stroke: '#01605B', strokeWidth: 3.5 };
  }
  if (isSelectedTarget) {
    return { stroke: '#01605B', strokeWidth: 2.5 };
  }
  return { stroke: '#191919', strokeWidth: 1.75 };
}

export function buildCanvasFlowNodes(
  session: SessionGraph | null,
  selectedNodeIds: ReadonlySet<string>,
): CanvasFlowNode[] {
  if (!session) return [];
  return session.nodes.map((nodeRecord, index) => {
    const isNodeSelected =
      selectedNodeIds.has(nodeRecord.id) || session.selected_node_id === nodeRecord.id;
    return {
      id: nodeRecord.id,
      type: resolveFlowNodeType(nodeRecord.operation),
      position: nodeRecord.position ?? { x: 80 + index * 420, y: 100 },
      selected: isNodeSelected,
      data: {
        record: nodeRecord,
        isSelected: isNodeSelected,
      },
    };
  });
}

export function buildCanvasFlowEdges(
  session: SessionGraph | null,
  selectedEdgeIds: ReadonlySet<string>,
): Edge[] {
  if (!session) return [];
  const nodeMap = new Map(session.nodes.map((n) => [n.id, n]));

  return session.edges.map((edge) => {
    const sourceNode = nodeMap.get(edge.source);
    const targetNode = nodeMap.get(edge.target);

    const sourceDef = sourceNode ? getNodeDefinition(sourceNode.operation) : null;
    const targetDef = targetNode ? getNodeDefinition(targetNode.operation) : null;

    const normalizedSourceHandle = sourceDef?.normalizeSourceHandle(edge.source_handle);
    const normalizedTargetHandle = targetDef?.normalizeTargetHandle(
      edge.target_handle,
      sourceNode?.operation,
    );

    const isEdgeSelected = selectedEdgeIds.has(edge.id);
    const isSelectedTarget = session.selected_node_id === edge.target;

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: normalizedSourceHandle,
      targetHandle: normalizedTargetHandle,
      selected: isEdgeSelected,
      selectable: true,
      focusable: true,
      interactionWidth: 24,
      animated: isEdgeSelected,
      style: getEdgeStyle(isEdgeSelected, isSelectedTarget),
    };
  });
}
