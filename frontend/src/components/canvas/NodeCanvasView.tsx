import { useCallback, useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  type Connection,
  type FinalConnectionState,
  MiniMap,
  type NodeChange,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { LayoutGrid, Maximize2, Minus, Plus } from 'lucide-react';
import { studioApi } from '../../api/client';
import { useStudioStore } from '../../store/useStudioStore';
import {
  GenerationCardNode,
  type GenerationCardFlowNode,
} from './GenerationCardNode';

// Module-scope nodeTypes per skills/react-flow-canvas/SKILL.md so inputs never lose focus
const nodeTypes = {
  generationCard: GenerationCardNode,
};

function NodeCanvasInner() {
  const activeSession = useStudioStore((s) => s.activeSession);
  const selectNode = useStudioStore((s) => s.selectNode);
  const selectSession = useStudioStore((s) => s.selectSession);
  const updateNodePositionLocal = useStudioStore((s) => s.updateNodePositionLocal);
  const persistNodePositions = useStudioStore((s) => s.persistNodePositions);
  const autoLayoutCanvas = useStudioStore((s) => s.autoLayoutCanvas);
  const addCanvasDraftNode = useStudioStore((s) => s.addCanvasDraftNode);

  const { zoomIn, zoomOut, fitView, screenToFlowPosition } = useReactFlow();

  const flowNodes: GenerationCardFlowNode[] = useMemo(() => {
    if (!activeSession) return [];
    return activeSession.nodes.map((n, index) => ({
      id: n.id,
      type: 'generationCard',
      position: n.position ?? { x: 80 + index * 420, y: 100 },
      data: {
        record: n,
        isSelected: activeSession.selected_node_id === n.id,
      },
    }));
  }, [activeSession]);

  const flowEdges = useMemo(() => {
    if (!activeSession) return [];
    return activeSession.edges.map((e) => {
      const isSelectedTarget = activeSession.selected_node_id === e.target;
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        animated: false,
        style: {
          stroke: isSelectedTarget ? '#01605B' : '#191919',
          strokeWidth: isSelectedTarget ? 2.5 : 1.75,
        },
      };
    });
  }, [activeSession]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<GenerationCardFlowNode>[]) => {
      const finishedDragPositions: Record<string, { x: number; y: number }> = {};
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          updateNodePositionLocal(change.id, change.position);
          if (!change.dragging) {
            finishedDragPositions[change.id] = change.position;
          }
        }
      }
      if (Object.keys(finishedDragPositions).length > 0) {
        void persistNodePositions(finishedDragPositions);
      }
    },
    [updateNodePositionLocal, persistNodePositions],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!activeSession || !connection.source || !connection.target) return;
      if (connection.source === connection.target) return;
      const sourceNode = activeSession.nodes.find((n) => n.id === connection.source);
      void studioApi
        .createDraftNode(activeSession.id, {
          parent_node_id: connection.source,
          model_id: 'fast-lightning-img2img',
          operation: 'variation',
          prompt: sourceNode?.prompt ?? '',
          aspect_ratio: '4:5',
        })
        .then(() => selectSession(activeSession.id));
    },
    [activeSession, selectSession],
  );

  const handleConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, connectionState: FinalConnectionState) => {
      if (!activeSession) return;
      if (!connectionState.isValid && connectionState.fromNode) {
        const clientX =
          'changedTouches' in event ? event.changedTouches[0].clientX : event.clientX;
        const clientY =
          'changedTouches' in event ? event.changedTouches[0].clientY : event.clientY;
        const dropPos = screenToFlowPosition({ x: clientX, y: clientY });
        const parentId = connectionState.fromNode.id;
        const parentRecord = activeSession.nodes.find((n) => n.id === parentId);
        void studioApi
          .createDraftNode(activeSession.id, {
            parent_node_id: parentId,
            model_id: parentRecord?.image_url ? 'fast-lightning-img2img' : 'flux-schnell',
            operation: parentRecord?.image_url ? 'variation' : 'generate',
            prompt:
              parentRecord && parentRecord.operation !== 'upload' ? parentRecord.prompt : '',
            aspect_ratio: '4:5',
            position: { x: Math.round(dropPos.x), y: Math.round(dropPos.y - 80) },
          })
          .then(() => selectSession(activeSession.id))
          .catch(() => addCanvasDraftNode(parentId, 'variation'));
      }
    },
    [activeSession, screenToFlowPosition, selectSession, addCanvasDraftNode],
  );

  const handleAutoLayout = async () => {
    await autoLayoutCanvas();
    setTimeout(() => {
      void fitView({ padding: 0.2, duration: 300 });
    }, 50);
  };

  return (
    <div className="relative flex-1 h-full w-full min-h-0 bg-brand-canvas">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        onNodesChange={handleNodesChange}
        onConnect={handleConnect}
        onConnectEnd={handleConnectEnd}
        onNodeClick={(_, node) => selectNode(node.id)}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.25}
        maxZoom={1.6}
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

      {/* Bottom-Left Rounded-Square Viewport Controls */}
      <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void zoomIn({ duration: 150 })}
          aria-label="Zoom in"
          className="flex h-8 w-8 items-center justify-center rounded-btn border border-brand-border bg-white text-brand-ink shadow-sm hover:bg-brand-mintSoft"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => void zoomOut({ duration: 150 })}
          aria-label="Zoom out"
          className="flex h-8 w-8 items-center justify-center rounded-btn border border-brand-border bg-white text-brand-ink shadow-sm hover:bg-brand-mintSoft"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => void fitView({ padding: 0.22, duration: 250 })}
          className="inline-flex h-8 items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3 text-xs font-bold text-brand-ink shadow-sm hover:bg-brand-mintSoft"
        >
          <Maximize2 className="h-3.5 w-3.5 text-brand-petrol" />
          <span>Fit View</span>
        </button>
        <button
          type="button"
          onClick={() => void handleAutoLayout()}
          className="inline-flex h-8 items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3 text-xs font-bold text-brand-ink shadow-sm hover:bg-brand-mintSoft"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-brand-petrol" />
          <span>Tidy Tree</span>
        </button>
      </div>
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
