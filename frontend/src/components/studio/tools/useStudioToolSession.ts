import { useEffect, useRef, useState } from 'react';
import { resolveNodeInputs } from '../../../nodes/useResolvedNodeInputs';
import { useStudioStore } from '../../../store/useStudioStore';
import type { GenerationNode, NodeOperation, StudioToolPanel } from '../../../types/studio';

type ClientModularToolOp = Extract<
  NodeOperation,
  'add_text_styled' | 'color_correct' | 'blur' | 'transform' | 'blend'
>;

interface CommitClientToolOptions {
  operation: ClientModularToolOp;
  targetHandle: string;
  toolParams: Record<string, unknown>;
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

export function getDrawerPanelCopy(
  selectedNode: GenerationNode,
  isEditingExistingNode: boolean,
  newSubtitle: string,
  nodeNoun: string,
  editVerb = 'Update',
): { subtitle: string; primaryLabel: string } {
  const subtitle = isEditingExistingNode
    ? `Editing Step #${selectedNode.step_index} In-Place`
    : newSubtitle;
  const primaryLabel = isEditingExistingNode
    ? `${editVerb} Step #${selectedNode.step_index} ${nodeNoun}`
    : `Apply & Commit ${nodeNoun}`;
  return { subtitle, primaryLabel };
}

export function useDrawerPreviewEffect(
  enabled: boolean,
  computePreview: () => Promise<string | null>,
  onPreviewChange: (url: string | null) => void,
  deps: ReadonlyArray<unknown>,
  debounceMs = 0,
): void {
  const computeRef = useRef(computePreview);
  computeRef.current = computePreview;
  const onPreviewRef = useRef(onPreviewChange);
  onPreviewRef.current = onPreviewChange;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer: number | undefined;

    async function run(): Promise<void> {
      try {
        const url = await computeRef.current();
        if (!cancelled && url) {
          onPreviewRef.current(url);
        }
      } catch {
        // Ignore transient preview errors
      }
    }

    if (debounceMs > 0) {
      timer = window.setTimeout(() => {
        void run();
      }, debounceMs);
    } else {
      void run();
    }

    return () => {
      cancelled = true;
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [enabled, debounceMs, ...deps]);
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
  const allImageNodes = nodes.filter((n) => Boolean(n.image_url) && n.status === 'completed');
  const imageNodes = allImageNodes.filter((n) => n.id !== selectedNode.id);
  const maskCandidates = nodes.filter(
    (n) =>
      (Boolean(n.mask_url) || n.operation === 'upload') &&
      n.status === 'completed' &&
      n.id !== selectedNode.id,
  );

  const isEditingExistingNode = selectedNode.operation === activeStudioTool && !studioToolForceNew;
  const { incomingEdges, primaryUpstream, layerUpstream, maskUpstream } = resolveNodeInputs(
    activeSession,
    selectedNode,
  );

  const wiredLayerId = layerUpstream?.id ?? '';
  const wiredMaskId = maskUpstream?.id ?? '';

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
    if (!baseImageUrl) return;

    setIsCommitting(true);
    const baked = await options.renderBaked(baseImageUrl, baseWidth, baseHeight);
    const maskNode = options.maskNodeId
      ? maskCandidates.find((m) => m.id === options.maskNodeId)
      : undefined;

    if (isEditingExistingNode) {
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
