import { getNodeDefinition } from '../../nodes/registry';
import type { SessionGraph, StudioToolPanel } from '../../types/studio';

export function resolveStudioToolForSession(
  session: SessionGraph | null | undefined,
  explicitNodeId?: string | null,
): StudioToolPanel {
  if (!session) return 'none';
  const targetId = explicitNodeId !== undefined ? explicitNodeId : session.selected_node_id;
  if (!targetId) return 'none';

  const node = session.nodes.find((n) => n.id === targetId);
  if (node && getNodeDefinition(node.operation).isStudioTool) {
    return node.operation as StudioToolPanel;
  }
  return 'none';
}
