import { NodeShell } from '../../components/canvas/NodeShell';
import { AddTextStyledIcon } from '../../components/icons/StudioIcons';
import { ColorPickerField } from '../../components/ui/ColorPickerField';
import { useStudioStore } from '../../store/useStudioStore';
import type { AddTextStyledParams } from '../../types/studio';
import { DEFAULT_ADD_TEXT_STYLED, renderAddTextStyled } from '../../utils/imageProcessing';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';
import { useClientToolPreview } from '../useClientToolPreview';
import { useResolvedNodeInputs } from '../useResolvedNodeInputs';

const INPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
  { id: 'text', label: 'text', dataType: 'text', tone: 'alt' },
];

const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
];

const ALIGNMENTS: ReadonlyArray<AddTextStyledParams['align']> = ['left', 'center', 'right'];

function AddTextStyledNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const { primaryUrl, textUpstream } = useResolvedNodeInputs(record);

  const rawParams = record.tool_params as Partial<AddTextStyledParams>;
  const textStyledParams: AddTextStyledParams = {
    ...DEFAULT_ADD_TEXT_STYLED,
    ...rawParams,
  };
  const effectiveText = textUpstream?.prompt ?? textStyledParams.text;

  const { livePreview, handleBakeTool } = useClientToolPreview(
    record,
    async () => {
      if (!primaryUrl) return null;
      return renderAddTextStyled(primaryUrl, { ...textStyledParams, text: effectiveText });
    },
    [record.tool_params, primaryUrl, textUpstream?.prompt],
  );

  function updateTextParam(patch: Partial<AddTextStyledParams>): void {
    updateLocalNodeData(record.id, {
      tool_params: { ...textStyledParams, ...patch },
    });
  }

  return (
    <NodeShell.Root record={record} isSelected={isSelected} hasLivePreview={Boolean(livePreview)}>
      <NodeShell.Header
        icon={<AddTextStyledIcon size={16} className="text-brand-petrol" />}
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
          <textarea
            rows={2}
            value={effectiveText}
            disabled={Boolean(textUpstream)}
            onChange={(e) => updateTextParam({ text: e.target.value })}
            placeholder="Headline text..."
            className="nodrag w-full resize-none rounded border border-brand-border bg-brand-canvas p-1.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-75"
          />

          <div className="grid grid-cols-3 gap-1">
            <ColorPickerField
              value={textStyledParams.color}
              onChange={(color) => updateTextParam({ color })}
              title="Text Color"
              compact
            />
            <button
              type="button"
              onClick={() => updateTextParam({ bold: !textStyledParams.bold })}
              className={`nodrag rounded border text-[10px] font-bold ${
                textStyledParams.bold
                  ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white'
              }`}
            >
              Bold
            </button>
            <button
              type="button"
              onClick={() => updateTextParam({ italic: !textStyledParams.italic })}
              className={`nodrag rounded border text-[10px] italic ${
                textStyledParams.italic
                  ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white'
              }`}
            >
              Italic
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {ALIGNMENTS.map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => updateTextParam({ align })}
                className={`nodrag rounded border py-0.5 text-[10px] font-bold uppercase ${
                  textStyledParams.align === align
                    ? 'border-brand-petrol bg-brand-petrol text-white'
                    : 'border-brand-border bg-white text-brand-ink'
                }`}
              >
                {align}
              </button>
            ))}
          </div>

          <NodeShell.BakeButton
            label="Bake Text Output"
            disabled={!livePreview}
            onBake={() => void handleBakeTool()}
          />
        </div>
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class AddTextStyledNodeDefinition extends BaseCanvasNode {
  readonly operation = 'add_text_styled' as const;
  readonly title = 'Add Text Styled';
  readonly paletteLabel = 'Add Text';
  readonly studioToolbarLabel = 'Add Text';
  readonly category = 'tool' as const;
  readonly icon = AddTextStyledIcon;
  readonly showInCanvasPalette = true;
  readonly isStudioTool = true;
  readonly Component = AddTextStyledNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;

  override getDefaultToolParams(): Record<string, unknown> {
    return { ...DEFAULT_ADD_TEXT_STYLED };
  }
}
