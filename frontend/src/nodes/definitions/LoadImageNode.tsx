import { NodeShell } from '../../components/canvas/NodeShell';
import { LoadImageIcon } from '../../components/icons/StudioIcons';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';

const INPUT_PORTS: readonly PortSpec[] = [];
const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
];

function LoadImageNodeView({ record, isSelected }: CanvasNodeViewProps) {
  return (
    <NodeShell.Root record={record} isSelected={isSelected}>
      <NodeShell.Header
        icon={<LoadImageIcon size={16} className="text-brand-petrol" />}
        subtitle="Client Node • 0.00€"
        showCompareToggle
      />

      <NodeShell.Body>
        <div>
          <NodeShell.ImagePreview
            imageSrc={record.image_url}
            emptyLabel="No image loaded"
          />
          <div className="mt-1">
            <NodeShell.StepSubtitle />
          </div>
          <div className="mt-0.5 truncate text-[10px] text-brand-subtle">
            Supports RGB image or R-channel Mask output
          </div>
        </div>

        <NodeShell.Ports inputs={INPUT_PORTS} outputs={OUTPUT_PORTS} />
        <NodeShell.GenerationFooter showRunButton={false} />
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class LoadImageNodeDefinition extends BaseCanvasNode {
  readonly operation = 'upload' as const;
  readonly title = 'Load Image';
  readonly paletteLabel = 'Load Image';
  readonly category = 'source' as const;
  readonly icon = LoadImageIcon;
  readonly showInCanvasPalette = true;
  readonly Component = LoadImageNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;
}
