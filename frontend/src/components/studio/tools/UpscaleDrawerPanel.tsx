import { useState } from 'react';
import { useStudioStore } from '../../../store/useStudioStore';
import {
  UPSCALE_MODELS,
  UPSCALE_QUALITY_MODELS,
  type UpscaleModelId,
  type UpscalePreset,
} from '../../../types/studio';
import { UpscaleIcon } from '../../icons/StudioIcons';
import { UpscaleFields, computeUpscalePlan } from '../../shared/UpscaleFields';
import { ToolDrawerShell } from './ToolDrawerShell';
import type { StudioToolSession } from './useStudioToolSession';

export interface UpscaleDrawerPanelProps {
  session: StudioToolSession;
  onPreviewChange: (previewUrl: string | null) => void;
}

export function UpscaleDrawerPanel({ session, onPreviewChange }: UpscaleDrawerPanelProps) {
  const {
    selectedNode,
    isEditingExistingNode,
    isCommitting,
    setIsCommitting,
    primaryUpstream,
    closeDrawer,
  } = session;
  const runUpscaleImage = useStudioStore((s) => s.runUpscaleImage);

  const sourceNode = isEditingExistingNode && primaryUpstream ? primaryUpstream : selectedNode;
  const inputWidth = sourceNode.width ?? 1024;
  const inputHeight = sourceNode.height ?? 1024;

  const [preset, setPreset] = useState<UpscalePreset>('2k');
  const [customWidth, setCustomWidth] = useState<number>(() =>
    Math.min(4096, inputWidth * 2),
  );
  const [customHeight, setCustomHeight] = useState<number>(() =>
    Math.min(4096, inputHeight * 2),
  );
  const [modelId, setModelId] = useState<UpscaleModelId>(() => {
    if (isEditingExistingNode) {
      const matched = UPSCALE_MODELS.find((m) => m.id === selectedNode.model_id);
      if (matched) return matched.id;
    }
    return UPSCALE_QUALITY_MODELS.medium;
  });

  const plan = computeUpscalePlan(inputWidth, inputHeight, preset, customWidth, customHeight);

  async function handleCommit(): Promise<void> {
    if (plan.noUpscaleNeeded) return;
    setIsCommitting(true);
    if (isEditingExistingNode && primaryUpstream) {
      await runUpscaleImage(
        primaryUpstream.id,
        plan.effectiveWidth,
        plan.effectiveHeight,
        selectedNode.id,
        modelId,
      );
    } else {
      await runUpscaleImage(
        selectedNode.id,
        plan.effectiveWidth,
        plan.effectiveHeight,
        null,
        modelId,
      );
    }
    setIsCommitting(false);
    onPreviewChange(null);
  }

  const subtitle = isEditingExistingNode
    ? `Editing Step #${selectedNode.step_index} In-Place`
    : 'AI Super-Resolution (RGBA Preserved)';

  const primaryLabel = isEditingExistingNode
    ? `Re-Run Step #${selectedNode.step_index} Upscale`
    : 'Apply & Commit Upscale';

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<UpscaleIcon size={16} />}
        title="Upscale Image"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <ToolDrawerShell.StepName selectedNode={selectedNode} visible={isEditingExistingNode} />

      <UpscaleFields
        inputWidth={inputWidth}
        inputHeight={inputHeight}
        preset={preset}
        customWidth={customWidth}
        customHeight={customHeight}
        modelId={modelId}
        onPresetChange={setPreset}
        onCustomDimensionsChange={(w, h) => {
          setCustomWidth(w);
          setCustomHeight(h);
        }}
        onModelChange={setModelId}
      />

      <ToolDrawerShell.CommitFooter
        primaryLabel={isCommitting ? 'Upscaling...' : primaryLabel}
        isCommitting={isCommitting}
        disabled={plan.noUpscaleNeeded}
        onCommitPrimary={() => {
          void handleCommit();
        }}
      />
    </ToolDrawerShell.Root>
  );
}
