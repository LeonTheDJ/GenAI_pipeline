import { useEffect, useState } from 'react';
import type { ColorCorrectParams } from '../../../types/studio';
import { DEFAULT_COLOR_CORRECT, renderColorCorrect } from '../../../utils/imageProcessing';
import { ColorCorrectIcon } from '../../icons/StudioIcons';
import { ColorCorrectSliders } from '../../shared/ColorCorrectSliders';
import { MaskSelectorField } from '../../shared/MaskSelectorField';
import { ToolDrawerShell } from './ToolDrawerShell';
import {
  getDrawerPanelCopy,
  useDrawerPreviewEffect,
  type StudioToolSession,
} from './useStudioToolSession';

interface ColorCorrectDrawerPanelProps {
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

  useDrawerPreviewEffect(
    Boolean(baseImageUrl),
    () => {
      if (!baseImageUrl) return Promise.resolve(null);
      return renderColorCorrect(baseImageUrl, colorParams, resolveMaskUrl(selectedMaskNodeId));
    },
    onPreviewChange,
    [baseImageUrl, colorParams, selectedMaskNodeId],
  );

  function handleCommit(): void {
    const maskUrl = resolveMaskUrl(selectedMaskNodeId);
    void commitClientTool({
      operation: 'color_correct',
      targetHandle: 'image',
      toolParams: { ...colorParams },
      maskNodeId: selectedMaskNodeId,
      renderBaked: (srcUrl) => renderColorCorrect(srcUrl, colorParams, maskUrl),
    });
  }

  const { subtitle, primaryLabel } = getDrawerPanelCopy(
    selectedNode,
    isEditingExistingNode,
    'Live Client Preview • 0.00€ API Spend',
    'Color Node',
  );

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<ColorCorrectIcon size={16} />}
        title="Post-Processing & Grading"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <div className="space-y-2.5 text-xs">
        <ColorCorrectSliders
          values={colorParams}
          onChange={(patch) => setColorParams({ ...colorParams, ...patch })}
        />

        <MaskSelectorField
          maskCandidates={maskCandidates}
          selectedMaskNodeId={selectedMaskNodeId}
          onSelectMaskNode={setSelectedMaskNodeId}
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
