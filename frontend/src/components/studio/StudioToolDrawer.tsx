import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, FlipHorizontal2, FlipVertical2, Loader2, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import {
  formatDefaultStepDescription,
  type AddTextStyledParams,
  type BlendParams,
  type BlurParams,
  type ColorCorrectParams,
  type GenerationNode,
  type RemoveBgModelId,
  type TransformParams,
} from '../../types/studio';
import {
  DEFAULT_ADD_TEXT_STYLED,
  DEFAULT_BLEND,
  DEFAULT_BLUR,
  DEFAULT_COLOR_CORRECT,
  DEFAULT_TRANSFORM,
  renderAddTextStyled,
  renderBlendImages,
  renderBlur,
  renderColorCorrect,
  renderTransform,
} from '../../utils/imageProcessing';
import {
  AddTextStyledIcon,
  BlendImagesIcon,
  BlurIcon,
  ColorCorrectIcon,
  LoadImageIcon,
  RemoveBgIcon,
  TransformIcon,
} from '../icons/StudioIcons';

interface StudioToolDrawerProps {
  selectedNode: GenerationNode;
  onPreviewChange: (previewUrl: string | null) => void;
  onTriggerUpload: () => void;
}

export function StudioToolDrawer({
  selectedNode,
  onPreviewChange,
  onTriggerUpload,
}: StudioToolDrawerProps) {
  const activeSession = useStudioStore((s) => s.activeSession);
  const activeStudioTool = useStudioStore((s) => s.activeStudioTool);
  const setActiveStudioTool = useStudioStore((s) => s.setActiveStudioTool);
  const addModularNode = useStudioStore((s) => s.addModularNode);
  const updateToolNodeParams = useStudioStore((s) => s.updateToolNodeParams);
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const connectCanvasEdge = useStudioStore((s) => s.connectCanvasEdge);
  const disconnectCanvasEdge = useStudioStore((s) => s.disconnectCanvasEdge);
  const runRemoveBackground = useStudioStore((s) => s.runRemoveBackground);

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

  const isEditingExistingNode = selectedNode.operation === activeStudioTool;
  const incomingEdges = edges.filter((e) => e.target === selectedNode.id);
  const primaryEdge = [...incomingEdges]
    .reverse()
    .find((e) =>
      ['input', 'image', 'image_1', 'base_image', null, undefined].includes(e.target_handle),
    );
  const wiredLayerEdge = [...incomingEdges]
    .reverse()
    .find((e) => e.target_handle === 'image_2' || e.target_handle === 'layer_image');
  const wiredMaskEdge = [...incomingEdges].reverse().find((e) => e.target_handle === 'mask');
  const wiredLayerId = wiredLayerEdge?.source ?? '';
  const wiredMaskId = wiredMaskEdge?.source ?? '';

  const primaryUpstream =
    (primaryEdge ? nodes.find((n) => n.id === primaryEdge.source) : null) ??
    (selectedNode.parent_node_id
      ? nodes.find((n) => n.id === selectedNode.parent_node_id) ?? null
      : null);

  const baseImageUrl = isEditingExistingNode
    ? primaryUpstream?.image_url ?? selectedNode.source_image_url ?? selectedNode.image_url ?? null
    : selectedNode.image_url ?? null;
  const baseWidth = (isEditingExistingNode ? primaryUpstream?.width : selectedNode.width) || selectedNode.width || 1024;
  const baseHeight = (isEditingExistingNode ? primaryUpstream?.height : selectedNode.height) || selectedNode.height || 1024;

  // Color Correct state
  const [colorParams, setColorParams] = useState<ColorCorrectParams>({ ...DEFAULT_COLOR_CORRECT });
  const [selectedMaskNodeId, setSelectedMaskNodeId] = useState<string>('');

  // Blur state
  const [blurParams, setBlurParams] = useState<BlurParams>({ ...DEFAULT_BLUR });

  // Add Text Styled state
  const [textStyledParams, setTextStyledParams] = useState<AddTextStyledParams>({
    ...DEFAULT_ADD_TEXT_STYLED,
  });

  // Remove Bg state
  const [removeBgModel, setRemoveBgModel] = useState<RemoveBgModelId>('fal-ai/birefnet');
  const [showRemBgAdvanced, setShowRemBgAdvanced] = useState(false);

  // Transform state
  const [transformParams, setTransformParams] = useState<TransformParams>({ ...DEFAULT_TRANSFORM });

  // Blend state
  const [layerNodeId, setLayerNodeId] = useState<string>('');
  const [blendParams, setBlendParams] = useState<BlendParams>({ ...DEFAULT_BLEND });

  const [isCommitting, setIsCommitting] = useState(false);

  // Hydrate or reset tool parameters when switching selected node or active tool
  useEffect(() => {
    onPreviewChange(null);
    if (activeStudioTool === 'none') return;

    const currentEdges = (useStudioStore.getState().activeSession?.edges ?? []).filter(
      (e) => e.target === selectedNode.id,
    );
    const maskEdge = currentEdges.find((e) => e.target_handle === 'mask');
    const layerEdge = currentEdges.find(
      (e) => e.target_handle === 'image_2' || e.target_handle === 'layer_image',
    );

    if (selectedNode.operation === activeStudioTool) {
      setSelectedMaskNodeId(maskEdge?.source ?? '');
      if (activeStudioTool === 'color_correct') {
        setColorParams({
          ...DEFAULT_COLOR_CORRECT,
          ...(selectedNode.tool_params as Partial<ColorCorrectParams>),
        });
      } else if (activeStudioTool === 'blur') {
        setBlurParams({
          ...DEFAULT_BLUR,
          ...(selectedNode.tool_params as Partial<BlurParams>),
        });
      } else if (activeStudioTool === 'add_text_styled') {
        setTextStyledParams({
          ...DEFAULT_ADD_TEXT_STYLED,
          ...(selectedNode.tool_params as Partial<AddTextStyledParams>),
        });
      } else if (activeStudioTool === 'transform') {
        setTransformParams({
          ...DEFAULT_TRANSFORM,
          ...(selectedNode.tool_params as Partial<TransformParams>),
        });
      } else if (activeStudioTool === 'blend') {
        setBlendParams({
          ...DEFAULT_BLEND,
          ...(selectedNode.tool_params as Partial<BlendParams>),
        });
        if (layerEdge?.source) setLayerNodeId(layerEdge.source);
      } else if (activeStudioTool === 'remove_bg') {
        if (
          selectedNode.model_id === 'fal-ai/birefnet/v2' ||
          selectedNode.model_id === 'fal-ai/bria/background/remove'
        ) {
          setRemoveBgModel(selectedNode.model_id);
        } else {
          setRemoveBgModel('fal-ai/birefnet');
        }
      }
    } else {
      setSelectedMaskNodeId('');
      setColorParams({ ...DEFAULT_COLOR_CORRECT });
      setBlurParams({ ...DEFAULT_BLUR });
      setTextStyledParams({ ...DEFAULT_ADD_TEXT_STYLED });
      setTransformParams({ ...DEFAULT_TRANSFORM });
      setBlendParams({ ...DEFAULT_BLEND });
    }
  }, [activeStudioTool, selectedNode.id, selectedNode.operation, onPreviewChange]);

  // Keep Overlay Layer (image_2) and Mask dropdowns synced whenever Canvas edges change
  useEffect(() => {
    if (!isEditingExistingNode) return;
    if (activeStudioTool === 'blend' && wiredLayerId) {
      setLayerNodeId(wiredLayerId);
    }
    setSelectedMaskNodeId(wiredMaskId);
  }, [isEditingExistingNode, activeStudioTool, wiredLayerId, wiredMaskId]);

  const effectiveLayerNodeId =
    layerNodeId || (isEditingExistingNode ? wiredLayerId : '') || imageNodes[0]?.id || allImageNodes[0]?.id || '';

  // Default layer selection for Blend
  useEffect(() => {
    if (activeStudioTool === 'blend' && !layerNodeId && effectiveLayerNodeId) {
      setLayerNodeId(effectiveLayerNodeId);
    }
  }, [activeStudioTool, layerNodeId, effectiveLayerNodeId]);

  // Live 60fps preview computation (renders against upstream source when re-editing an effect node!)
  useEffect(() => {
    if (!baseImageUrl || activeStudioTool === 'none' || activeStudioTool === 'remove_bg') {
      return;
    }
    let cancelled = false;

    const runPreview = async () => {
      const maskNode = maskCandidates.find((m) => m.id === selectedMaskNodeId);
      const maskUrl = maskNode ? maskNode.mask_url ?? maskNode.image_url : null;

      if (activeStudioTool === 'color_correct') {
        const url = await renderColorCorrect(baseImageUrl, colorParams, maskUrl);
        if (!cancelled) onPreviewChange(url);
      } else if (activeStudioTool === 'blur') {
        const url = await renderBlur(baseImageUrl, blurParams, maskUrl);
        if (!cancelled) onPreviewChange(url);
      } else if (activeStudioTool === 'add_text_styled') {
        const url = await renderAddTextStyled(baseImageUrl, textStyledParams);
        if (!cancelled) onPreviewChange(url);
      } else if (activeStudioTool === 'transform') {
        const url = await renderTransform(baseImageUrl, transformParams, baseWidth, baseHeight);
        if (!cancelled) onPreviewChange(url);
      } else if (activeStudioTool === 'blend') {
        const layerNode = allImageNodes.find((n) => n.id === effectiveLayerNodeId);
        if (!layerNode?.image_url) return;

        const url = await renderBlendImages(
          baseImageUrl,
          layerNode.image_url,
          blendParams,
          maskUrl,
        );
        if (!cancelled) onPreviewChange(url);
      }
    };

    void runPreview();
    return () => {
      cancelled = true;
    };
  }, [
    activeStudioTool,
    baseImageUrl,
    baseWidth,
    baseHeight,
    colorParams,
    blurParams,
    textStyledParams,
    transformParams,
    blendParams,
    effectiveLayerNodeId,
    selectedMaskNodeId,
  ]);

  if (activeStudioTool === 'none') return null;

  const syncMaskEdgeOnExisting = async (nodeId: string, maskNode: GenerationNode | undefined) => {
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
  };

  const handleCommitColorCorrect = async (asNew = false) => {
    const srcUrl = asNew ? selectedNode.image_url : baseImageUrl;
    if (!srcUrl) return;
    setIsCommitting(true);
    const maskNode = maskCandidates.find((m) => m.id === selectedMaskNodeId);
    const maskUrl = maskNode ? maskNode.mask_url ?? maskNode.image_url : null;
    const baked = await renderColorCorrect(srcUrl, colorParams, maskUrl);

    if (isEditingExistingNode && !asNew) {
      await updateToolNodeParams(selectedNode.id, { ...colorParams }, baked);
      await syncMaskEdgeOnExisting(selectedNode.id, maskNode);
      setIsCommitting(false);
      onPreviewChange(null);
      return;
    }

    const created = await addModularNode('color_correct', {
      parentNodeId: selectedNode.id,
      targetHandle: 'image',
      toolParams: { ...colorParams },
      bakedImageDataUrl: baked,
    });
    if (created && maskNode) {
      await connectCanvasEdge(maskNode.id, created.id, maskNode.mask_url ? 'mask' : 'image', 'mask');
    }
    setIsCommitting(false);
    onPreviewChange(null);
  };

  const handleCommitBlur = async (asNew = false) => {
    const srcUrl = asNew ? selectedNode.image_url : baseImageUrl;
    if (!srcUrl) return;
    setIsCommitting(true);
    const maskNode = maskCandidates.find((m) => m.id === selectedMaskNodeId);
    const maskUrl = maskNode ? maskNode.mask_url ?? maskNode.image_url : null;
    const baked = await renderBlur(srcUrl, blurParams, maskUrl);

    if (isEditingExistingNode && !asNew) {
      await updateToolNodeParams(selectedNode.id, { ...blurParams }, baked);
      await syncMaskEdgeOnExisting(selectedNode.id, maskNode);
      setIsCommitting(false);
      onPreviewChange(null);
      return;
    }

    const created = await addModularNode('blur', {
      parentNodeId: selectedNode.id,
      targetHandle: 'image',
      toolParams: { ...blurParams },
      bakedImageDataUrl: baked,
    });
    if (created && maskNode) {
      await connectCanvasEdge(maskNode.id, created.id, maskNode.mask_url ? 'mask' : 'image', 'mask');
    }
    setIsCommitting(false);
    onPreviewChange(null);
  };

  const handleCommitAddTextStyled = async (asNew = false) => {
    const srcUrl = asNew ? selectedNode.image_url : baseImageUrl;
    if (!srcUrl) return;
    setIsCommitting(true);
    const baked = await renderAddTextStyled(srcUrl, textStyledParams);

    if (isEditingExistingNode && !asNew) {
      useStudioStore.getState().updateLocalNodeData(selectedNode.id, {
        prompt: textStyledParams.text,
      });
      await updateToolNodeParams(selectedNode.id, { ...textStyledParams }, baked);
      setIsCommitting(false);
      onPreviewChange(null);
      return;
    }

    await addModularNode('add_text_styled', {
      parentNodeId: selectedNode.id,
      targetHandle: 'image',
      prompt: textStyledParams.text,
      toolParams: { ...textStyledParams },
      bakedImageDataUrl: baked,
    });
    setIsCommitting(false);
    onPreviewChange(null);
  };

  const handleCommitRemoveBg = async (asNew = false) => {
    setIsCommitting(true);
    if (isEditingExistingNode && !asNew && primaryUpstream) {
      await runRemoveBackground(primaryUpstream.id, selectedNode.id, removeBgModel);
      setIsCommitting(false);
      onPreviewChange(null);
      return;
    }
    await runRemoveBackground(selectedNode.id, null, removeBgModel);
    setIsCommitting(false);
    onPreviewChange(null);
  };

  const handleCommitTransform = async (asNew = false) => {
    const srcUrl = asNew ? selectedNode.image_url : baseImageUrl;
    if (!srcUrl) return;
    setIsCommitting(true);
    const baked = await renderTransform(
      srcUrl,
      transformParams,
      asNew ? selectedNode.width || 1024 : baseWidth,
      asNew ? selectedNode.height || 1024 : baseHeight,
    );
    if (isEditingExistingNode && !asNew) {
      await updateToolNodeParams(selectedNode.id, { ...transformParams }, baked);
      setIsCommitting(false);
      onPreviewChange(null);
      return;
    }
    await addModularNode('transform', {
      parentNodeId: selectedNode.id,
      targetHandle: 'input',
      toolParams: { ...transformParams },
      bakedImageDataUrl: baked,
    });
    setIsCommitting(false);
    onPreviewChange(null);
  };

  const handleCommitBlend = async (asNew = false) => {
    const srcUrl = asNew ? selectedNode.image_url : baseImageUrl;
    if (!srcUrl) return;
    const layerNode = allImageNodes.find((n) => n.id === effectiveLayerNodeId);
    if (!layerNode?.image_url) return;
    setIsCommitting(true);

    const maskNode = maskCandidates.find((m) => m.id === selectedMaskNodeId);
    const maskUrl = maskNode ? maskNode.mask_url ?? maskNode.image_url : null;
    const bakedComposite = await renderBlendImages(
      srcUrl,
      layerNode.image_url,
      blendParams,
      maskUrl,
    );

    if (isEditingExistingNode && !asNew) {
      await updateToolNodeParams(selectedNode.id, { ...blendParams }, bakedComposite);
      await connectCanvasEdge(layerNode.id, selectedNode.id, 'image', 'image_2');
      await syncMaskEdgeOnExisting(selectedNode.id, maskNode);
      setIsCommitting(false);
      onPreviewChange(null);
      return;
    }

    const blendNode = await addModularNode('blend', {
      parentNodeId: selectedNode.id,
      targetHandle: 'image_1',
      toolParams: { ...blendParams },
      bakedImageDataUrl: bakedComposite,
    });

    if (blendNode) {
      await connectCanvasEdge(layerNode.id, blendNode.id, 'image', 'image_2');
      if (maskNode) {
        await connectCanvasEdge(
          maskNode.id,
          blendNode.id,
          maskNode.mask_url ? 'mask' : 'image',
          'mask',
        );
      }
    }

    setIsCommitting(false);
    onPreviewChange(null);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-brand-mint text-brand-petrol">
            {activeStudioTool === 'color_correct' && <ColorCorrectIcon size={16} />}
            {activeStudioTool === 'blur' && <BlurIcon size={16} />}
            {activeStudioTool === 'add_text_styled' && <AddTextStyledIcon size={16} />}
            {activeStudioTool === 'transform' && <TransformIcon size={16} />}
            {activeStudioTool === 'blend' && <BlendImagesIcon size={16} />}
            {activeStudioTool === 'remove_bg' && <RemoveBgIcon size={16} />}
          </div>
          <div>
            <h3 className="text-xs font-bold text-brand-ink">
              {activeStudioTool === 'color_correct' && 'Post-Processing & Grading'}
              {activeStudioTool === 'blur' && 'Gaussian Blur & Mask'}
              {activeStudioTool === 'add_text_styled' && 'Add Text Styled'}
              {activeStudioTool === 'transform' && 'Transform & Scale'}
              {activeStudioTool === 'blend' && 'Blend & Composite'}
              {activeStudioTool === 'remove_bg' && 'Remove Background (AI)'}
            </h3>
            <span className="text-[10px] font-semibold text-brand-petrol">
              {isEditingExistingNode
                ? `Editing Step #${selectedNode.step_index} In-Place`
                : activeStudioTool === 'remove_bg'
                  ? 'On-Demand AI Segmentation'
                  : 'Live Client Preview • 0.00€ API Spend'}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveStudioTool('none');
            onPreviewChange(null);
          }}
          className="rounded p-1 text-brand-muted hover:bg-white hover:text-brand-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {isEditingExistingNode && (
        <div className="rounded-btn border border-brand-border bg-brand-canvas/60 p-3">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-brand-muted">
            Step Name
          </label>
          <input
            type="text"
            value={selectedNode.label}
            onChange={(e) => updateLocalNodeData(selectedNode.id, { label: e.target.value })}
            onBlur={() => void persistNodePatch(selectedNode.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            className="mt-1 w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink focus:border-brand-petrol focus:outline-none"
          />
          <div className="mt-1 text-[11px] font-semibold text-brand-muted">
            {formatDefaultStepDescription(selectedNode)}
          </div>
        </div>
      )}

      {/* COLOR CORRECT CONTROLS */}
      {activeStudioTool === 'color_correct' && (
        <div className="space-y-2.5 text-xs">
          <div>
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold">Hue</span>
              <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                {colorParams.hue > 0 ? `+${colorParams.hue}°` : `${colorParams.hue}°`}
              </span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={colorParams.hue}
              onChange={(e) => setColorParams({ ...colorParams, hue: Number(e.target.value) })}
              className="w-full accent-brand-petrol"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold">Saturation</span>
              <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                {colorParams.saturation}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={colorParams.saturation}
              onChange={(e) =>
                setColorParams({ ...colorParams, saturation: Number(e.target.value) })
              }
              className="w-full accent-brand-petrol"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold">Brightness</span>
              <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                {colorParams.brightness}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={colorParams.brightness}
              onChange={(e) =>
                setColorParams({ ...colorParams, brightness: Number(e.target.value) })
              }
              className="w-full accent-brand-petrol"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold">Contrast</span>
              <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                {colorParams.contrast}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={colorParams.contrast}
              onChange={(e) =>
                setColorParams({ ...colorParams, contrast: Number(e.target.value) })
              }
              className="w-full accent-brand-petrol"
            />
          </div>

          {maskCandidates.length > 0 && (
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Optional Mask</label>
              <select
                value={selectedMaskNodeId}
                onChange={(e) => setSelectedMaskNodeId(e.target.value)}
                className="w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">None (Full Image)</option>
                {maskCandidates.map((m) => (
                  <option key={m.id} value={m.id}>
                    #{m.step_index} {m.label} {m.mask_url ? '(Alpha Matte)' : '(R-Channel)'}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <button
              type="button"
              disabled={isCommitting}
              onClick={() => void handleCommitColorCorrect(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
            >
              {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span>
                {isEditingExistingNode
                  ? `Update Step #${selectedNode.step_index} Color Node`
                  : 'Apply & Commit Color Node'}
              </span>
            </button>
            {isEditingExistingNode && selectedNode.image_url && (
              <button
                type="button"
                disabled={isCommitting}
                onClick={() => void handleCommitColorCorrect(true)}
                className="flex w-full items-center justify-center gap-1 rounded-btn border border-brand-border bg-brand-canvas py-1.5 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft disabled:opacity-50"
              >
                <span>Save as New Downstream Step</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* BLUR CONTROLS */}
      {activeStudioTool === 'blur' && (
        <div className="space-y-3 text-xs">
          <div>
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold">Blur Radius</span>
              <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                {blurParams.radius}px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              value={blurParams.radius}
              onChange={(e) => setBlurParams({ ...blurParams, radius: Number(e.target.value) })}
              className="w-full accent-brand-petrol"
            />
          </div>

          {maskCandidates.length > 0 && (
            <div className="space-y-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Optional Mask</label>
                <select
                  value={selectedMaskNodeId}
                  onChange={(e) => setSelectedMaskNodeId(e.target.value)}
                  className="w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">None (Full Image)</option>
                  {maskCandidates.map((m) => (
                    <option key={m.id} value={m.id}>
                      #{m.step_index} {m.label} {m.mask_url ? '(Alpha Matte)' : '(R-Channel)'}
                    </option>
                  ))}
                </select>
              </div>
              {selectedMaskNodeId && (
                <label className="flex items-center gap-2 text-[11px] font-semibold text-brand-ink">
                  <input
                    type="checkbox"
                    checked={blurParams.invertMask}
                    onChange={(e) => setBlurParams({ ...blurParams, invertMask: e.target.checked })}
                    className="accent-brand-petrol"
                  />
                  <span>Invert Mask (Blur Background)</span>
                </label>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <button
              type="button"
              disabled={isCommitting}
              onClick={() => void handleCommitBlur(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
            >
              {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span>
                {isEditingExistingNode
                  ? `Update Step #${selectedNode.step_index} Blur Node`
                  : 'Apply & Commit Blur Node'}
              </span>
            </button>
            {isEditingExistingNode && selectedNode.image_url && (
              <button
                type="button"
                disabled={isCommitting}
                onClick={() => void handleCommitBlur(true)}
                className="flex w-full items-center justify-center gap-1 rounded-btn border border-brand-border bg-brand-canvas py-1.5 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft disabled:opacity-50"
              >
                <span>Save as New Downstream Step</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ADD TEXT STYLED CONTROLS */}
      {activeStudioTool === 'add_text_styled' && (
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-[11px] font-semibold">Overlay Text</label>
            <textarea
              rows={2}
              value={textStyledParams.text}
              onChange={(e) => setTextStyledParams({ ...textStyledParams, text: e.target.value })}
              placeholder="Enter campaign headline..."
              className="w-full resize-none rounded-btn border border-brand-border bg-white p-2 text-xs focus:border-brand-petrol focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Text Color</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={textStyledParams.color}
                  onChange={(e) =>
                    setTextStyledParams({ ...textStyledParams, color: e.target.value })
                  }
                  className="h-8 w-10 cursor-pointer rounded border border-brand-border bg-white p-0.5"
                />
                <span className="font-mono text-[11px] text-brand-muted">
                  {textStyledParams.color}
                </span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Font Family</label>
              <select
                value={textStyledParams.fontFamily}
                onChange={(e) =>
                  setTextStyledParams({
                    ...textStyledParams,
                    fontFamily: e.target.value as AddTextStyledParams['fontFamily'],
                  })
                }
                className="w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs"
              >
                <option value="Archivo Variable, sans-serif">Archivo</option>
                <option value="sans-serif">Sans-Serif</option>
                <option value="Georgia, serif">Georgia Serif</option>
                <option value="Courier New, monospace">Monospace</option>
                <option value="Impact, sans-serif">Display (Impact)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Weight</label>
              <select
                value={textStyledParams.fontWeight}
                onChange={(e) =>
                  setTextStyledParams({
                    ...textStyledParams,
                    fontWeight: e.target.value as AddTextStyledParams['fontWeight'],
                  })
                }
                className="w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs"
              >
                <option value="400">400</option>
                <option value="500">500</option>
                <option value="600">600</option>
                <option value="700">700</option>
                <option value="800">800</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() =>
                  setTextStyledParams({ ...textStyledParams, bold: !textStyledParams.bold })
                }
                className={`h-8 w-full rounded-btn border text-xs font-bold ${
                  textStyledParams.bold
                    ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                    : 'border-brand-border bg-white text-brand-ink'
                }`}
              >
                Bold
              </button>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() =>
                  setTextStyledParams({ ...textStyledParams, italic: !textStyledParams.italic })
                }
                className={`h-8 w-full rounded-btn border text-xs italic font-semibold ${
                  textStyledParams.italic
                    ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                    : 'border-brand-border bg-white text-brand-ink'
                }`}
              >
                Italic
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold">Alignment</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['left', 'center', 'right'] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  onClick={() => setTextStyledParams({ ...textStyledParams, align: al })}
                  className={`rounded-btn border py-1.5 text-xs font-bold capitalize ${
                    textStyledParams.align === al
                      ? 'border-brand-petrol bg-brand-petrol text-white'
                      : 'border-brand-border bg-white text-brand-ink hover:bg-brand-mintSoft'
                  }`}
                >
                  {al}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold">Scale</span>
              <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                {textStyledParams.scale.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.5}
              step={0.05}
              value={textStyledParams.scale}
              onChange={(e) =>
                setTextStyledParams({ ...textStyledParams, scale: Number(e.target.value) })
              }
              className="w-full accent-brand-petrol"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold">Pos X</span>
                <span className="font-mono text-brand-muted">{textStyledParams.positionX}%</span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                value={textStyledParams.positionX}
                onChange={(e) =>
                  setTextStyledParams({ ...textStyledParams, positionX: Number(e.target.value) })
                }
                className="w-full accent-brand-petrol"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold">Pos Y</span>
                <span className="font-mono text-brand-muted">{textStyledParams.positionY}%</span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                value={textStyledParams.positionY}
                onChange={(e) =>
                  setTextStyledParams({ ...textStyledParams, positionY: Number(e.target.value) })
                }
                className="w-full accent-brand-petrol"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              disabled={isCommitting}
              onClick={() => void handleCommitAddTextStyled(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
            >
              {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span>
                {isEditingExistingNode
                  ? `Update Step #${selectedNode.step_index} Text Node`
                  : 'Apply & Commit Text Node'}
              </span>
            </button>
            {isEditingExistingNode && selectedNode.image_url && (
              <button
                type="button"
                disabled={isCommitting}
                onClick={() => void handleCommitAddTextStyled(true)}
                className="flex w-full items-center justify-center gap-1 rounded-btn border border-brand-border bg-brand-canvas py-1.5 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft disabled:opacity-50"
              >
                <span>Save as New Downstream Step</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* REMOVE BACKGROUND SETTINGS */}
      {activeStudioTool === 'remove_bg' && (
        <div className="space-y-3 text-xs">
          <div className="rounded-btn border border-brand-petrol/30 bg-brand-mintSoft/70 p-3">
            <div className="text-[11px] font-bold text-brand-petrol">Pre-Selected Model</div>
            <div className="mt-0.5 font-bold text-brand-ink">
              {removeBgModel === 'fal-ai/birefnet'
                ? 'BiRefNet (Fast) • ~0.001€'
                : removeBgModel === 'fal-ai/birefnet/v2'
                  ? 'BiRefNet v2 (Fine Edges) • ~0.002€'
                  : 'Bria Commercial Cutout • ~0.018€'}
            </div>
            <p className="mt-1 text-[11px] text-brand-muted">
              Extracts a transparent RGBA cutout and grayscale alpha matte mask on fal.ai.
            </p>
          </div>

          <div className="rounded-btn border border-brand-border bg-brand-canvas/40 p-2.5">
            <button
              type="button"
              onClick={() => setShowRemBgAdvanced((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-bold text-brand-ink"
            >
              <span>Advanced Options</span>
              {showRemBgAdvanced ? (
                <ChevronDown className="h-3.5 w-3.5 text-brand-petrol" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-brand-petrol" />
              )}
            </button>

            {showRemBgAdvanced && (
              <div className="mt-2.5 space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wide text-brand-muted">
                  Segmentation Model
                </label>
                <select
                  value={removeBgModel}
                  onChange={(e) => setRemoveBgModel(e.target.value as RemoveBgModelId)}
                  className="w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="fal-ai/birefnet">BiRefNet (Fast Default) — ~0.001€</option>
                  <option value="fal-ai/birefnet/v2">BiRefNet v2 (Fine Hair & Fur) — ~0.002€</option>
                  <option value="fal-ai/bria/background/remove">
                    Bria Commercial Cutout — ~0.018€
                  </option>
                </select>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={isCommitting}
            onClick={() => void handleCommitRemoveBg(false)}
            className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
          >
            {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            <span>
              {isEditingExistingNode
                ? `Re-Run Step #${selectedNode.step_index} Remove Bg`
                : 'Apply & Commit Remove Bg'}
            </span>
          </button>
        </div>
      )}

      {/* TRANSFORM CONTROLS */}
      {activeStudioTool === 'transform' && (
        <div className="space-y-2.5 text-xs">
          <div>
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold">Scale</span>
              <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                {transformParams.scale.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.05}
              value={transformParams.scale}
              onChange={(e) =>
                setTransformParams({ ...transformParams, scale: Number(e.target.value) })
              }
              className="w-full accent-brand-petrol"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold">Offset X (px)</label>
              <input
                type="number"
                value={transformParams.x}
                onChange={(e) =>
                  setTransformParams({ ...transformParams, x: Number(e.target.value) })
                }
                className="mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold">Offset Y (px)</label>
              <input
                type="number"
                value={transformParams.y}
                onChange={(e) =>
                  setTransformParams({ ...transformParams, y: Number(e.target.value) })
                }
                className="mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1 text-xs"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px]">
              <span className="font-semibold">Rotation</span>
              <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                {transformParams.rotation}°
              </span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={transformParams.rotation}
              onChange={(e) =>
                setTransformParams({ ...transformParams, rotation: Number(e.target.value) })
              }
              className="w-full accent-brand-petrol"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTransformParams({ ...transformParams, flipH: !transformParams.flipH })}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-btn border py-1.5 text-[11px] font-bold ${
                transformParams.flipH
                  ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white text-brand-ink'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              <span>Flip H</span>
            </button>
            <button
              type="button"
              onClick={() => setTransformParams({ ...transformParams, flipV: !transformParams.flipV })}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-btn border py-1.5 text-[11px] font-bold ${
                transformParams.flipV
                  ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white text-brand-ink'
              }`}
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
              <span>Flip V</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              disabled={isCommitting}
              onClick={() => void handleCommitTransform(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
            >
              {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span>
                {isEditingExistingNode
                  ? `Update Step #${selectedNode.step_index} Transform Node`
                  : 'Apply & Commit Transform Node'}
              </span>
            </button>
            {isEditingExistingNode && selectedNode.image_url && (
              <button
                type="button"
                disabled={isCommitting}
                onClick={() => void handleCommitTransform(true)}
                className="flex w-full items-center justify-center gap-1 rounded-btn border border-brand-border bg-brand-canvas py-1.5 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft disabled:opacity-50"
              >
                <span>Save as New Downstream Step</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* BLEND & COMPOSITE CONTROLS */}
      {activeStudioTool === 'blend' && (
        <div className="space-y-3 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold">Overlay Layer (Image 2)</label>
              <button
                type="button"
                onClick={onTriggerUpload}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-petrol hover:underline"
              >
                <LoadImageIcon size={12} />
                <span>Load Image</span>
              </button>
            </div>
            <select
              value={effectiveLayerNodeId}
              onChange={(e) => {
                const nextId = e.target.value;
                setLayerNodeId(nextId);
                if (isEditingExistingNode && nextId) {
                  void (async () => {
                    await connectCanvasEdge(nextId, selectedNode.id, 'image', 'image_2');
                    const nextLayer = allImageNodes.find((n) => n.id === nextId);
                    if (baseImageUrl && nextLayer?.image_url) {
                      const maskNode = maskCandidates.find((m) => m.id === selectedMaskNodeId);
                      const maskUrl = maskNode ? maskNode.mask_url ?? maskNode.image_url : null;
                      const out = await renderBlendImages(
                        baseImageUrl,
                        nextLayer.image_url,
                        blendParams,
                        maskUrl,
                      );
                      await updateToolNodeParams(selectedNode.id, { ...blendParams }, out);
                    }
                  })();
                }
              }}
              className="w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs"
            >
              {imageNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  #{n.step_index} {n.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold">Blend Mode</label>
              <select
                value={blendParams.blendMode}
                onChange={(e) =>
                  setBlendParams({
                    ...blendParams,
                    blendMode: e.target.value as BlendParams['blendMode'],
                  })
                }
                className="mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs"
              >
                <option value="normal">Normal</option>
                <option value="multiply">Multiply</option>
                <option value="screen">Screen</option>
                <option value="overlay">Overlay</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold">Opacity ({blendParams.opacity}%)</label>
              <input
                type="range"
                min={0}
                max={100}
                value={blendParams.opacity}
                onChange={(e) =>
                  setBlendParams({ ...blendParams, opacity: Number(e.target.value) })
                }
                className="mt-2 w-full accent-brand-petrol"
              />
            </div>
          </div>

          {/* Built-in Overlay Transform Settings (stored directly on Blend node) */}
          <div className="rounded-btn border border-brand-border bg-brand-canvas/40 p-2.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-ink">
              <TransformIcon size={13} className="text-brand-petrol" />
              <span>Transform Overlay (Image 2)</span>
            </div>

            <div>
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold">Scale</span>
                <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                  {(blendParams.scale ?? 1).toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={3.0}
                step={0.05}
                value={blendParams.scale ?? 1}
                onChange={(e) => setBlendParams({ ...blendParams, scale: Number(e.target.value) })}
                className="w-full accent-brand-petrol"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="font-semibold">Pos X</span>
                  <span className="font-mono text-brand-muted">{blendParams.x ?? 0}%</span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  value={blendParams.x ?? 0}
                  onChange={(e) => setBlendParams({ ...blendParams, x: Number(e.target.value) })}
                  className="w-full accent-brand-petrol"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="font-semibold">Pos Y</span>
                  <span className="font-mono text-brand-muted">{blendParams.y ?? 0}%</span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  value={blendParams.y ?? 0}
                  onChange={(e) => setBlendParams({ ...blendParams, y: Number(e.target.value) })}
                  className="w-full accent-brand-petrol"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold">Rotation</span>
                <span className="rounded bg-brand-mint px-1.5 font-mono text-brand-petrol">
                  {blendParams.rotation ?? 0}°
                </span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={blendParams.rotation ?? 0}
                onChange={(e) =>
                  setBlendParams({ ...blendParams, rotation: Number(e.target.value) })
                }
                className="w-full accent-brand-petrol"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBlendParams({ ...blendParams, flipH: !blendParams.flipH })}
                className={`flex-1 inline-flex items-center justify-center gap-1 rounded-btn border py-1.5 text-[11px] font-bold ${
                  blendParams.flipH
                    ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                    : 'border-brand-border bg-white text-brand-ink'
                }`}
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                <span>Flip H</span>
              </button>
              <button
                type="button"
                onClick={() => setBlendParams({ ...blendParams, flipV: !blendParams.flipV })}
                className={`flex-1 inline-flex items-center justify-center gap-1 rounded-btn border py-1.5 text-[11px] font-bold ${
                  blendParams.flipV
                    ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                    : 'border-brand-border bg-white text-brand-ink'
                }`}
              >
                <FlipVertical2 className="h-3.5 w-3.5" />
                <span>Flip V</span>
              </button>
            </div>
          </div>

          {maskCandidates.length > 0 && (
            <div className="space-y-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Optional Mask</label>
                <select
                  value={selectedMaskNodeId}
                  onChange={(e) => setSelectedMaskNodeId(e.target.value)}
                  className="w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">None (Use Image 2 Alpha)</option>
                  {maskCandidates.map((m) => (
                    <option key={m.id} value={m.id}>
                      #{m.step_index} {m.label} {m.mask_url ? '(Alpha Matte)' : '(R-Channel)'}
                    </option>
                  ))}
                </select>
              </div>
              {selectedMaskNodeId && (
                <label className="flex items-center gap-2 text-[11px] font-semibold text-brand-ink">
                  <input
                    type="checkbox"
                    checked={Boolean(blendParams.invertMask)}
                    onChange={(e) =>
                      setBlendParams({ ...blendParams, invertMask: e.target.checked })
                    }
                    className="accent-brand-petrol"
                  />
                  <span>Invert Mask</span>
                </label>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <button
              type="button"
              disabled={isCommitting || !effectiveLayerNodeId}
              onClick={() => void handleCommitBlend(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
            >
              {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span>
                {isEditingExistingNode
                  ? `Update Step #${selectedNode.step_index} Blend Node`
                  : 'Apply & Commit Blend Node'}
              </span>
            </button>
            {isEditingExistingNode && selectedNode.image_url && (
              <button
                type="button"
                disabled={isCommitting || !effectiveLayerNodeId}
                onClick={() => void handleCommitBlend(true)}
                className="flex w-full items-center justify-center gap-1 rounded-btn border border-brand-border bg-brand-canvas py-1.5 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft disabled:opacity-50"
              >
                <span>Save as New Downstream Step</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
