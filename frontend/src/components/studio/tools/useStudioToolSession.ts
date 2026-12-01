import { useState } from 'react';
import { useStudioStore } from '../../../store/useStudioStore';
import type { GenerationNode, NodeOperation, StudioToolPanel } from '../../../types/studio';

type ClientModularToolOp = Extract<
  NodeOperation,
  'add_text_styled' | 'color_correct' | 'blur' | 'transform' | 'blend'
>;

export interface CommitClientToolOptions {
  operation: ClientModularToolOp;
  targetHandle: string;
  toolParams: Record<string, unknown>;
  asNew: boolean;
  maskNodeId?: string;
  layerNodeId?: string;
  prompt?: string;
  renderBaked: (sourceUrl: string, width: number, height: number) => Promise<string>;
}

export interface StudioToolSession {
  selectedNode: GenerationNode;
  activeStudioTool: StudioToolPanel;
  isEditingExistingNode: boolean;
  isCommitting: boolean;
  setIsCommitting: (committing: boolean) => void;
  primaryUpstream: GenerationNode | null;
  baseImageUrl: string | null;
  baseWidth: number;
  baseHeight: number;
  imageNodes: GenerationNode[];
  allImageNodes: GenerationNode[];
  maskCandidates: GenerationNode[];
  wiredLayerId: string;
  wiredMaskId: string;
  resolveMaskUrl: (maskNodeId: string) => string | null;
  commitClientTool: (options: CommitClientToolOptions) => Promise<void>;
  closeDrawer: () => void;
}

