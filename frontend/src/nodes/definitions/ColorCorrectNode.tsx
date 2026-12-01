import { NodeShell } from '../../components/canvas/NodeShell';
import { ColorCorrectIcon } from '../../components/icons/StudioIcons';
import { RangeSliderField } from '../../components/ui/RangeSliderField';
import { useStudioStore } from '../../store/useStudioStore';
import type { ColorCorrectParams } from '../../types/studio';
import { DEFAULT_COLOR_CORRECT, renderColorCorrect } from '../../utils/imageProcessing';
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

function ColorCorrectNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const { primaryUrl, maskUrl } = useResolvedNodeInputs(record);

  const colorParams: ColorCorrectParams = {
    ...DEFAULT_COLOR_CORRECT,
    ...(record.tool_params as Partial<ColorCorrectParams>),
  };

  const { livePreview, handleBakeTool } = useClientToolPreview(
    record,
    async () => {
      if (!primaryUrl) return null;
      return renderColorCorrect(primaryUrl, colorParams, maskUrl);
    },
    [record.tool_params, primaryUrl, maskUrl],
  );

  function updateColorParam(patch: Partial<ColorCorrectParams>): void {
    updateLocalNodeData(record.id, {
      tool_params: { ...colorParams, ...patch },
    });
  }

  return (
    <NodeShell.Root record={record} isSelected={isSelected} hasLivePreview={Boolean(livePreview)}>
      <NodeShell.Header
        icon={<ColorCorrectIcon size={16} className="text-brand-petrol" />}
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
            label="Hue"
            value={colorParams.hue}
            min={-180}
            max={180}
            valueDisplay={`${colorParams.hue}°`}
            compact
            onChange={(hue) => updateColorParam({ hue })}
          />
          <RangeSliderField
            label="Saturation"
            value={colorParams.saturation}
            min={0}
            max={200}
            valueDisplay={`${colorParams.saturation}%`}
            compact
            onChange={(saturation) => updateColorParam({ saturation })}
          />
          <RangeSliderField
            label="Brightness"
            value={colorParams.brightness}
            min={0}
            max={200}
            valueDisplay={`${colorParams.brightness}%`}
            compact
            onChange={(brightness) => updateColorParam({ brightness })}
          />
          <RangeSliderField
            label="Contrast"
            value={colorParams.contrast}
            min={0}
            max={200}
            valueDisplay={`${colorParams.contrast}%`}
            compact
            onChange={(contrast) => updateColorParam({ contrast })}
          />

          <NodeShell.BakeButton
            label="Bake Output"
            disabled={!livePreview}
            onBake={() => void handleBakeTool()}
          />
        </div>
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class ColorCorrectNodeDefinition extends BaseCanvasNode {
  readonly operation = 'color_correct' as const;
  readonly title = 'Color Correct';
  readonly paletteLabel = 'Color';
  readonly studioToolbarLabel = 'Color Correct';
  readonly category = 'tool' as const;
  readonly icon = ColorCorrectIcon;
  readonly showInCanvasPalette = true;
  readonly isStudioTool = true;
  readonly Component = ColorCorrectNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;

  override getDefaultToolParams(): Record<string, unknown> {
    return { ...DEFAULT_COLOR_CORRECT };
  }
}
