import { useEffect, useState } from 'react';
import type { BlurParams } from '../../../types/studio';
import { DEFAULT_BLUR, renderBlur } from '../../../utils/imageProcessing';
import { BlurIcon } from '../../icons/StudioIcons';
import { MaskSelectorField } from '../../shared/MaskSelectorField';
import { RangeSliderField } from '../../ui/RangeSliderField';
import { ToolDrawerShell } from './ToolDrawerShell';
import type { StudioToolSession } from './useStudioToolSession';

export interface BlurDrawerPanelProps {
  session: StudioToolSession;
  onPreviewChange: (previewUrl: string | null) => void;
}

export function BlurDrawerPanel({ session, onPreviewChange }: BlurDrawerPanelProps) {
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

  const [blurParams, setBlurParams] = useState<BlurParams>(() =>
    isEditingExistingNode
      ? { ...DEFAULT_BLUR, ...(selectedNode.tool_params as Partial<BlurParams>) }
      : { ...DEFAULT_BLUR },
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
      const url = await renderBlur(baseImageUrl!, blurParams, maskUrl);
      if (!cancelled) onPreviewChange(url);
    }

    void runPreview();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseImageUrl, blurParams, selectedMaskNodeId]);

  function handleCommit(asNew: boolean): void {
    const maskUrl = resolveMaskUrl(selectedMaskNodeId);
    void commitClientTool({
      operation: 'blur',
      targetHandle: 'image',
      toolParams: { ...blurParams },
      asNew,
      maskNodeId: selectedMaskNodeId,
      renderBaked: (srcUrl) => renderBlur(srcUrl, blurParams, maskUrl),
    });
  }

  const subtitle = isEditingExistingNode
    ? `Editing Step #${selectedNode.step_index} In-Place`
    : 'Live Client Preview • 0.00€ API Spend';

  const primaryLabel = isEditingExistingNode
    ? `Update Step #${selectedNode.step_index} Blur Node`
    : 'Apply & Commit Blur Node';

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<BlurIcon size={16} />}
        title="Gaussian Blur & Mask"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <ToolDrawerShell.StepName selectedNode={selectedNode} visible={isEditingExistingNode} />

      <div className="space-y-3 text-xs">
        <RangeSliderField
          label="Blur Radius"
          value={blurParams.radius}
          min={0}
          max={50}
          valueDisplay={`${blurParams.radius}px`}
          badgeValue
          onChange={(radius) => setBlurParams({ ...blurParams, radius })}
        />

        <MaskSelectorField
          maskCandidates={maskCandidates}
          selectedMaskNodeId={selectedMaskNodeId}
          onSelectMaskNode={setSelectedMaskNodeId}
          invertMask={blurParams.invertMask}
          invertLabel="Invert Mask (Blur Background)"
          onInvertMaskChange={(invertMask) => setBlurParams({ ...blurParams, invertMask })}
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
