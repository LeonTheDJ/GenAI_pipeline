import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { LayoutGrid, Maximize2, Minus, Plus } from 'lucide-react';
import { studioApi } from '../../api/client';
import { useStudioStore } from '../../store/useStudioStore';
import {
  AddTextStyledIcon,
  BlendImagesIcon,
  BlurIcon,
  ColorCorrectIcon,
  LoadImageIcon,
  RemoveBgIcon,
  TextPromptIcon,
  TransformIcon,
} from '../icons/StudioIcons';
import {
  GenerationCardNode,
  type GenerationCardFlowNode,
} from './GenerationCardNode';
import {
  ModularToolNode,
  type ModularToolFlowNode,
} from './ModularToolNode';

type CanvasFlowNode = GenerationCardFlowNode | ModularToolFlowNode;

const MODULAR_OPS = new Set([
  'upload',
  'text',
  'add_text_styled',
  'color_correct',
  'blur',
  'transform',
  'remove_bg',
  'blend',
]);

// Module-scope nodeTypes per skills/react-flow-canvas/SKILL.md so inputs never lose focus
const nodeTypes = {
  generationCard: GenerationCardNode,
  modularTool: ModularToolNode,
};

function NodeCanvasInner() {
  const activeSession = useStudioStore((s) => s.activeSession);
  const selectNode = useStudioStore((s) => s.selectNode);
  const selectSession = useStudioStore((s) => s.selectSession);
  const updateNodePositionLocal = useStudioStore((s) => s.updateNodePositionLocal);
  const persistNodePositions = useStudioStore((s) => s.persistNodePositions);
  const autoLayoutCanvas = useStudioStore((s) => s.autoLayoutCanvas);
  const addCanvasDraftNode = useStudioStore((s) => s.addCanvasDraftNode);
  const addModularNode = useStudioStore((s) => s.addModularNode);
  const connectCanvasEdge = useStudioStore((s) => s.connectCanvasEdge);
  const disconnectCanvasEdge = useStudioStore((s) => s.disconnectCanvasEdge);
  const deleteCanvasNode = useStudioStore((s) => s.deleteCanvasNode);
  const uploadReferenceFile = useStudioStore((s) => s.uploadReferenceFile);

  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<Set<string>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { zoomIn, zoomOut, fitView, screenToFlowPosition } = useReactFlow();

  // Keep selectedNodeIds aligned when activeSession.selected_node_id changes from Studio View
  useEffect(() => {
    if (activeSession?.selected_node_id) {
      setSelectedNodeIds(new Set([activeSession.selected_node_id]));
    }
  }, [activeSession?.selected_node_id]);

  const flowNodes: CanvasFlowNode[] = useMemo(() => {
    if (!activeSession) return [];
    return activeSession.nodes.map((n, index) => {
      const isModular = MODULAR_OPS.has(n.operation);
      const isNodeSelected =
        selectedNodeIds.has(n.id) || activeSession.selected_node_id === n.id;
      return {
        id: n.id,
        type: isModular ? 'modularTool' : 'generationCard',
        position: n.position ?? { x: 80 + index * 420, y: 100 },
        selected: isNodeSelected,
        data: {
          record: n,
          isSelected: isNodeSelected,
        },
      } as CanvasFlowNode;
    });
  }, [activeSession, selectedNodeIds]);

  const flowEdges: Edge[] = useMemo(() => {
    if (!activeSession) return [];
    const nodeMap = new Map(activeSession.nodes.map((n) => [n.id, n]));

    return activeSession.edges.map((e) => {
      const sourceNode = nodeMap.get(e.source);
      const targetNode = nodeMap.get(e.target);
      const sourceOp = sourceNode?.operation;
      const targetOp = targetNode?.operation;

      let normalizedSourceHandle: string | undefined = undefined;
      if (sourceOp && MODULAR_OPS.has(sourceOp)) {
        if (sourceOp === 'text') {
          normalizedSourceHandle = 'text';
        } else if (sourceOp === 'remove_bg' && e.source_handle === 'mask') {
          normalizedSourceHandle = 'mask';
        } else {
          normalizedSourceHandle = 'image';
        }
      }

      let normalizedTargetHandle = 'input';
      if (targetOp === 'blend') {
        if (e.target_handle === 'mask') {
          normalizedTargetHandle = 'mask';
        } else if (e.target_handle === 'image_2' || e.target_handle === 'layer_image') {
          normalizedTargetHandle = 'image_2';
        } else {
          normalizedTargetHandle = 'image_1';
        }
      } else if (targetOp === 'blur' || targetOp === 'color_correct') {
        normalizedTargetHandle = e.target_handle === 'mask' ? 'mask' : 'image';
      } else if (targetOp === 'add_text_styled') {
        normalizedTargetHandle = e.target_handle === 'text' ? 'text' : 'image';
      } else if (!targetOp || !MODULAR_OPS.has(targetOp)) {
        normalizedTargetHandle =
          e.target_handle === 'text' || sourceOp === 'text' ? 'text' : 'image';
      }

      const isEdgeSelected = selectedEdgeIds.has(e.id);
      const isSelectedTarget = activeSession.selected_node_id === e.target;

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: normalizedSourceHandle,
        targetHandle: normalizedTargetHandle,
        selected: isEdgeSelected,
        selectable: true,
        focusable: true,
        interactionWidth: 24,
        animated: isEdgeSelected,
        style: {
          stroke: isEdgeSelected ? '#01605B' : isSelectedTarget ? '#01605B' : '#191919',
          strokeWidth: isEdgeSelected ? 3.5 : isSelectedTarget ? 2.5 : 1.75,
        },
      };
    });
  }, [activeSession, selectedEdgeIds]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<CanvasFlowNode>[]) => {
      const finishedDragPositions: Record<string, { x: number; y: number }> = {};
      let selectionChanged = false;
      const nextSelected = new Set(selectedNodeIds);

      for (const change of changes) {
        if (change.type === 'position' && change.position) {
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
        setSelectedNodeIds(nextSelected);
      }

      if (Object.keys(finishedDragPositions).length > 0) {
        void persistNodePositions(finishedDragPositions);
      }
    },
    [selectedNodeIds, updateNodePositionLocal, persistNodePositions],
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
            // Clear node selection so pressing Delete only deletes the selected wire!
            setSelectedNodeIds(new Set());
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

      const isTextSource = sourceNode.operation === 'text';
      const targetOp = targetNode.operation;
      const isGenCard = targetOp === 'generate' || targetOp === 'edit' || targetOp === 'variation';

      if (isGenCard || targetOp === 'add_text_styled') {
        if (isTextSource) {
          return !connection.targetHandle || connection.targetHandle === 'text';
        }
        return connection.targetHandle !== 'text';
      }
      if (isTextSource) {
        return false;
      }
      return true;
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
      for (const n of deletedNodes) {
        void deleteCanvasNode(n.id);
      }
    },
    [deleteCanvasNode],
  );

  const handleEdgesDelete = useCallback(
    (edges: Edge[]) => {
      for (const e of edges) {
        void disconnectCanvasEdge(e.id);
      }
      setSelectedEdgeIds(new Set());
    },
    [disconnectCanvasEdge],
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
        const isTextParent = parentRecord?.operation === 'text';
        const isImageParent = Boolean(parentRecord?.image_url) && !isTextParent;
        void studioApi
          .createDraftNode(activeSession.id, {
            parent_node_id: parentId,
            source_handle: isTextParent ? 'text' : undefined,
            target_handle: isTextParent ? 'text' : 'image',
            model_id: isImageParent ? 'fast-lightning-img2img' : 'flux-schnell',
            operation: isImageParent ? 'edit' : 'generate',
            prompt: isTextParent ? parentRecord?.prompt ?? '' : '',
            aspect_ratio: '4:5',
            parameters: isImageParent ? { strength: 0.75 } : {},
            position: { x: Math.round(dropPos.x), y: Math.round(dropPos.y - 80) },
          })
          .then(() => selectSession(activeSession.id))
          .catch(() => addCanvasDraftNode(parentId, isImageParent ? 'edit' : 'generate'));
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
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void uploadReferenceFile(f);
          e.target.value = '';
        }}
      />

      {/* Top-Right Modular Node Palette */}
      <div className="absolute top-3 right-3 z-10 flex flex-wrap items-center gap-1.5 rounded-card border border-brand-border bg-white/95 p-1.5 shadow-sm backdrop-blur">
        <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-brand-muted">
          Add Node:
        </span>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
          title="Load Image Node"
        >
          <LoadImageIcon size={14} className="text-brand-petrol" />
          <span>Load Image</span>
        </button>
        <button
          type="button"
          onClick={() => void addModularNode('text')}
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
          title="Text Prompt Node"
        >
          <TextPromptIcon size={14} className="text-brand-petrol" />
          <span>Text</span>
        </button>
        <button
          type="button"
          onClick={() =>
            void addModularNode('remove_bg', {
              parentNodeId: activeSession?.selected_node_id ?? null,
              targetHandle: 'input',
            })
          }
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
          title="Remove Background Node"
        >
          <RemoveBgIcon size={14} className="text-brand-petrol" />
          <span>Remove Bg</span>
        </button>
        <button
          type="button"
          onClick={() =>
            void addModularNode('color_correct', {
              parentNodeId: activeSession?.selected_node_id ?? null,
              targetHandle: 'image',
            })
          }
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
          title="Color Correct Node"
        >
          <ColorCorrectIcon size={14} className="text-brand-petrol" />
          <span>Color</span>
        </button>
        <button
          type="button"
          onClick={() =>
            void addModularNode('blur', {
              parentNodeId: activeSession?.selected_node_id ?? null,
              targetHandle: 'image',
            })
          }
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
          title="Blur Node"
        >
          <BlurIcon size={14} className="text-brand-petrol" />
          <span>Blur</span>
        </button>
        <button
          type="button"
          onClick={() =>
            void addModularNode('add_text_styled', {
              parentNodeId: activeSession?.selected_node_id ?? null,
              targetHandle: 'image',
            })
          }
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
          title="Add Text Styled Node"
        >
          <AddTextStyledIcon size={14} className="text-brand-petrol" />
          <span>Add Text</span>
        </button>
        <button
          type="button"
          onClick={() =>
            void addModularNode('transform', {
              parentNodeId: activeSession?.selected_node_id ?? null,
              targetHandle: 'input',
            })
          }
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
          title="Transform Node"
        >
          <TransformIcon size={14} className="text-brand-petrol" />
          <span>Transform</span>
        </button>
        <button
          type="button"
          onClick={() =>
            void addModularNode('blend', {
              parentNodeId: activeSession?.selected_node_id ?? null,
              targetHandle: 'image_1',
            })
          }
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
          title="Blend Images Node"
        >
          <BlendImagesIcon size={14} className="text-brand-petrol" />
          <span>Blend</span>
        </button>
      </div>

      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        isValidConnection={isValidConnection}
        onConnect={handleConnect}
        onNodesDelete={handleNodesDelete}
        onEdgesDelete={handleEdgesDelete}
        onConnectEnd={handleConnectEnd}
        onNodeClick={(_, node) => {
          setSelectedEdgeIds(new Set());
          setSelectedNodeIds(new Set([node.id]));
          selectNode(node.id);
        }}
        onEdgeClick={(_, edge) => {
          setSelectedNodeIds(new Set());
          selectNode(null);
          setSelectedEdgeIds(new Set([edge.id]));
        }}
        onPaneClick={() => {
          setSelectedEdgeIds(new Set());
          setSelectedNodeIds(new Set());
        }}
        deleteKeyCode={['Backspace', 'Delete']}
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
