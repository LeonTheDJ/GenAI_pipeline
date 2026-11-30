import { useEffect, useState } from 'react';
import { useStudioStore } from '../../../store/useStudioStore';
import type { BlendParams } from '../../../types/studio';
import { DEFAULT_BLEND, renderBlendImages } from '../../../utils/imageProcessing';
import { BlendImagesIcon, LoadImageIcon, TransformIcon } from '../../icons/StudioIcons';
import { MaskSelectorField } from '../../shared/MaskSelectorField';
import { TransformControlsGroup } from '../../shared/TransformControlsGroup';
import { ToolDrawerShell } from './ToolDrawerShell';
import type { StudioToolSession } from './useStudioToolSession';

export interface BlendDrawerPanelProps {
  session: StudioToolSession;
  onPreviewChange: (previewUrl: string | null) => void;
  onTriggerUpload: () => void;
}

export function BlendDrawerPanel({
  session,
  onPreviewChange,
  onTriggerUpload,
}: BlendDrawerPanelProps) {
  const {
    selectedNode,
    isEditingExistingNode,
    isCommitting,
    baseImageUrl,
    imageNodes,
    allImageNodes,
    maskCandidates,
    wiredLayerId,
    wiredMaskId,
    resolveMaskUrl,
    commitClientTool,
    closeDrawer,
  } = session;

  const connectCanvasEdge = useStudioStore((s) => s.connectCanvasEdge);
  const updateToolNodeParams = useStudioStore((s) => s.updateToolNodeParams);

  const [blendParams, setBlendParams] = useState<BlendParams>(() =>
    isEditingExistingNode
      ? { ...DEFAULT_BLEND, ...(selectedNode.tool_params as Partial<BlendParams>) }
      : { ...DEFAULT_BLEND },
  );
  const [layerNodeId, setLayerNodeId] = useState<string>(() =>
    isEditingExistingNode ? wiredLayerId : '',
  );
  const [selectedMaskNodeId, setSelectedMaskNodeId] = useState<string>(() =>
    isEditingExistingNode ? wiredMaskId : '',
  );

  const effectiveLayerNodeId =
    layerNodeId ||
    (isEditingExistingNode ? wiredLayerId : '') ||
    imageNodes[0]?.id ||
    allImageNodes[0]?.id ||
    '';

  useEffect(() => {
    if (!layerNodeId && effectiveLayerNodeId) {
      setLayerNodeId(effectiveLayerNodeId);
    }
  }, [layerNodeId, effectiveLayerNodeId]);

  useEffect(() => {
    if (!isEditingExistingNode) return;
    if (wiredLayerId) setLayerNodeId(wiredLayerId);
    setSelectedMaskNodeId(wiredMaskId);
  }, [isEditingExistingNode, wiredLayerId, wiredMaskId]);

  useEffect(() => {
    if (!baseImageUrl) return;
    const layerNode = allImageNodes.find((n) => n.id === effectiveLayerNodeId);
    if (!layerNode?.image_url) return;
    let cancelled = false;

    async function runPreview(): Promise<void> {
      const maskUrl = resolveMaskUrl(selectedMaskNodeId);
      const url = await renderBlendImages(
        baseImageUrl!,
        layerNode!.image_url!,
        blendParams,
        maskUrl,
      );
      if (!cancelled) onPreviewChange(url);
    }

    void runPreview();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseImageUrl, effectiveLayerNodeId, blendParams, selectedMaskNodeId]);

  function handleLayerChange(nextLayerId: string): void {
    setLayerNodeId(nextLayerId);
    if (isEditingExistingNode && nextLayerId) {
      void (async () => {
        await connectCanvasEdge(nextLayerId, selectedNode.id, 'image', 'image_2');
        const nextLayer = allImageNodes.find((n) => n.id === nextLayerId);
        if (baseImageUrl && nextLayer?.image_url) {
          const maskUrl = resolveMaskUrl(selectedMaskNodeId);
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
  }

  function handleCommit(asNew: boolean): void {
    const layerNode = allImageNodes.find((n) => n.id === effectiveLayerNodeId);
    if (!layerNode?.image_url) return;
    const maskUrl = resolveMaskUrl(selectedMaskNodeId);

    void commitClientTool({
      operation: 'blend',
      targetHandle: 'image_1',
      toolParams: { ...blendParams },
      asNew,
      layerNodeId: layerNode.id,
      maskNodeId: selectedMaskNodeId,
      renderBaked: (srcUrl) =>
        renderBlendImages(srcUrl, layerNode.image_url!, blendParams, maskUrl),
    });
  }

  const subtitle = isEditingExistingNode
    ? `Editing Step #${selectedNode.step_index} In-Place`
    : 'Live Client Preview • 0.00€ API Spend';

  const primaryLabel = isEditingExistingNode
    ? `Update Step #${selectedNode.step_index} Blend Node`
    : 'Apply & Commit Blend Node';

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<BlendImagesIcon size={16} />}
        title="Blend & Composite"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <ToolDrawerShell.StepName selectedNode={selectedNode} visible={isEditingExistingNode} />

      <div className="space-y-3 text-xs">
        <div>
          <div className="mb-1 flex items-center justify-between">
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
            onChange={(e) => handleLayerChange(e.target.value)}
            className="w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs"
          >
            {imageNodes.map((node) => (
              <option key={node.id} value={node.id}>
                #{node.step_index} {node.label}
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
              onChange={(e) => setBlendParams({ ...blendParams, opacity: Number(e.target.value) })}
              className="mt-2 w-full accent-brand-petrol"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-btn border border-brand-border bg-brand-canvas/40 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-ink">
            <TransformIcon size={13} className="text-brand-petrol" />
            <span>Transform Overlay (Image 2)</span>
          </div>

          <TransformControlsGroup
            values={{
              scale: blendParams.scale ?? 1,
              x: blendParams.x ?? 0,
              y: blendParams.y ?? 0,
              rotation: blendParams.rotation ?? 0,
              flipH: blendParams.flipH,
              flipV: blendParams.flipV,
            }}
            offsetMode="percent"
            scaleMin={0.1}
            scaleMax={3.0}
            onChange={(patch) => setBlendParams({ ...blendParams, ...patch })}
          />
        </div>

        <MaskSelectorField
          maskCandidates={maskCandidates}
          selectedMaskNodeId={selectedMaskNodeId}
          onSelectMaskNode={setSelectedMaskNodeId}
          emptyLabel="None (Use Image 2 Alpha)"
          invertMask={Boolean(blendParams.invertMask)}
          invertLabel="Invert Mask"
          onInvertMaskChange={(invertMask) => setBlendParams({ ...blendParams, invertMask })}
        />

        <ToolDrawerShell.CommitFooter
          primaryLabel={primaryLabel}
          isCommitting={isCommitting}
          disabled={!effectiveLayerNodeId}
          canSaveAsNew={isEditingExistingNode && Boolean(selectedNode.image_url)}
          onCommitPrimary={() => handleCommit(false)}
          onCommitAsNew={() => handleCommit(true)}
        />
      </div>
    </ToolDrawerShell.Root>
  );
}
