import { memo, useEffect, useState } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Check, Loader2, Play, Trash2 } from 'lucide-react';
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
  TextPromptIcon,
  TransformIcon,
} from '../icons/StudioIcons';

export type ModularToolFlowData = {
  record: GenerationNode;
  isSelected: boolean;
};

export type ModularToolFlowNode = Node<ModularToolFlowData, 'modularTool'>;

function ModularToolNodeComponent({ data }: NodeProps<ModularToolFlowNode>) {
  const { record, isSelected } = data;
  const activeSession = useStudioStore((s) => s.activeSession);
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const updateToolNodeParams = useStudioStore((s) => s.updateToolNodeParams);
  const runRemoveBackground = useStudioStore((s) => s.runRemoveBackground);
  const deleteCanvasNode = useStudioStore((s) => s.deleteCanvasNode);
  const generatingNodeIds = useStudioStore((s) => s.generatingNodeIds);

  const [livePreview, setLivePreview] = useState<string | null>(record.image_url ?? null);
  const [showMaskPreview, setShowMaskPreview] = useState(false);
  const [showRemBgAdvanced, setShowRemBgAdvanced] = useState(false);
  const [remBgModel, setRemBgModel] = useState<RemoveBgModelId>(
    (record.model_id as RemoveBgModelId) === 'fal-ai/birefnet/v2' ||
      (record.model_id as RemoveBgModelId) === 'fal-ai/bria/background/remove'
      ? (record.model_id as RemoveBgModelId)
      : 'fal-ai/birefnet',
  );

  const isRunning = record.status === 'running' || generatingNodeIds.includes(record.id);

  // Resolve upstream connected images/masks/text for this node from session edges
  const incomingEdges = (activeSession?.edges ?? []).filter((e) => e.target === record.id);
  const getUpstreamNode = (handleNames: (string | null | undefined)[]) => {
    const edge = incomingEdges.find((e) => handleNames.includes(e.target_handle));
    if (!edge) return null;
    return activeSession?.nodes.find((n) => n.id === edge.source) ?? null;
  };

  const primaryUpstream =
    getUpstreamNode(['input', 'image_1', 'image', 'base_image', null, undefined]) ??
    (record.parent_node_id
      ? activeSession?.nodes.find((n) => n.id === record.parent_node_id) ?? null
      : null);
  const layerUpstream = getUpstreamNode(['image_2', 'layer_image']);
  const maskUpstream = getUpstreamNode(['mask']);
  const textUpstream = getUpstreamNode(['text']);

  const primaryUrl = primaryUpstream?.image_url ?? record.source_image_url ?? null;
  const layerUrl = layerUpstream?.image_url ?? null;
  const maskUrl = maskUpstream?.mask_url ?? maskUpstream?.image_url ?? null;

  // Live 60fps Canvas computation for Color Correct, Blur, Add Text Styled, Transform, and Blend
  useEffect(() => {
    let cancelled = false;
    const compute = async () => {
      if (record.operation === 'color_correct' && primaryUrl) {
        const params: ColorCorrectParams = {
          ...DEFAULT_COLOR_CORRECT,
          ...(record.tool_params as Partial<ColorCorrectParams>),
        };
        const out = await renderColorCorrect(primaryUrl, params, maskUrl);
        if (!cancelled) setLivePreview(out);
      } else if (record.operation === 'blur' && primaryUrl) {
        const params: BlurParams = {
          ...DEFAULT_BLUR,
          ...(record.tool_params as Partial<BlurParams>),
        };
        const out = await renderBlur(primaryUrl, params, maskUrl);
        if (!cancelled) setLivePreview(out);
      } else if (record.operation === 'add_text_styled' && primaryUrl) {
        const rawParams = record.tool_params as Partial<AddTextStyledParams>;
        const params: AddTextStyledParams = {
          ...DEFAULT_ADD_TEXT_STYLED,
          ...rawParams,
          text: textUpstream?.prompt ?? rawParams?.text ?? DEFAULT_ADD_TEXT_STYLED.text,
        };
        const out = await renderAddTextStyled(primaryUrl, params);
        if (!cancelled) setLivePreview(out);
      } else if (record.operation === 'transform' && primaryUrl) {
        const params: TransformParams = {
          ...DEFAULT_TRANSFORM,
          ...(record.tool_params as Partial<TransformParams>),
        };
        const out = await renderTransform(primaryUrl, params, 512, 512);
        if (!cancelled) setLivePreview(out);
      } else if (record.operation === 'blend' && primaryUrl && layerUrl) {
        const params: BlendParams = {
          ...DEFAULT_BLEND,
          ...(record.tool_params as Partial<BlendParams>),
        };
        const out = await renderBlendImages(primaryUrl, layerUrl, params, maskUrl);
        if (!cancelled) setLivePreview(out);
      } else if (record.image_url) {
        setLivePreview(record.image_url);
      }
    };
    void compute();
    return () => {
      cancelled = true;
    };
  }, [
    record.operation,
    record.tool_params,
    record.image_url,
    primaryUrl,
    layerUrl,
    maskUrl,
    textUpstream?.prompt,
  ]);

  const iconForOp = () => {
    switch (record.operation) {
      case 'upload':
        return <LoadImageIcon size={16} className="text-brand-petrol" />;
      case 'text':
        return <TextPromptIcon size={16} className="text-brand-petrol" />;
      case 'add_text_styled':
        return <AddTextStyledIcon size={16} className="text-brand-petrol" />;
      case 'color_correct':
        return <ColorCorrectIcon size={16} className="text-brand-petrol" />;
      case 'blur':
        return <BlurIcon size={16} className="text-brand-petrol" />;
      case 'transform':
        return <TransformIcon size={16} className="text-brand-petrol" />;
      case 'remove_bg':
        return <RemoveBgIcon size={16} className="text-brand-petrol" />;
      case 'blend':
        return <BlendImagesIcon size={16} className="text-brand-petrol" />;
      default:
        return null;
    }
  };

  const colorParams: ColorCorrectParams = {
    ...DEFAULT_COLOR_CORRECT,
    ...(record.tool_params as Partial<ColorCorrectParams>),
  };

  const blurParams: BlurParams = {
    ...DEFAULT_BLUR,
    ...(record.tool_params as Partial<BlurParams>),
  };

  const textStyledParams: AddTextStyledParams = {
    ...DEFAULT_ADD_TEXT_STYLED,
    ...(record.tool_params as Partial<AddTextStyledParams>),
  };

  const transformParams: TransformParams = {
    ...DEFAULT_TRANSFORM,
    ...(record.tool_params as Partial<TransformParams>),
  };

  const blendParams: BlendParams = {
    ...DEFAULT_BLEND,
    ...(record.tool_params as Partial<BlendParams>),
  };

  const handleBakeTool = async () => {
    if (!livePreview) return;
    await updateToolNodeParams(record.id, record.tool_params ?? {}, livePreview);
  };

  return (
    <div
      className={`w-[320px] rounded-card border bg-white shadow-md transition ${
        isSelected
          ? 'border-2 border-brand-petrol ring-2 ring-brand-mint'
          : 'border-brand-border hover:border-brand-petrol/60'
      }`}
    >
      {/* Input Handles (Left): 1 wire per dot; nodes may expose multiple distinct dots */}
      {(record.operation === 'transform' || record.operation === 'remove_bg') && (
        <Handle
          type="target"
          position={Position.Left}
          id="input"
          title="Single Image Input (replaces existing wire on drop)"
          className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
        />
      )}

      {(record.operation === 'color_correct' || record.operation === 'blur') && (
        <>
          <Handle
            type="target"
            position={Position.Left}
            id="image"
            style={{ top: '36%' }}
            title="Image Input (RGBA — 1 wire)"
            className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
          />
          <Handle
            type="target"
            position={Position.Left}
            id="mask"
            style={{ top: '68%' }}
            title="Mask Input (Grayscale / Alpha — 1 wire)"
            className="!h-3 !w-3 !border-2 !border-brand-ink !bg-brand-mint"
          />
        </>
      )}

      {record.operation === 'add_text_styled' && (
        <>
          <Handle
            type="target"
            position={Position.Left}
            id="image"
            style={{ top: '36%' }}
            title="Base Image Input (RGBA — 1 wire)"
            className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
          />
          <Handle
            type="target"
            position={Position.Left}
            id="text"
            style={{ top: '68%' }}
            title="Optional Text Prompt Input (String — 1 wire)"
            className="!h-3 !w-3 !border-2 !border-brand-petrol !bg-brand-mint"
          />
        </>
      )}

      {record.operation === 'blend' && (
        <>
          <Handle
            type="target"
            position={Position.Left}
            id="image_1"
            style={{ top: '36%' }}
            title="Bild 1 (Base Image — 1 wire)"
            className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
          />
          <Handle
            type="target"
            position={Position.Left}
            id="image_2"
            style={{ top: '68%' }}
            title="Bild 2 (Overlay Image — 1 wire)"
            className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-brand-mint"
          />
        </>
      )}

      {/* Card Header */}
      <div
        className={`flex items-center justify-between rounded-t-[10px] border-b border-brand-border px-3 py-2 ${
          isSelected ? 'bg-brand-mint' : 'bg-brand-mintSoft/70'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 pr-1.5">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white border border-brand-border">
            {iconForOp()}
          </div>
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={record.label}
              aria-label="Node name"
              onChange={(e) => updateLocalNodeData(record.id, { label: e.target.value })}
              onBlur={() => void persistNodePatch(record.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              className="nodrag w-full truncate rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-bold text-brand-ink hover:border-brand-border focus:border-brand-petrol focus:bg-white focus:outline-none"
            />
            <div className="px-1 text-[10px] font-semibold text-brand-petrol">
              {record.operation === 'remove_bg'
                ? `${record.model_name || 'BiRefNet'} • ~${record.estimated_cost_eur.toFixed(3)}€`
                : 'Client Node • 0.00€'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void deleteCanvasNode(record.id)}
          aria-label="Delete node"
          className="nodrag rounded p-1 text-brand-muted hover:bg-white hover:text-red-600"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Node Body */}
      <div className="space-y-2.5 p-3 text-xs">
        {/* 1. TEXT NODE */}
        {record.operation === 'text' && (
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-brand-muted">
              Prompt Snippet
            </label>
            <textarea
              rows={3}
              value={record.prompt}
              onChange={(e) => updateLocalNodeData(record.id, { prompt: e.target.value })}
              onBlur={() => void persistNodePatch(record.id)}
              placeholder="Reusable prompt or negative prompt..."
              className="nodrag nowheel w-full resize-none rounded-btn border border-brand-border bg-brand-canvas p-2 text-xs text-brand-ink focus:border-brand-petrol focus:outline-none"
            />
            <div className="mt-1 text-[10px] font-semibold text-brand-muted">
              {formatDefaultStepDescription(record)}
            </div>
          </div>
        )}

        {/* 2. LOAD IMAGE NODE */}
        {record.operation === 'upload' && (
          <div>
            {record.image_url ? (
              <div className="overflow-hidden rounded-btn border border-brand-border bg-brand-canvas">
                <img
                  src={record.image_url}
                  alt={record.prompt}
                  className="h-36 w-full object-contain"
                />
              </div>
            ) : (
              <div className="rounded-btn border border-dashed border-brand-border p-4 text-center text-[11px] text-brand-muted">
                No image loaded
              </div>
            )}
            <div className="mt-1 text-[10px] font-semibold text-brand-muted">
              {formatDefaultStepDescription(record)}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-brand-subtle">
              Supports RGB image or R-channel Mask output
            </div>
          </div>
        )}

        {/* 3. IMAGE PREVIEW FOR PROCESSING NODES */}
        {record.operation !== 'text' && record.operation !== 'upload' && (
          <div>
            <div className="relative overflow-hidden rounded-btn border border-brand-border bg-brand-canvas">
              {isRunning ? (
                <div className="flex h-36 flex-col items-center justify-center text-brand-petrol">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="mt-1.5 text-[11px] font-bold">Running AI segmentation...</span>
                </div>
              ) : livePreview ? (
                <img
                  src={
                    record.operation === 'remove_bg' && showMaskPreview && record.mask_url
                      ? record.mask_url
                      : livePreview
                  }
                  alt={record.label}
                  className="h-36 w-full object-contain"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
                    backgroundSize: '12px 12px',
                    backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                  }}
                />
              ) : (
                <div className="flex h-28 items-center justify-center px-3 text-center text-[11px] text-brand-muted">
                  {record.operation === 'blend'
                    ? 'Wire Base Image & Layer Image to preview composite'
                    : 'Wire an image input to preview'}
                </div>
              )}
            </div>
            <div className="mt-1 px-0.5 text-[10px] font-semibold text-brand-muted">
              {formatDefaultStepDescription(record)}
            </div>
          </div>
        )}

        {/* 4. REMOVE BACKGROUND CONTROLS */}
        {record.operation === 'remove_bg' && (
          <div className="nodrag nowheel space-y-2">
            <button
              type="button"
              onClick={() => setShowRemBgAdvanced((v) => !v)}
              className="text-[10px] font-bold text-brand-petrol hover:underline"
            >
              {showRemBgAdvanced ? '▾ Hide Advanced Options' : '▸ Advanced Options (Model)'}
            </button>
            {showRemBgAdvanced && (
              <select
                value={remBgModel}
                onChange={(e) => setRemBgModel(e.target.value as RemoveBgModelId)}
                className="w-full rounded border border-brand-border bg-white px-2 py-1 text-[11px] font-semibold"
              >
                <option value="fal-ai/birefnet">BiRefNet Fast (~0.001€)</option>
                <option value="fal-ai/birefnet/v2">BiRefNet v2 Fine Edges (~0.002€)</option>
                <option value="fal-ai/bria/background/remove">Bria Commercial (~0.018€)</option>
              </select>
            )}
            <div className="flex items-center justify-between gap-2">
              {record.mask_url && (
                <button
                  type="button"
                  onClick={() => setShowMaskPreview((v) => !v)}
                  className="rounded-btn border border-brand-border bg-brand-canvas px-2.5 py-1.5 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft"
                >
                  {showMaskPreview ? 'Show Cutout' : 'Show Mask'}
                </button>
              )}
              <button
                type="button"
                disabled={!primaryUpstream || isRunning}
                onClick={() =>
                  primaryUpstream &&
                  void runRemoveBackground(primaryUpstream.id, record.id, remBgModel)
                }
                className="ml-auto inline-flex items-center gap-1 rounded-btn bg-brand-cta px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
              >
                <Play className="h-3 w-3" />
                <span>Run Remove Bg</span>
              </button>
            </div>
          </div>
        )}

        {/* 4B. BLUR CONTROLS */}
        {record.operation === 'blur' && (
          <div className="nodrag nowheel space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-brand-muted">Blur Radius</span>
              <span className="font-mono">{blurParams.radius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              value={blurParams.radius}
              onChange={(e) =>
                updateLocalNodeData(record.id, {
                  tool_params: { ...blurParams, radius: Number(e.target.value) },
                })
              }
              className="w-full accent-brand-petrol"
            />
            {maskUrl && (
              <label className="flex items-center gap-1.5 text-[10px] font-semibold text-brand-ink">
                <input
                  type="checkbox"
                  checked={blurParams.invertMask}
                  onChange={(e) =>
                    updateLocalNodeData(record.id, {
                      tool_params: { ...blurParams, invertMask: e.target.checked },
                    })
                  }
                  className="accent-brand-petrol"
                />
                <span>Invert Mask</span>
              </label>
            )}
            <button
              type="button"
              disabled={!livePreview}
              onClick={() => void handleBakeTool()}
              className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-btn bg-brand-cta py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
            >
              <Check className="h-3 w-3" />
              <span>Bake Blur Output</span>
            </button>
          </div>
        )}

        {/* 4C. ADD TEXT STYLED CONTROLS */}
        {record.operation === 'add_text_styled' && (
          <div className="nodrag nowheel space-y-1.5">
            <textarea
              rows={2}
              value={textUpstream?.prompt ?? textStyledParams.text}
              disabled={Boolean(textUpstream)}
              onChange={(e) =>
                updateLocalNodeData(record.id, {
                  tool_params: { ...textStyledParams, text: e.target.value },
                })
              }
              placeholder="Headline text..."
              className="w-full resize-none rounded border border-brand-border bg-brand-canvas p-1.5 text-[11px]"
            />
            <div className="grid grid-cols-3 gap-1">
              <input
                type="color"
                value={textStyledParams.color}
                onChange={(e) =>
                  updateLocalNodeData(record.id, {
                    tool_params: { ...textStyledParams, color: e.target.value },
                  })
                }
                title="Text Color"
                className="h-6 w-full cursor-pointer rounded border border-brand-border bg-white p-0.5"
              />
              <button
                type="button"
                onClick={() =>
                  updateLocalNodeData(record.id, {
                    tool_params: { ...textStyledParams, bold: !textStyledParams.bold },
                  })
                }
                className={`rounded border text-[10px] font-bold ${
                  textStyledParams.bold
                    ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                    : 'border-brand-border bg-white'
                }`}
              >
                Bold
              </button>
              <button
                type="button"
                onClick={() =>
                  updateLocalNodeData(record.id, {
                    tool_params: { ...textStyledParams, italic: !textStyledParams.italic },
                  })
                }
                className={`rounded border text-[10px] italic ${
                  textStyledParams.italic
                    ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                    : 'border-brand-border bg-white'
                }`}
              >
                Italic
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(['left', 'center', 'right'] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  onClick={() =>
                    updateLocalNodeData(record.id, {
                      tool_params: { ...textStyledParams, align: al },
                    })
                  }
                  className={`rounded border py-0.5 text-[10px] font-bold uppercase ${
                    textStyledParams.align === al
                      ? 'border-brand-petrol bg-brand-petrol text-white'
                      : 'border-brand-border bg-white text-brand-ink'
                  }`}
                >
                  {al}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!livePreview}
              onClick={() => void handleBakeTool()}
              className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-btn bg-brand-cta py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
            >
              <Check className="h-3 w-3" />
              <span>Bake Text Output</span>
            </button>
          </div>
        )}

        {/* 5. COLOR CORRECT CONTROLS */}
        {record.operation === 'color_correct' && (
          <div className="nodrag nowheel space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-brand-muted">Hue</span>
              <span className="font-mono">{colorParams.hue}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={colorParams.hue}
              onChange={(e) =>
                updateLocalNodeData(record.id, {
                  tool_params: { ...colorParams, hue: Number(e.target.value) },
                })
              }
              className="w-full accent-brand-petrol"
            />
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-brand-muted">Saturation</span>
              <span className="font-mono">{colorParams.saturation}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={colorParams.saturation}
              onChange={(e) =>
                updateLocalNodeData(record.id, {
                  tool_params: { ...colorParams, saturation: Number(e.target.value) },
                })
              }
              className="w-full accent-brand-petrol"
            />
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-brand-muted">Brightness</span>
              <span className="font-mono">{colorParams.brightness}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={colorParams.brightness}
              onChange={(e) =>
                updateLocalNodeData(record.id, {
                  tool_params: { ...colorParams, brightness: Number(e.target.value) },
                })
              }
              className="w-full accent-brand-petrol"
            />
            <button
              type="button"
              disabled={!livePreview}
              onClick={() => void handleBakeTool()}
              className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-btn bg-brand-cta py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
            >
              <Check className="h-3 w-3" />
              <span>Bake Output</span>
            </button>
          </div>
        )}

        {/* 6. TRANSFORM CONTROLS */}
        {record.operation === 'transform' && (
          <div className="nodrag nowheel space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-brand-muted">Scale</span>
              <span className="font-mono">{transformParams.scale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.05}
              value={transformParams.scale}
              onChange={(e) =>
                updateLocalNodeData(record.id, {
                  tool_params: { ...transformParams, scale: Number(e.target.value) },
                })
              }
              className="w-full accent-brand-petrol"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <span className="text-[10px] font-bold text-brand-muted">Pos X</span>
                <input
                  type="number"
                  value={transformParams.x}
                  onChange={(e) =>
                    updateLocalNodeData(record.id, {
                      tool_params: { ...transformParams, x: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded border border-brand-border px-1.5 py-0.5 text-[11px]"
                />
              </div>
              <div>
                <span className="text-[10px] font-bold text-brand-muted">Pos Y</span>
                <input
                  type="number"
                  value={transformParams.y}
                  onChange={(e) =>
                    updateLocalNodeData(record.id, {
                      tool_params: { ...transformParams, y: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded border border-brand-border px-1.5 py-0.5 text-[11px]"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={!livePreview}
              onClick={() => void handleBakeTool()}
              className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-btn bg-brand-cta py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
            >
              <Check className="h-3 w-3" />
              <span>Bake Output</span>
            </button>
          </div>
        )}

        {/* 7. BLEND IMAGES CONTROLS */}
        {record.operation === 'blend' && (
          <div className="nodrag nowheel space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-brand-muted">Blend Mode</span>
              <select
                value={blendParams.blendMode}
                onChange={(e) =>
                  updateLocalNodeData(record.id, {
                    tool_params: {
                      ...blendParams,
                      blendMode: e.target.value as BlendParams['blendMode'],
                    },
                  })
                }
                className="rounded border border-brand-border bg-white px-2 py-1 text-[11px] font-semibold"
              >
                <option value="normal">Normal</option>
                <option value="multiply">Multiply</option>
                <option value="screen">Screen</option>
                <option value="overlay">Overlay</option>
              </select>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-brand-muted">Opacity</span>
              <span className="font-mono">{blendParams.opacity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={blendParams.opacity}
              onChange={(e) =>
                updateLocalNodeData(record.id, {
                  tool_params: { ...blendParams, opacity: Number(e.target.value) },
                })
              }
              className="w-full accent-brand-petrol"
            />
            <button
              type="button"
              disabled={!livePreview}
              onClick={() => void handleBakeTool()}
              className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-btn bg-brand-cta py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
            >
              <Check className="h-3 w-3" />
              <span>Bake Composite</span>
            </button>
          </div>
        )}
      </div>

      {/* Output Handles (Right) */}
      {record.operation === 'text' ? (
        <Handle
          type="source"
          position={Position.Right}
          id="text"
          title="Text Output (string)"
          className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-brand-mint"
        />
      ) : record.operation === 'remove_bg' ? (
        <>
          <Handle
            type="source"
            position={Position.Right}
            id="image"
            style={{ top: '38%' }}
            title="Cutout Image (RGBA)"
            className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
          />
          <Handle
            type="source"
            position={Position.Right}
            id="mask"
            style={{ top: '68%' }}
            title="Alpha Matte Mask (Grayscale)"
            className="!h-3 !w-3 !border-2 !border-brand-ink !bg-brand-mint"
          />
        </>
      ) : (
        <Handle
          type="source"
          position={Position.Right}
          id="image"
          title="Image Output (RGBA)"
          className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
        />
      )}
    </div>
  );
}

export const ModularToolNode = memo(ModularToolNodeComponent);
