import { useEffect, useRef, useState } from 'react';
import { NodeShell } from '../../components/canvas/NodeShell';
import { AddTextStyledIcon } from '../../components/icons/StudioIcons';
import { AddTextStyledControls } from '../../components/shared/AddTextStyledControls';
import { useStudioStore } from '../../store/useStudioStore';
import type { AddTextStyledParams } from '../../types/studio';
import {
  CANVAS_PREVIEW_OPTIONS,
  DEFAULT_ADD_TEXT_STYLED,
  renderAddTextStyled,
} from '../../utils/imageProcessing';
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

function AddTextStyledNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const { primaryUrl, textUpstream } = useResolvedNodeInputs(record);

  const rawParams = record.tool_params as Partial<AddTextStyledParams>;
  const textStyledParams: AddTextStyledParams = {
    ...DEFAULT_ADD_TEXT_STYLED,
    ...rawParams,
  };
  const paramsRef = useRef(textStyledParams);
  paramsRef.current = textStyledParams;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localText, setLocalText] = useState<string>(textStyledParams.text);

  useEffect(() => {
    if (document.activeElement !== textareaRef.current) {
      setLocalText(textStyledParams.text);
    }
  }, [record.id, textStyledParams.text]);

  useEffect(() => {
    if (textUpstream || localText === paramsRef.current.text) return;
    const timer = window.setTimeout(() => {
      updateLocalNodeData(record.id, {
        tool_params: { ...paramsRef.current, text: localText },
      });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [localText, record.id, textUpstream, updateLocalNodeData]);

  const effectiveText = textUpstream?.prompt ?? localText;

  const { livePreview, handleBakeTool } = useClientToolPreview(
    record,
    async (mode) => {
      if (!primaryUrl) return null;
      return renderAddTextStyled(
        primaryUrl,
        { ...textStyledParams, text: effectiveText },
        mode === 'preview' ? CANVAS_PREVIEW_OPTIONS : undefined,
      );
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
          <AddTextStyledControls
            values={textStyledParams}
            textValue={effectiveText}
            textDisabled={Boolean(textUpstream)}
            textareaRef={textareaRef}
            compact
            onTextChange={setLocalText}
            onTextBlur={() => {
              if (!textUpstream && localText !== textStyledParams.text) {
                updateTextParam({ text: localText });
              }
            }}
            onChange={updateTextParam}
          />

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
