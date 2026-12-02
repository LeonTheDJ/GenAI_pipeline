import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  type Connection,
  type Edge,
  type EdgeChange,
  type FinalConnectionState,
  MiniMap,
  type NodeChange,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  CANVAS_NODE_TYPES,
  getNodeDefinition,
  type CanvasFlowNode,
} from '../../nodes/registry';
import { useStudioStore } from '../../store/useStudioStore';
import type { SessionGraph } from '../../types/studio';
import { CanvasNodePalette } from './CanvasNodePalette';
import { CanvasViewportControls } from './CanvasViewportControls';
import { buildCanvasFlowEdges, buildCanvasFlowNodes } from './canvasFlowMappers';

function NodeCanvasInner() {
  const activeSession = useStudioStore((s) => s.activeSession);
  const selectNode = useStudioStore((s) => s.selectNode);
  const updateNodePositionLocal = useStudioStore((s) => s.updateNodePositionLocal);
  const persistNodePositions = useStudioStore((s) => s.persistNodePositions);
  const autoLayoutCanvas = useStudioStore((s) => s.autoLayoutCanvas);
  const addCanvasDraftNode = useStudioStore((s) => s.addCanvasDraftNode);
  const connectCanvasEdge = useStudioStore((s) => s.connectCanvasEdge);
  const disconnectCanvasEdge = useStudioStore((s) => s.disconnectCanvasEdge);
  const deleteCanvasNodes = useStudioStore((s) => s.deleteCanvasNodes);
  const uploadReferenceFile = useStudioStore((s) => s.uploadReferenceFile);
  const recordHistorySnapshot = useStudioStore((s) => s.recordHistorySnapshot);

  const [multiSelectedNodeIds, setMultiSelectedNodeIds] = useState<Set<string>>(new Set());
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<Set<string>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragStartSessionRef = useRef<SessionGraph | null>(null);
  const { zoomIn, zoomOut, fitView, screenToFlowPosition, getNodes } = useReactFlow();

  const effectiveSelectedNodeIds = useMemo(() => {
    const combined = new Set(multiSelectedNodeIds);
    if (activeSession?.selected_node_id) {
      combined.add(activeSession.selected_node_id);
    }
    return combined;
  }, [multiSelectedNodeIds, activeSession?.selected_node_id]);

  const flowNodes = useMemo(
    () => buildCanvasFlowNodes(activeSession, effectiveSelectedNodeIds),
    [activeSession, effectiveSelectedNodeIds],
  );

  const flowEdges = useMemo(
    () => buildCanvasFlowEdges(activeSession, selectedEdgeIds),
    [activeSession, selectedEdgeIds],
  );

  const handleNodesChange = useCallback(
    (changes: NodeChange<CanvasFlowNode>[]) => {
      const finishedDragPositions: Record<string, { x: number; y: number }> = {};
      let selectionChanged = false;
      const nextSelected = new Set(multiSelectedNodeIds);

      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          if (change.dragging && !dragStartSessionRef.current && activeSession) {
            dragStartSessionRef.current = structuredClone(activeSession);
          }
          updateNodePositionLocal(change.id, change.position);
          if (!change.dragging) {
            finishedDragPositions[change.id] = change.position;
          }
        } else if (change.type === 'select') {
          selectionChanged = true;
          if (change.selected) {
            nextSelected.add(change.id);
          } else {
            nextSelected.delete(change.id);
          }
        }
      }

      if (selectionChanged) {
        setMultiSelectedNodeIds(nextSelected);
      }

      if (Object.keys(finishedDragPositions).length > 0) {
        if (dragStartSessionRef.current) {
          recordHistorySnapshot(dragStartSessionRef.current);
          dragStartSessionRef.current = null;
        }
        void persistNodePositions(finishedDragPositions);
      }
    },
    [
      activeSession,
      multiSelectedNodeIds,
      updateNodePositionLocal,
      persistNodePositions,
      recordHistorySnapshot,
    ],
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      let selectionChanged = false;
      const nextSelected = new Set(selectedEdgeIds);

      for (const change of changes) {
        if (change.type === 'select') {
          selectionChanged = true;
          if (change.selected) {
            nextSelected.add(change.id);
            setMultiSelectedNodeIds(new Set());
            selectNode(null);
          } else {
            nextSelected.delete(change.id);
          }
        }
      }

      if (selectionChanged) {
        setSelectedEdgeIds(nextSelected);
      }
    },
    [selectedEdgeIds, selectNode],
  );

  const isValidConnection = useCallback(
    (connection: Edge | Connection) => {
      if (!activeSession || !connection.source || !connection.target) return false;
      if (connection.source === connection.target) return false;
      const sourceNode = activeSession.nodes.find((n) => n.id === connection.source);
      const targetNode = activeSession.nodes.find((n) => n.id === connection.target);
      if (!sourceNode || !targetNode) return false;

      const targetDef = getNodeDefinition(targetNode.operation);
      return targetDef.canAcceptConnection(sourceNode.operation, connection.targetHandle);
    },
    [activeSession],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!activeSession || !connection.source || !connection.target) return;
      if (connection.source === connection.target) return;
      void connectCanvasEdge(
        connection.source,
        connection.target,
        connection.sourceHandle,
        connection.targetHandle,
      );
    },
    [activeSession, connectCanvasEdge],
  );

  const handleNodesDelete = useCallback(
    (deletedNodes: CanvasFlowNode[]) => {
      if (deletedNodes.length === 0) return;
      const deletedSet = new Set(deletedNodes.map((n) => n.id));
      setMultiSelectedNodeIds(new Set());
      setSelectedEdgeIds(new Set());
      void deleteCanvasNodes(Array.from(deletedSet));
    },
    [deleteCanvasNodes],
  );

  const handleEdgesDelete = useCallback(
    (edges: Edge[]) => {
      const currentNodes = new Set(
        (useStudioStore.getState().activeSession?.nodes ?? []).map((n) => n.id),
      );
      for (const edge of edges) {
        if (
          effectiveSelectedNodeIds.has(edge.source) ||
          effectiveSelectedNodeIds.has(edge.target) ||
          !currentNodes.has(edge.source) ||
          !currentNodes.has(edge.target)
        ) {
          continue;
        }
        void disconnectCanvasEdge(edge.id);
      }
      setSelectedEdgeIds(new Set());
    },
    [disconnectCanvasEdge, effectiveSelectedNodeIds],
  );

  const handleConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, connectionState: FinalConnectionState) => {
      if (!activeSession || connectionState.isValid || !connectionState.fromNode) {
        return;
      }

      const clientX =
        'changedTouches' in event ? event.changedTouches[0].clientX : event.clientX;
      const clientY =
        'changedTouches' in event ? event.changedTouches[0].clientY : event.clientY;
      const dropPos = screenToFlowPosition({ x: clientX, y: clientY });
      const parentId = connectionState.fromNode.id;
      const parentRecord = activeSession.nodes.find((n) => n.id === parentId);
      const isTextParent = parentRecord?.operation === 'text';
      const isImageParent = Boolean(parentRecord?.image_url) && !isTextParent;

      void addCanvasDraftNode(parentId, isImageParent ? 'edit' : 'generate', {
        x: Math.round(dropPos.x),
        y: Math.round(dropPos.y - 80),
      });
    },
    [activeSession, screenToFlowPosition, addCanvasDraftNode],
  );

  async function handleAutoLayout(): Promise<void> {
    const measuredDimensions: Record<string, { width: number; height: number }> = {};
    for (const flowNode of getNodes()) {
      const width = flowNode.measured?.width ?? flowNode.width;
      const height = flowNode.measured?.height ?? flowNode.height;
      if (width && height) {
        measuredDimensions[flowNode.id] = {
          width: Math.ceil(width),
          height: Math.ceil(height),
        };
      }
    }
    await autoLayoutCanvas(measuredDimensions);
    requestAnimationFrame(() => {
      void fitView({ padding: 0.2, duration: 300 });
    });
  }

  return (
    <div className="relative h-full min-h-0 w-full flex-1 bg-brand-canvas">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void uploadReferenceFile(file);
          e.target.value = '';
        }}
      />

      <CanvasNodePalette
        selectedNodeId={activeSession?.selected_node_id ?? null}
        onTriggerUpload={() => fileInputRef.current?.click()}
      />

      <ReactFlow<CanvasFlowNode>
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={CANVAS_NODE_TYPES}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        isValidConnection={isValidConnection}
        onConnect={handleConnect}
        onNodesDelete={handleNodesDelete}
        onEdgesDelete={handleEdgesDelete}
        onConnectEnd={handleConnectEnd}
        onNodeClick={(e, node) => {
          setSelectedEdgeIds(new Set());
          if (e.ctrlKey || e.metaKey) {
            const next = new Set(effectiveSelectedNodeIds);
            if (next.has(node.id)) {
              next.delete(node.id);
            } else {
              next.add(node.id);
            }
            setMultiSelectedNodeIds(next);
            const nextPrimary = next.has(node.id)
              ? node.id
              : Array.from(next)[next.size - 1] ?? null;
            selectNode(nextPrimary);
          } else {
            setMultiSelectedNodeIds(new Set());
            selectNode(node.id);
          }
        }}
        onEdgeClick={(_, edge) => {
          setMultiSelectedNodeIds(new Set());
          selectNode(null);
          setSelectedEdgeIds(new Set([edge.id]));
        }}
        onPaneClick={() => {
          setSelectedEdgeIds(new Set());
          setMultiSelectedNodeIds(new Set());
          selectNode(null);
        }}
        multiSelectionKeyCode={['Control', 'Meta']}
        deleteKeyCode={['Delete', 'Backspace']}
        edgesFocusable
        nodesFocusable
        fitView
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.15}
        maxZoom={4}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="#C6CECD" />
        <MiniMap
          position="bottom-left"
          pannable
          zoomable
          nodeColor={(n) => (n.data?.isSelected ? '#CBFCE9' : '#FFFFFF')}
          nodeStrokeColor={(n) => (n.data?.isSelected ? '#01605B' : '#525858')}
          nodeStrokeWidth={2}
          style={{ marginBottom: 56, marginLeft: 16 }}
        />
      </ReactFlow>

      <CanvasViewportControls
        onZoomIn={() => void zoomIn({ duration: 150 })}
        onZoomOut={() => void zoomOut({ duration: 150 })}
        onFitView={() => void fitView({ padding: 0.22, duration: 250 })}
        onAutoLayout={() => void handleAutoLayout()}
      />
    </div>
  );
}

export function NodeCanvasView() {
  return (
    <ReactFlowProvider>
      <NodeCanvasInner />
    </ReactFlowProvider>
  );
}
