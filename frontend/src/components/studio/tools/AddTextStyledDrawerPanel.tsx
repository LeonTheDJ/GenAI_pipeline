import { useEffect, useState } from 'react';
import type { AddTextStyledParams } from '../../../types/studio';
import { DEFAULT_ADD_TEXT_STYLED, renderAddTextStyled } from '../../../utils/imageProcessing';
import { AddTextStyledIcon } from '../../icons/StudioIcons';
import { ColorPickerField } from '../../ui/ColorPickerField';
import { RangeSliderField } from '../../ui/RangeSliderField';
import { ToolDrawerShell } from './ToolDrawerShell';
import type { StudioToolSession } from './useStudioToolSession';

const ALIGNMENTS: ReadonlyArray<AddTextStyledParams['align']> = ['left', 'center', 'right'];

export interface AddTextStyledDrawerPanelProps {
  session: StudioToolSession;
  onPreviewChange: (previewUrl: string | null) => void;
}

export function AddTextStyledDrawerPanel({
  session,
  onPreviewChange,
}: AddTextStyledDrawerPanelProps) {
  const {
    selectedNode,
    isEditingExistingNode,
    isCommitting,
    baseImageUrl,
    commitClientTool,
    closeDrawer,
  } = session;

  const [textParams, setTextParams] = useState<AddTextStyledParams>(() =>
    isEditingExistingNode
      ? {
          ...DEFAULT_ADD_TEXT_STYLED,
          ...(selectedNode.tool_params as Partial<AddTextStyledParams>),
        }
      : { ...DEFAULT_ADD_TEXT_STYLED },
  );

  useEffect(() => {
    if (!baseImageUrl) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      void (async () => {
        const url = await renderAddTextStyled(baseImageUrl, textParams);
        if (!cancelled) onPreviewChange(url);
      })();
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseImageUrl, textParams]);

  function handleCommit(asNew: boolean): void {
    void commitClientTool({
      operation: 'add_text_styled',
      targetHandle: 'image',
      toolParams: { ...textParams },
      prompt: textParams.text,
      asNew,
      renderBaked: (srcUrl) => renderAddTextStyled(srcUrl, textParams),
    });
  }

  const subtitle = isEditingExistingNode
    ? `Editing Step #${selectedNode.step_index} In-Place`
    : 'Live Client Preview • 0.00€ API Spend';

  const primaryLabel = isEditingExistingNode
    ? `Update Step #${selectedNode.step_index} Text Node`
    : 'Apply & Commit Text Node';

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<AddTextStyledIcon size={16} />}
        title="Add Text Styled"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <ToolDrawerShell.StepName selectedNode={selectedNode} visible={isEditingExistingNode} />

      <div className="space-y-3 text-xs">
        <div>
          <label className="mb-1 block text-[11px] font-semibold">Overlay Text</label>
          <textarea
            rows={2}
            value={textParams.text}
            onChange={(e) => setTextParams({ ...textParams, text: e.target.value })}
            placeholder="Enter campaign headline..."
            className="w-full resize-none rounded-btn border border-brand-border bg-white p-2 text-xs focus:border-brand-petrol focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <ColorPickerField
            label="Text Color"
            value={textParams.color}
            onChange={(color) => setTextParams({ ...textParams, color })}
          />

          <div>
            <label className="mb-1 block text-[11px] font-semibold">Font Family</label>
            <select
              value={textParams.fontFamily}
              onChange={(e) =>
                setTextParams({
                  ...textParams,
                  fontFamily: e.target.value as AddTextStyledParams['fontFamily'],
                })
              }
              className="w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="Archivo Variable, sans-serif">Archivo</option>
              <option value="sans-serif">Sans-Serif</option>
              <option value="Georgia, serif">Georgia Serif</option>
              <option value="Courier New, monospace">Monospace</option>
              <option value="Impact, sans-serif">Display (Impact)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold">Weight</label>
            <select
              value={textParams.fontWeight}
              onChange={(e) =>
                setTextParams({
                  ...textParams,
                  fontWeight: e.target.value as AddTextStyledParams['fontWeight'],
                })
              }
              className="w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="400">400</option>
              <option value="500">500</option>
              <option value="600">600</option>
              <option value="700">700</option>
              <option value="800">800</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setTextParams({ ...textParams, bold: !textParams.bold })}
              className={`h-8 w-full rounded-btn border text-xs font-bold ${
                textParams.bold
                  ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white text-brand-ink'
              }`}
            >
              Bold
            </button>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setTextParams({ ...textParams, italic: !textParams.italic })}
              className={`h-8 w-full rounded-btn border text-xs font-semibold italic ${
                textParams.italic
                  ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white text-brand-ink'
              }`}
            >
              Italic
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold">Alignment</label>
          <div className="grid grid-cols-3 gap-1.5">
            {ALIGNMENTS.map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => setTextParams({ ...textParams, align })}
                className={`rounded-btn border py-1.5 text-xs font-bold capitalize ${
                  textParams.align === align
                    ? 'border-brand-petrol bg-brand-petrol text-white'
                    : 'border-brand-border bg-white text-brand-ink hover:bg-brand-mintSoft'
                }`}
              >
                {align}
              </button>
            ))}
          </div>
        </div>

        <RangeSliderField
          label="Scale"
          value={textParams.scale}
          min={0.2}
          max={3.5}
          step={0.05}
          valueDisplay={`${textParams.scale.toFixed(2)}x`}
          badgeValue
          onChange={(scale) => setTextParams({ ...textParams, scale })}
        />

        <div className="grid grid-cols-2 gap-2">
          <RangeSliderField
            label="Pos X"
            value={textParams.positionX}
            min={-45}
            max={45}
            valueDisplay={`${textParams.positionX}%`}
            onChange={(positionX) => setTextParams({ ...textParams, positionX })}
          />
          <RangeSliderField
            label="Pos Y"
            value={textParams.positionY}
            min={-45}
            max={45}
            valueDisplay={`${textParams.positionY}%`}
            onChange={(positionY) => setTextParams({ ...textParams, positionY })}
          />
        </div>

        <ToolDrawerShell.CommitFooter
          primaryLabel={primaryLabel}
          isCommitting={isCommitting}
          canSaveAsNew={isEditingExistingNode && Boolean(selectedNode.image_url)}
          onCommitPrimary={() => handleCommit(false)}
          onCommitAsNew={() => handleCommit(true)}
        />
      </div>
    </ToolDrawerShell.Root>
  );
}