export function useStudioToolSession(
  selectedNode: GenerationNode,
  onPreviewChange: (previewUrl: string | null) => void,
): StudioToolSession {
  const activeSession = useStudioStore((s) => s.activeSession);
  const activeStudioTool = useStudioStore((s) => s.activeStudioTool);
  const studioToolForceNew = useStudioStore((s) => s.studioToolForceNew);
  const setActiveStudioTool = useStudioStore((s) => s.setActiveStudioTool);
  const addModularNode = useStudioStore((s) => s.addModularNode);
  const updateToolNodeParams = useStudioStore((s) => s.updateToolNodeParams);
  const connectCanvasEdge = useStudioStore((s) => s.connectCanvasEdge);
  const disconnectCanvasEdge = useStudioStore((s) => s.disconnectCanvasEdge);

  const [isCommitting, setIsCommitting] = useState(false);

  const nodes = activeSession?.nodes ?? [];
  const edges = activeSession?.edges ?? [];

  const imageNodes = nodes.filter(
    (n) => Boolean(n.image_url) && n.status === 'completed' && n.id !== selectedNode.id,
  );
  const allImageNodes = nodes.filter((n) => Boolean(n.image_url) && n.status === 'completed');
  const maskCandidates = nodes.filter(
    (n) =>
      (Boolean(n.mask_url) || n.operation === 'upload') &&
      n.status === 'completed' &&
      n.id !== selectedNode.id,
  );

  const isEditingExistingNode = selectedNode.operation === activeStudioTool && !studioToolForceNew;
  const incomingEdges = edges.filter((e) => e.target === selectedNode.id);
  const reversedIncoming = [...incomingEdges].reverse();

  const primaryEdge = reversedIncoming.find((e) =>
    ['input', 'image', 'image_1', 'base_image', null, undefined].includes(e.target_handle),
  );
  const wiredLayerEdge = reversedIncoming.find(
    (e) => e.target_handle === 'image_2' || e.target_handle === 'layer_image',
  );
  const wiredMaskEdge = reversedIncoming.find((e) => e.target_handle === 'mask');

  const wiredLayerId = wiredLayerEdge?.source ?? '';
  const wiredMaskId = wiredMaskEdge?.source ?? '';

  const primaryUpstream =
    (primaryEdge ? nodes.find((n) => n.id === primaryEdge.source) ?? null : null) ??
    (selectedNode.parent_node_id
      ? nodes.find((n) => n.id === selectedNode.parent_node_id) ?? null
      : null);

  const baseImageUrl = isEditingExistingNode
    ? primaryUpstream?.image_url ?? selectedNode.source_image_url ?? selectedNode.image_url ?? null
    : selectedNode.image_url ?? null;

  const baseWidth =
    (isEditingExistingNode ? primaryUpstream?.width : selectedNode.width) ||
    selectedNode.width ||
    1024;
  const baseHeight =
    (isEditingExistingNode ? primaryUpstream?.height : selectedNode.height) ||
    selectedNode.height ||
    1024;

  function resolveMaskUrl(maskNodeId: string): string | null {
    if (!maskNodeId) return null;
    const maskNode = maskCandidates.find((m) => m.id === maskNodeId);
    if (!maskNode) return null;
    return maskNode.mask_url ?? maskNode.image_url ?? null;
  }

  async function syncMaskEdgeOnExisting(nodeId: string, maskNodeId?: string): Promise<void> {
    const maskNode = maskNodeId ? maskCandidates.find((m) => m.id === maskNodeId) : undefined;
    const existingMaskEdge = incomingEdges.find((e) => e.target_handle === 'mask');

    if (maskNode) {
      if (existingMaskEdge?.source !== maskNode.id) {
        await connectCanvasEdge(
          maskNode.id,
          nodeId,
          maskNode.mask_url ? 'mask' : 'image',
          'mask',
        );
      }
    } else if (existingMaskEdge) {
      await disconnectCanvasEdge(existingMaskEdge.id);
    }
  }

  async function commitClientTool(options: CommitClientToolOptions): Promise<void> {
    const srcUrl = options.asNew ? selectedNode.image_url : baseImageUrl;
    if (!srcUrl) return;

    const targetWidth = options.asNew ? selectedNode.width || 1024 : baseWidth;
    const targetHeight = options.asNew ? selectedNode.height || 1024 : baseHeight;

    setIsCommitting(true);
    const baked = await options.renderBaked(srcUrl, targetWidth, targetHeight);
    const maskNode = options.maskNodeId
      ? maskCandidates.find((m) => m.id === options.maskNodeId)
      : undefined;

    if (isEditingExistingNode && !options.asNew) {
      if (typeof options.prompt === 'string') {
        useStudioStore.getState().updateLocalNodeData(selectedNode.id, {
          prompt: options.prompt,
        });
      }
      await updateToolNodeParams(selectedNode.id, options.toolParams, baked);
      if (options.layerNodeId) {
        await connectCanvasEdge(options.layerNodeId, selectedNode.id, 'image', 'image_2');
      }
      if (options.maskNodeId !== undefined) {
        await syncMaskEdgeOnExisting(selectedNode.id, options.maskNodeId);
      }
      setIsCommitting(false);
      onPreviewChange(null);
      return;
    }

    const created = await addModularNode(options.operation, {
      parentNodeId: selectedNode.id,
      targetHandle: options.targetHandle,
      prompt: options.prompt,
      toolParams: options.toolParams,
      bakedImageDataUrl: baked,
    });

    if (created) {
      if (options.layerNodeId) {
        await connectCanvasEdge(options.layerNodeId, created.id, 'image', 'image_2');
      }
      if (maskNode) {
        await connectCanvasEdge(
          maskNode.id,
          created.id,
          maskNode.mask_url ? 'mask' : 'image',
          'mask',
        );
      }
    }

    setIsCommitting(false);
    onPreviewChange(null);
  }

  function closeDrawer(): void {
    setActiveStudioTool('none');
    onPreviewChange(null);
  }

  return {
    selectedNode,
    activeStudioTool,
    isEditingExistingNode,
    isCommitting,
    setIsCommitting,
    primaryUpstream,
    baseImageUrl,
    baseWidth,
    baseHeight,
    imageNodes,
    allImageNodes,
    maskCandidates,
    wiredLayerId,
    wiredMaskId,
    resolveMaskUrl,
    commitClientTool,
    closeDrawer,
  };
}
