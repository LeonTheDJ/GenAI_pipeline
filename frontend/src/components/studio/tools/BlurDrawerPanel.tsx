import { useEffect, useState } from 'react';
import type { BlurParams } from '../../../types/studio';
import { DEFAULT_BLUR, renderBlur } from '../../../utils/imageProcessing';
import { BlurIcon } from '../../icons/StudioIcons';
import { MaskSelectorField } from '../../shared/MaskSelectorField';
import { RangeSliderField } from '../../ui/RangeSliderField';
import { ToolDrawerShell } from './ToolDrawerShell';
import {
  getDrawerPanelCopy,
  useDrawerPreviewEffect,
  type StudioToolSession,
} from './useStudioToolSession';

interface BlurDrawerPanelProps {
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

  useDrawerPreviewEffect(
    Boolean(baseImageUrl),
    () => {
      if (!baseImageUrl) return Promise.resolve(null);
      return renderBlur(baseImageUrl, blurParams, resolveMaskUrl(selectedMaskNodeId));
    },
    onPreviewChange,
    [baseImageUrl, blurParams, selectedMaskNodeId],
  );

  function handleCommit(): void {
    const maskUrl = resolveMaskUrl(selectedMaskNodeId);
    void commitClientTool({
      operation: 'blur',
      targetHandle: 'image',
      toolParams: { ...blurParams },
      maskNodeId: selectedMaskNodeId,
      renderBaked: (srcUrl) => renderBlur(srcUrl, blurParams, maskUrl),
    });
  }

  const { subtitle, primaryLabel } = getDrawerPanelCopy(
    selectedNode,
    isEditingExistingNode,
    'Live Client Preview • 0.00€ API Spend',
    'Blur Node',
  );

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<BlurIcon size={16} />}
        title="Gaussian Blur & Mask"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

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
          onCommitPrimary={handleCommit}
        />
      </div>
    </ToolDrawerShell.Root>
  );
}
