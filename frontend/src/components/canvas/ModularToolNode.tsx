import { memo, useEffect, useState } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Check, Loader2, Play, Trash2 } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import type {
  BlendParams,
  ColorCorrectParams,
  GenerationNode,
  TransformParams,
} from '../../types/studio';
import {
  DEFAULT_BLEND,
  DEFAULT_COLOR_CORRECT,
  DEFAULT_TRANSFORM,
  renderBlendImages,
  renderColorCorrect,
  renderTransform,
} from '../../utils/imageProcessing';
import {
  BlendImagesIcon,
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

  const isRunning = record.status === 'running' || generatingNodeIds.includes(record.id);

  // Resolve upstream connected images for this node from session edges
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

  const primaryUrl = primaryUpstream?.image_url ?? record.source_image_url ?? null;
  const layerUrl = layerUpstream?.image_url ?? null;
  const maskUrl = null;

  // Live 60fps Canvas computation for Color Correct, Transform, and Blend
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
  }, [record.operation, record.tool_params, record.image_url, primaryUrl, layerUrl, maskUrl]);

  const iconForOp = () => {
    switch (record.operation) {
      case 'upload':
        return <LoadImageIcon size={16} className="text-brand-petrol" />;
      case 'text':
        return <TextPromptIcon size={16} className="text-brand-petrol" />;
      case 'color_correct':
        return <ColorCorrectIcon size={16} className="text-brand-petrol" />;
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
      {/* Input Handles (Left): 2 singular inputs on Blend (Bild 1 & Bild 2), 1 single input on all others */}
      {(record.operation === 'color_correct' ||
        record.operation === 'transform' ||
        record.operation === 'remove_bg') && (
        <Handle
          type="target"
          position={Position.Left}
          id="input"
          title="Single Image Input (replaces existing wire on drop)"
          className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
        />
      )}

      {record.operation === 'blend' && (
        <>
          <Handle
            type="target"
            position={Position.Left}
            id="image_1"
            style={{ top: '36%' }}
            title="Bild 1 (Base Image — singular input)"
            className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
          />
          <Handle
            type="target"
            position={Position.Left}
            id="image_2"
            style={{ top: '68%' }}
            title="Bild 2 (Overlay Image — singular input)"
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
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white border border-brand-border">
            {iconForOp()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-brand-ink">{record.label}</div>
            <div className="text-[10px] font-semibold text-brand-petrol">
              {record.operation === 'remove_bg' ? 'Local RemBG • 0.00€' : 'Client Node • 0.00€'}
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
            <div className="mt-1 truncate text-[10px] text-brand-muted">
              Supports RGB image or R-channel Mask output
            </div>
          </div>
        )}

        {/* 3. IMAGE PREVIEW FOR PROCESSING NODES */}
        {record.operation !== 'text' && record.operation !== 'upload' && (
          <div className="relative overflow-hidden rounded-btn border border-brand-border bg-brand-canvas">
            {isRunning ? (
              <div className="flex h-36 flex-col items-center justify-center text-brand-petrol">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="mt-1.5 text-[11px] font-bold">Running RemBG locally...</span>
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
        )}

        {/* 4. REMOVE BACKGROUND CONTROLS */}
        {record.operation === 'remove_bg' && (
          <div className="nodrag flex items-center justify-between gap-2">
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
                primaryUpstream && void runRemoveBackground(primaryUpstream.id, record.id)
              }
              className="ml-auto inline-flex items-center gap-1 rounded-btn bg-brand-cta px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
            >
              <Play className="h-3 w-3" />
              <span>Run RemBG</span>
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
