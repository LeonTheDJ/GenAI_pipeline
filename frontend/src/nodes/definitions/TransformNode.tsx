import { NodeShell } from '../../components/canvas/NodeShell';
import { TransformIcon } from '../../components/icons/StudioIcons';
import { TransformControlsGroup } from '../../components/shared/TransformControlsGroup';
import { useStudioStore } from '../../store/useStudioStore';
import type { TransformParams } from '../../types/studio';
import { DEFAULT_TRANSFORM, renderTransform } from '../../utils/imageProcessing';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';
import { useClientToolPreview } from '../useClientToolPreview';
import { useResolvedNodeInputs } from '../useResolvedNodeInputs';

const INPUT_PORTS: readonly PortSpec[] = [
  { id: 'input', label: 'image', dataType: 'image' },
];

const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
];

function TransformNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const { primaryUpstream, primaryUrl } = useResolvedNodeInputs(record);

  const transformParams: TransformParams = {
    ...DEFAULT_TRANSFORM,
    ...(record.tool_params as Partial<TransformParams>),
  };

  const targetWidth = primaryUpstream?.width || record.width || 1024;
  const targetHeight = primaryUpstream?.height || record.height || 1024;

  const { livePreview, handleBakeTool } = useClientToolPreview(
    record,
    async () => {
      if (!primaryUrl) return null;
      return renderTransform(primaryUrl, transformParams, targetWidth, targetHeight);
    },
    [record.tool_params, primaryUrl, targetWidth, targetHeight],
  );

  return (
    <NodeShell.Root record={record} isSelected={isSelected} hasLivePreview={Boolean(livePreview)}>
      <NodeShell.Header
        icon={<TransformIcon size={16} className="text-brand-petrol" />}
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
          <TransformControlsGroup
            values={transformParams}
            offsetMode="px"
            scaleMin={0.2}
            scaleMax={3.0}
            compact
            onChange={(patch) =>
              updateLocalNodeData(record.id, {
                tool_params: { ...transformParams, ...patch },
              })
            }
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

export class TransformNodeDefinition extends BaseCanvasNode {
  readonly operation = 'transform' as const;
  readonly title = 'Transform';
  readonly paletteLabel = 'Transform';
  readonly studioToolbarLabel = 'Transform';
  readonly category = 'tool' as const;
  readonly icon = TransformIcon;
  readonly showInCanvasPalette = true;
  readonly isStudioTool = true;
  readonly Component = TransformNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;

  override getDefaultToolParams(): Record<string, unknown> {
    return { ...DEFAULT_TRANSFORM };
  }
}
