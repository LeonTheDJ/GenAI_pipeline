import { useEffect, useRef, useState } from 'react';
import { NodeShell } from '../../components/canvas/NodeShell';
import { AddTextStyledIcon } from '../../components/icons/StudioIcons';
import { ColorPickerField } from '../../components/ui/ColorPickerField';
import { RangeSliderField } from '../../components/ui/RangeSliderField';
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localText, setLocalText] = useState<string>(textStyledParams.text);

  useEffect(() => {
    if (document.activeElement !== textareaRef.current) {
      setLocalText(textStyledParams.text);
    }
  }, [record.id, textStyledParams.text]);

  useEffect(() => {
    if (textUpstream || localText === textStyledParams.text) return;
    const timer = window.setTimeout(() => {
      updateLocalNodeData(record.id, {
        tool_params: { ...textStyledParams, text: localText },
      });
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localText, record.id, textUpstream]);

  const effectiveText = textUpstream?.prompt ?? localText;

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
            ref={textareaRef}
            rows={2}
            value={effectiveText}
            disabled={Boolean(textUpstream)}
            onChange={(e) => {
              setLocalText(e.target.value);
            }}
            onBlur={() => {
              if (!textUpstream && localText !== textStyledParams.text) {
                updateTextParam({ text: localText });
              }
            }}
            placeholder="Headline text..."
            className="nodrag w-full resize-none rounded border border-white/80 bg-white p-1.5 text-[11px] text-brand-ink disabled:cursor-not-allowed disabled:opacity-75"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <ColorPickerField
              value={textStyledParams.color}
              onChange={(color) => updateTextParam({ color })}
              title="Text Color"
              compact
            />
            <select
              value={textStyledParams.fontFamily}
              onChange={(e) =>
                updateTextParam({
                  fontFamily: e.target.value as AddTextStyledParams['fontFamily'],
                })
              }
              title="Font Family"
              className="nodrag w-full rounded border border-brand-border bg-white px-1.5 py-1 text-[10px] font-semibold text-brand-ink"
            >
              <option value="Archivo Variable, sans-serif">Archivo</option>
              <option value="sans-serif">Sans-Serif</option>
              <option value="Georgia, serif">Georgia Serif</option>
              <option value="Courier New, monospace">Monospace</option>
              <option value="Impact, sans-serif">Display (Impact)</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-1">
            <select
              value={textStyledParams.fontWeight}
              onChange={(e) =>
                updateTextParam({
                  fontWeight: e.target.value as AddTextStyledParams['fontWeight'],
                })
              }
              title="Font Weight"
              className="nodrag rounded border border-brand-border bg-white px-1 py-0.5 text-[10px] font-semibold text-brand-ink"
            >
              <option value="400">400</option>
              <option value="500">500</option>
              <option value="600">600</option>
              <option value="700">700</option>
              <option value="800">800</option>
            </select>
            <button
              type="button"
              onClick={() => updateTextParam({ bold: !textStyledParams.bold })}
              className={`nodrag rounded border py-0.5 text-[10px] font-bold ${
                textStyledParams.bold
                  ? 'border-white bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white text-brand-ink'
              }`}
            >
              Bold
            </button>
            <button
              type="button"
              onClick={() => updateTextParam({ italic: !textStyledParams.italic })}
              className={`nodrag rounded border py-0.5 text-[10px] italic ${
                textStyledParams.italic
                  ? 'border-white bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white text-brand-ink'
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
                    ? 'border-white bg-brand-mint text-brand-petrol'
                    : 'border-brand-border bg-white text-brand-ink'
                }`}
              >
                {align}
              </button>
            ))}
          </div>

          <RangeSliderField
            label="Scale"
            value={textStyledParams.scale}
            min={0.2}
            max={3.5}
            step={0.05}
            valueDisplay={`${textStyledParams.scale.toFixed(2)}x`}
            compact
            onChange={(scale) => updateTextParam({ scale })}
          />

          <div className="grid grid-cols-2 gap-1.5">
            <RangeSliderField
              label="Pos X"
              value={textStyledParams.positionX}
              min={-45}
              max={45}
              valueDisplay={`${textStyledParams.positionX}%`}
              compact
              onChange={(positionX) => updateTextParam({ positionX })}
            />
            <RangeSliderField
              label="Pos Y"
              value={textStyledParams.positionY}
              min={-45}
              max={45}
              valueDisplay={`${textStyledParams.positionY}%`}
              compact
              onChange={(positionY) => updateTextParam({ positionY })}
            />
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
  readonly paletteLabel = 'Add Text Styled';
  readonly studioToolbarLabel = 'Add Text Styled';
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
