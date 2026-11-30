import { useEffect, useState } from 'react';
import type { ColorCorrectParams } from '../../../types/studio';
import { DEFAULT_COLOR_CORRECT, renderColorCorrect } from '../../../utils/imageProcessing';
import { ColorCorrectIcon } from '../../icons/StudioIcons';
import { MaskSelectorField } from '../../shared/MaskSelectorField';
import { RangeSliderField } from '../../ui/RangeSliderField';
import { ToolDrawerShell } from './ToolDrawerShell';
import type { StudioToolSession } from './useStudioToolSession';

export interface ColorCorrectDrawerPanelProps {
  session: StudioToolSession;
  onPreviewChange: (previewUrl: string | null) => void;
}

export function ColorCorrectDrawerPanel({
  session,
  onPreviewChange,
}: ColorCorrectDrawerPanelProps) {
  const {
    selectedNode,
    isEditingExistingNode,
    isCommitting,
    baseImageUrl,
    maskCandidates,
    wiredMaskId,
    resolveMaskUrl,
    commitClientTool,
    closeDrawer,
  } = session;

  const [colorParams, setColorParams] = useState<ColorCorrectParams>(() =>
    isEditingExistingNode
      ? { ...DEFAULT_COLOR_CORRECT, ...(selectedNode.tool_params as Partial<ColorCorrectParams>) }
      : { ...DEFAULT_COLOR_CORRECT },
  );
  const [selectedMaskNodeId, setSelectedMaskNodeId] = useState<string>(() =>
    isEditingExistingNode ? wiredMaskId : '',
  );

  useEffect(() => {
    if (isEditingExistingNode) {
      setSelectedMaskNodeId(wiredMaskId);
    }
  }, [isEditingExistingNode, wiredMaskId]);

  useEffect(() => {
    if (!baseImageUrl) return;
    let cancelled = false;

    async function runPreview(): Promise<void> {
      const maskUrl = resolveMaskUrl(selectedMaskNodeId);
      const url = await renderColorCorrect(baseImageUrl!, colorParams, maskUrl);
      if (!cancelled) onPreviewChange(url);
    }

    void runPreview();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseImageUrl, colorParams, selectedMaskNodeId]);

  function handleCommit(asNew: boolean): void {
    const maskUrl = resolveMaskUrl(selectedMaskNodeId);
    void commitClientTool({
      operation: 'color_correct',
      targetHandle: 'image',
      toolParams: { ...colorParams },
      asNew,
      maskNodeId: selectedMaskNodeId,
      renderBaked: (srcUrl) => renderColorCorrect(srcUrl, colorParams, maskUrl),
    });
  }

  const subtitle = isEditingExistingNode
    ? `Editing Step #${selectedNode.step_index} In-Place`
    : 'Live Client Preview • 0.00€ API Spend';

  const primaryLabel = isEditingExistingNode
    ? `Update Step #${selectedNode.step_index} Color Node`
    : 'Apply & Commit Color Node';

  const formattedHue = colorParams.hue > 0 ? `+${colorParams.hue}°` : `${colorParams.hue}°`;

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<ColorCorrectIcon size={16} />}
        title="Post-Processing & Grading"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <ToolDrawerShell.StepName selectedNode={selectedNode} visible={isEditingExistingNode} />

      <div className="space-y-2.5 text-xs">
        <RangeSliderField
          label="Hue"
          value={colorParams.hue}
          min={-180}
          max={180}
          valueDisplay={formattedHue}
          badgeValue
          onChange={(hue) => setColorParams({ ...colorParams, hue })}
        />
        <RangeSliderField
          label="Saturation"
          value={colorParams.saturation}
          min={0}
          max={200}
          valueDisplay={`${colorParams.saturation}%`}
          badgeValue
          onChange={(saturation) => setColorParams({ ...colorParams, saturation })}
        />
        <RangeSliderField
          label="Brightness"
          value={colorParams.brightness}
          min={0}
          max={200}
          valueDisplay={`${colorParams.brightness}%`}
          badgeValue
          onChange={(brightness) => setColorParams({ ...colorParams, brightness })}
        />
        <RangeSliderField
          label="Contrast"
          value={colorParams.contrast}
          min={0}
          max={200}
          valueDisplay={`${colorParams.contrast}%`}
          badgeValue
          onChange={(contrast) => setColorParams({ ...colorParams, contrast })}
        />

        <MaskSelectorField
          maskCandidates={maskCandidates}
          selectedMaskNodeId={selectedMaskNodeId}
          onSelectMaskNode={setSelectedMaskNodeId}
        />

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
