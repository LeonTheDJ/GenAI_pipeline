import { useEffect, useState } from 'react';
import { Check, FlipHorizontal2, FlipVertical2, Loader2, X } from 'lucide-react';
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
  const connectCanvasEdge = useStudioStore((s) => s.connectCanvasEdge);

  const nodes = activeSession?.nodes ?? [];
  const imageNodes = nodes.filter((n) => Boolean(n.image_url) && n.status === 'completed');
  const maskCandidates = nodes.filter(
    (n) => (Boolean(n.mask_url) || n.operation === 'upload') && n.status === 'completed',
  );

  // Color Correct state
  const [colorParams, setColorParams] = useState<ColorCorrectParams>({ ...DEFAULT_COLOR_CORRECT });
  const [selectedMaskNodeId, setSelectedMaskNodeId] = useState<string>('');

  // Transform state
  const [transformParams, setTransformParams] = useState<TransformParams>({ ...DEFAULT_TRANSFORM });

  // Blend state
  const [layerNodeId, setLayerNodeId] = useState<string>('');
  const [blendParams, setBlendParams] = useState<BlendParams>({ ...DEFAULT_BLEND });
  const [blendLayerTransform, setBlendLayerTransform] = useState<TransformParams>({
    ...DEFAULT_TRANSFORM,
  });

  const [isCommitting, setIsCommitting] = useState(false);

  // Reset tool preview when switching tool or node
  useEffect(() => {
    if (activeStudioTool === 'none') {
      onPreviewChange(null);
    }
  }, [activeStudioTool, selectedNode.id, onPreviewChange]);

  // Default layer selection for Blend
  useEffect(() => {
    if (activeStudioTool === 'blend' && !layerNodeId) {
      const other = imageNodes.find((n) => n.id !== selectedNode.id) ?? imageNodes[0];
      if (other) setLayerNodeId(other.id);
    }
  }, [activeStudioTool, layerNodeId, imageNodes, selectedNode.id]);

  // Live 60fps preview computation
  useEffect(() => {
    if (!selectedNode.image_url || activeStudioTool === 'none' || activeStudioTool === 'remove_bg') {
      return;
    }
    let cancelled = false;

    const runPreview = async () => {
      const maskNode = maskCandidates.find((m) => m.id === selectedMaskNodeId);
      const maskUrl = maskNode ? maskNode.mask_url ?? maskNode.image_url : null;

      if (activeStudioTool === 'color_correct') {
        const url = await renderColorCorrect(selectedNode.image_url!, colorParams, maskUrl);
        if (!cancelled) onPreviewChange(url);
      } else if (activeStudioTool === 'transform') {
        const url = await renderTransform(
          selectedNode.image_url!,
          transformParams,
          selectedNode.width || 1024,
          selectedNode.height || 1024,
        );
        if (!cancelled) onPreviewChange(url);
      } else if (activeStudioTool === 'blend') {
        const layerNode = imageNodes.find((n) => n.id === layerNodeId);
        if (!layerNode?.image_url) return;

        const hasLayerTransform =
          blendLayerTransform.x !== 0 ||
          blendLayerTransform.y !== 0 ||
          blendLayerTransform.scale !== 1 ||
          blendLayerTransform.rotation !== 0 ||
          blendLayerTransform.flipH ||
          blendLayerTransform.flipV;

        const effectiveLayerUrl = hasLayerTransform
          ? await renderTransform(
              layerNode.image_url,
              blendLayerTransform,
              selectedNode.width || 1024,
              selectedNode.height || 1024,
            )
          : layerNode.image_url;

        const url = await renderBlendImages(
          selectedNode.image_url!,
          effectiveLayerUrl,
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
    selectedNode.image_url,
    selectedNode.width,
    selectedNode.height,
    colorParams,
    transformParams,
    blendParams,
    blendLayerTransform,
    layerNodeId,
    selectedMaskNodeId,
  ]);

  if (activeStudioTool === 'none') return null;

  const handleCommitColorCorrect = async () => {
    if (!selectedNode.image_url) return;
    setIsCommitting(true);
    const maskNode = maskCandidates.find((m) => m.id === selectedMaskNodeId);
    const maskUrl = maskNode ? maskNode.mask_url ?? maskNode.image_url : null;
    const baked = await renderColorCorrect(selectedNode.image_url, colorParams, maskUrl);

    await addModularNode('color_correct', {
      parentNodeId: selectedNode.id,
      targetHandle: 'input',
      toolParams: { ...colorParams },
      bakedImageDataUrl: baked,
    });
    setIsCommitting(false);
    setActiveStudioTool('none');
    onPreviewChange(null);
  };

  const handleCommitTransform = async () => {
    if (!selectedNode.image_url) return;
    setIsCommitting(true);
    const baked = await renderTransform(
      selectedNode.image_url,
      transformParams,
      selectedNode.width || 1024,
      selectedNode.height || 1024,
    );
    await addModularNode('transform', {
      parentNodeId: selectedNode.id,
      targetHandle: 'input',
      toolParams: { ...transformParams },
      bakedImageDataUrl: baked,
    });
    setIsCommitting(false);
    setActiveStudioTool('none');
    onPreviewChange(null);
  };

  const handleCommitBlend = async () => {
    if (!selectedNode.image_url) return;
    const layerNode = imageNodes.find((n) => n.id === layerNodeId);
    if (!layerNode?.image_url) return;
    setIsCommitting(true);

    const hasLayerTransform =
      blendLayerTransform.x !== 0 ||
      blendLayerTransform.y !== 0 ||
      blendLayerTransform.scale !== 1 ||
      blendLayerTransform.rotation !== 0 ||
      blendLayerTransform.flipH ||
      blendLayerTransform.flipV;

    let effectiveLayerNodeId = layerNode.id;
    let effectiveLayerUrl = layerNode.image_url;

    // Auto-create Transform Node in Canvas DAG when transforming during Blend!
    if (hasLayerTransform) {
      const transformedUrl = await renderTransform(
        layerNode.image_url,
        blendLayerTransform,
        selectedNode.width || 1024,
        selectedNode.height || 1024,
      );
      const transformNode = await addModularNode('transform', {
        parentNodeId: layerNode.id,
        targetHandle: 'input',
        toolParams: { ...blendLayerTransform },
        bakedImageDataUrl: transformedUrl,
      });
      if (transformNode) {
        effectiveLayerNodeId = transformNode.id;
        effectiveLayerUrl = transformedUrl;
      }
    }

    const maskNode = maskCandidates.find((m) => m.id === selectedMaskNodeId);
    const maskUrl = maskNode ? maskNode.mask_url ?? maskNode.image_url : null;
    const bakedComposite = await renderBlendImages(
      selectedNode.image_url,
      effectiveLayerUrl,
      blendParams,
      maskUrl,
    );

    const blendNode = await addModularNode('blend', {
      parentNodeId: selectedNode.id,
      targetHandle: 'image_1',
      toolParams: { ...blendParams },
      bakedImageDataUrl: bakedComposite,
    });

    if (blendNode) {
      await connectCanvasEdge(effectiveLayerNodeId, blendNode.id, 'image', 'image_2');
    }

    setIsCommitting(false);
    setActiveStudioTool('none');
    onPreviewChange(null);
  };

  return (
    <div className="border-b border-brand-border bg-brand-mintSoft/40 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-brand-mint text-brand-petrol">
            {activeStudioTool === 'color_correct' && <ColorCorrectIcon size={16} />}
            {activeStudioTool === 'transform' && <TransformIcon size={16} />}
            {activeStudioTool === 'blend' && <BlendImagesIcon size={16} />}
            {activeStudioTool === 'remove_bg' && <RemoveBgIcon size={16} />}
          </div>
          <div>
            <h3 className="text-xs font-bold text-brand-ink">
              {activeStudioTool === 'color_correct' && 'Post-Processing & Grading'}
              {activeStudioTool === 'transform' && 'Transform & Scale'}
              {activeStudioTool === 'blend' && 'Blend & Composite'}
              {activeStudioTool === 'remove_bg' && 'Cutout & Alpha Mask'}
            </h3>
            <span className="text-[10px] font-semibold text-brand-petrol">
              Live Client Preview • 0.00€ API Spend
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

          <button
            type="button"
            disabled={isCommitting}
            onClick={() => void handleCommitColorCorrect()}
            className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
          >
            {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            <span>Apply & Commit Node to Canvas</span>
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

          <button
            type="button"
            disabled={isCommitting}
            onClick={() => void handleCommitTransform()}
            className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
          >
            {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            <span>Apply & Commit Transform Node</span>
          </button>
        </div>
      )}

      {/* BLEND & COMPOSITE CONTROLS */}
      {activeStudioTool === 'blend' && (
        <div className="space-y-2.5 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold">Overlay Layer</label>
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
              value={layerNodeId}
              onChange={(e) => setLayerNodeId(e.target.value)}
              className="w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs"
            >
              {imageNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  #{n.step_index} {n.label}
                </option>
              ))}
            </select>
          </div>

          {/* Embedded Layer Transform Gizmo (Auto-creates Transform Node in Canvas!) */}
          <div className="rounded-btn border border-brand-border bg-white p-2.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-ink">
              <TransformIcon size={13} className="text-brand-petrol" />
              <span>Transform Overlay Layer</span>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <span>Scale ({blendLayerTransform.scale.toFixed(2)}x)</span>
              <input
                type="range"
                min={0.2}
                max={2.5}
                step={0.05}
                value={blendLayerTransform.scale}
                onChange={(e) =>
                  setBlendLayerTransform({
                    ...blendLayerTransform,
                    scale: Number(e.target.value),
                  })
                }
                className="w-32 accent-brand-petrol"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                placeholder="X px"
                value={blendLayerTransform.x}
                onChange={(e) =>
                  setBlendLayerTransform({ ...blendLayerTransform, x: Number(e.target.value) })
                }
                className="rounded border border-brand-border px-2 py-1 text-[11px]"
              />
              <input
                type="number"
                placeholder="Y px"
                value={blendLayerTransform.y}
                onChange={(e) =>
                  setBlendLayerTransform({ ...blendLayerTransform, y: Number(e.target.value) })
                }
                className="rounded border border-brand-border px-2 py-1 text-[11px]"
              />
            </div>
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

          {maskCandidates.length > 0 && (
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Mask (R-Channel / Alpha)</label>
              <select
                value={selectedMaskNodeId}
                onChange={(e) => setSelectedMaskNodeId(e.target.value)}
                className="w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">None</option>
                {maskCandidates.map((m) => (
                  <option key={m.id} value={m.id}>
                    #{m.step_index} {m.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            disabled={isCommitting || !layerNodeId}
            onClick={() => void handleCommitBlend()}
            className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
          >
            {isCommitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            <span>Apply & Commit Blend Node</span>
          </button>
        </div>
      )}
    </div>
  );
}
