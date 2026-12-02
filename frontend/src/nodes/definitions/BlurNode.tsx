import { NodeShell } from '../../components/canvas/NodeShell';
import { BlurIcon } from '../../components/icons/StudioIcons';
import { RangeSliderField } from '../../components/ui/RangeSliderField';
import { useStudioStore } from '../../store/useStudioStore';
import type { BlurParams } from '../../types/studio';
import { CANVAS_PREVIEW_OPTIONS, DEFAULT_BLUR, renderBlur } from '../../utils/imageProcessing';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';
import { useClientToolPreview } from '../useClientToolPreview';
import { useResolvedNodeInputs } from '../useResolvedNodeInputs';

const INPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
  { id: 'mask', label: 'mask', dataType: 'mask', tone: 'mask' },
];

const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
];

function BlurNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const { primaryUrl, maskUrl } = useResolvedNodeInputs(record);

  const blurParams: BlurParams = {
    ...DEFAULT_BLUR,
    ...(record.tool_params as Partial<BlurParams>),
  };

  const { livePreview, handleBakeTool } = useClientToolPreview(
    record,
    async (mode) => {
      if (!primaryUrl) return null;
      return renderBlur(
        primaryUrl,
        blurParams,
        maskUrl,
        mode === 'preview' ? CANVAS_PREVIEW_OPTIONS : undefined,
      );
    },
    [record.tool_params, primaryUrl, maskUrl],
  );

  function updateBlurParam(patch: Partial<BlurParams>): void {
    updateLocalNodeData(record.id, {
      tool_params: { ...blurParams, ...patch },
    });
  }

  return (
    <NodeShell.Root record={record} isSelected={isSelected} hasLivePreview={Boolean(livePreview)}>
      <NodeShell.Header
        icon={<BlurIcon size={16} className="text-brand-petrol" />}
        subtitle="Client Node • 0.00€"
        showCompareToggle
      />

      <NodeShell.Body>
        <div>
          <NodeShell.ImagePreview
            imageSrc={livePreview}
            emptyLabel="Wire an image input to preview"
            checkerboard
          />
          <div className="mt-1">
            <NodeShell.StepSubtitle />
          </div>
        </div>

        <NodeShell.Ports inputs={INPUT_PORTS} outputs={OUTPUT_PORTS} />

        <div className="nodrag nowheel space-y-1.5">
          <RangeSliderField
            label="Blur Radius"
            value={blurParams.radius}
            min={0}
            max={50}
            valueDisplay={`${blurParams.radius}px`}
            compact
            onChange={(radius) => updateBlurParam({ radius })}
          />

          {maskUrl ? (
            <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white">
              <input
                type="checkbox"
                checked={blurParams.invertMask}
                onChange={(e) => updateBlurParam({ invertMask: e.target.checked })}
                className="nodrag accent-white"
              />
              <span>Invert Mask</span>
            </label>
          ) : null}

          <NodeShell.BakeButton
            label="Bake Blur Output"
            disabled={!livePreview}
            onBake={() => void handleBakeTool()}
          />
        </div>
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class BlurNodeDefinition extends BaseCanvasNode {
  readonly operation = 'blur' as const;
  readonly title = 'Blur';
  readonly paletteLabel = 'Blur';
  readonly studioToolbarLabel = 'Blur';
  readonly category = 'tool' as const;
  readonly icon = BlurIcon;
  readonly showInCanvasPalette = true;
  readonly isStudioTool = true;
  readonly Component = BlurNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;

  override getDefaultToolParams(): Record<string, unknown> {
    return { ...DEFAULT_BLUR };
  }
}
