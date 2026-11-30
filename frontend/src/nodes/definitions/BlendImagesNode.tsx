import { useEffect, useRef } from 'react';
import { NodeShell } from '../../components/canvas/NodeShell';
import { BlendImagesIcon } from '../../components/icons/StudioIcons';
import { TransformControlsGroup } from '../../components/shared/TransformControlsGroup';
import { RangeSliderField } from '../../components/ui/RangeSliderField';
import { useStudioStore } from '../../store/useStudioStore';
import type { BlendParams, NodeOperation } from '../../types/studio';
import { DEFAULT_BLEND, renderBlendImages } from '../../utils/imageProcessing';
import {
  BaseCanvasNode,
  type CanvasNodeViewProps,
  type PortSpec,
  type ResolvedHandleResult,
} from '../baseNode';
import { useClientToolPreview } from '../useClientToolPreview';
import { useResolvedNodeInputs } from '../useResolvedNodeInputs';

const INPUT_PORTS: readonly PortSpec[] = [
  { id: 'image_1', label: 'image 1', dataType: 'image' },
  { id: 'image_2', label: 'image 2', dataType: 'image', tone: 'alt' },
  { id: 'mask', label: 'mask', dataType: 'mask', tone: 'mask' },
];

const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
];

function BlendImagesNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const updateToolNodeParams = useStudioStore((s) => s.updateToolNodeParams);
  const { primaryUpstream, primaryUrl, layerUpstream, layerUrl, maskUpstream, maskUrl } =
    useResolvedNodeInputs(record);

  const blendParams: BlendParams = {
    ...DEFAULT_BLEND,
    ...(record.tool_params as Partial<BlendParams>),
  };

  const { livePreview, setLivePreview, handleBakeTool } = useClientToolPreview(
    record,
    async () => {
      if (!primaryUrl || !layerUrl) return null;
      return renderBlendImages(primaryUrl, layerUrl, blendParams, maskUrl);
    },
    [record.tool_params, primaryUrl, layerUrl, maskUrl],
  );

  // Auto-bake composite once when wired inputs (image_1, image_2, mask) change
  const wiredBlendSig =
    primaryUrl && layerUrl
      ? `${primaryUpstream?.id ?? ''}:${primaryUrl}|${layerUpstream?.id ?? ''}:${layerUrl}|${maskUpstream?.id ?? ''}:${maskUrl ?? ''}`
      : null;

  const prevWiredBlendSigRef = useRef<string | null>(
    record.image_url && wiredBlendSig ? wiredBlendSig : null,
  );

  useEffect(() => {
    if (!primaryUrl || !layerUrl || !wiredBlendSig) {
      return;
    }
    if (prevWiredBlendSigRef.current === wiredBlendSig && record.image_url) {
      return;
    }
    prevWiredBlendSigRef.current = wiredBlendSig;
    let cancelled = false;

    async function bakeWiredComposite(): Promise<void> {
      const latestNode = useStudioStore
        .getState()
        .activeSession?.nodes.find((n) => n.id === record.id);
      const currentParams: BlendParams = {
        ...DEFAULT_BLEND,
        ...(latestNode?.tool_params as Partial<BlendParams>),
      };
      const compositeUrl = await renderBlendImages(primaryUrl!, layerUrl!, currentParams, maskUrl);
      if (!cancelled) {
        setLivePreview(compositeUrl);
        await updateToolNodeParams(
          record.id,
          currentParams as unknown as Record<string, unknown>,
          compositeUrl,
        );
      }
    }

    void bakeWiredComposite();
    return () => {
      cancelled = true;
    };
  }, [
    record.id,
    record.image_url,
    primaryUrl,
    layerUrl,
    maskUrl,
    wiredBlendSig,
    setLivePreview,
    updateToolNodeParams,
  ]);

  function updateBlendParam(patch: Partial<BlendParams>): void {
    updateLocalNodeData(record.id, {
      tool_params: { ...blendParams, ...patch },
    });
  }

  return (
    <NodeShell.Root record={record} isSelected={isSelected} hasLivePreview={Boolean(livePreview)}>
      <NodeShell.Header
        icon={<BlendImagesIcon size={16} className="text-brand-petrol" />}
        subtitle="Client Node • 0.00€"
        showCompareToggle
      />

      <NodeShell.Body>
        <div>
          <NodeShell.ImagePreview
            imageSrc={livePreview}
            emptyLabel="Wire Base Image & Layer Image to preview composite"
            checkerboard
          />
          <div className="mt-1">
            <NodeShell.StepSubtitle />
          </div>
        </div>

        <NodeShell.Ports inputs={INPUT_PORTS} outputs={OUTPUT_PORTS} />

        <div className="nodrag nowheel space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-brand-muted">Blend Mode</span>
            <select
              value={blendParams.blendMode}
              onChange={(e) =>
                updateBlendParam({ blendMode: e.target.value as BlendParams['blendMode'] })
              }
              className="nodrag rounded border border-brand-border bg-white px-2 py-1 text-[11px] font-semibold"
            >
              <option value="normal">Normal</option>
              <option value="multiply">Multiply</option>
              <option value="screen">Screen</option>
              <option value="overlay">Overlay</option>
            </select>
          </div>

          <RangeSliderField
            label="Opacity"
            value={blendParams.opacity}
            min={0}
            max={100}
            valueDisplay={`${blendParams.opacity}%`}
            compact
            onChange={(opacity) => updateBlendParam({ opacity })}
          />

          <div className="rounded-btn border border-brand-border bg-brand-canvas/50 p-2 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">
              Transform Image 2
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
              compact
              onChange={(patch) => updateBlendParam(patch)}
            />
          </div>

          {maskUrl ? (
            <label className="flex items-center gap-1.5 text-[10px] font-semibold text-brand-ink">
              <input
                type="checkbox"
                checked={Boolean(blendParams.invertMask)}
                onChange={(e) => updateBlendParam({ invertMask: e.target.checked })}
                className="nodrag accent-brand-petrol"
              />
              <span>Invert Mask</span>
            </label>
          ) : null}

          <NodeShell.BakeButton
            label="Bake Composite"
            disabled={!livePreview}
            onBake={() => void handleBakeTool()}
          />
        </div>
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class BlendImagesNodeDefinition extends BaseCanvasNode {
  readonly operation = 'blend' as const;
  readonly title = 'Blend Images';
  readonly paletteLabel = 'Blend';
  readonly studioToolbarLabel = 'Blend Images';
  readonly category = 'tool' as const;
  readonly icon = BlendImagesIcon;
  readonly showInCanvasPalette = true;
  readonly isStudioTool = true;
  readonly Component = BlendImagesNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;

  override getDefaultToolParams(): Record<string, unknown> {
    return { ...DEFAULT_BLEND };
  }

  override normalizeTargetHandle(
    rawHandle: string | null | undefined,
    _sourceOp?: NodeOperation,
  ): string {
    if (rawHandle === 'mask') return 'mask';
    if (rawHandle === 'image_2' || rawHandle === 'layer_image') return 'image_2';
    return 'image_1';
  }

  override resolveConnectTargetHandle(
    rawHandle: string | null | undefined,
    sourceOp: NodeOperation,
    existingTargetHandles?: ReadonlySet<string>,
  ): ResolvedHandleResult {
    if (sourceOp === 'text' || rawHandle === 'text') {
      return {
        handle: null,
        error: 'Blend Images only accepts image or mask inputs.',
      };
    }
    if (rawHandle === 'image_1' || rawHandle === 'image_2' || rawHandle === 'mask') {
      return { handle: rawHandle };
    }
    const nextSlot = existingTargetHandles?.has('image_1') ? 'image_2' : 'image_1';
    return { handle: nextSlot };
  }
}
