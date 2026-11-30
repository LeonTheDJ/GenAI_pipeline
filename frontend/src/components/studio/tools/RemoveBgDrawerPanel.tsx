import { useState } from 'react';
import { useStudioStore } from '../../../store/useStudioStore';
import type { RemoveBgModelId } from '../../../types/studio';
import { RemoveBgIcon } from '../../icons/StudioIcons';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { ToolDrawerShell } from './ToolDrawerShell';
import type { StudioToolSession } from './useStudioToolSession';

function getModelDisplayLabel(modelId: RemoveBgModelId): string {
  switch (modelId) {
    case 'fal-ai/birefnet/v2':
      return 'BiRefNet v2 (Fine Edges) • ~0.002€';
    case 'fal-ai/bria/background/remove':
      return 'Bria Commercial Cutout • ~0.018€';
    case 'fal-ai/birefnet':
    default:
      return 'BiRefNet (Fast) • ~0.001€';
  }
}

export interface RemoveBgDrawerPanelProps {
  session: StudioToolSession;
  onPreviewChange: (previewUrl: string | null) => void;
}

export function RemoveBgDrawerPanel({ session, onPreviewChange }: RemoveBgDrawerPanelProps) {
  const {
    selectedNode,
    isEditingExistingNode,
    isCommitting,
    setIsCommitting,
    primaryUpstream,
    closeDrawer,
  } = session;
  const runRemoveBackground = useStudioStore((s) => s.runRemoveBackground);

  const [removeBgModel, setRemoveBgModel] = useState<RemoveBgModelId>(() => {
    if (
      isEditingExistingNode &&
      (selectedNode.model_id === 'fal-ai/birefnet/v2' ||
        selectedNode.model_id === 'fal-ai/bria/background/remove')
    ) {
      return selectedNode.model_id;
    }
    return 'fal-ai/birefnet';
  });

  async function handleCommit(): Promise<void> {
    setIsCommitting(true);
    if (isEditingExistingNode && primaryUpstream) {
      await runRemoveBackground(primaryUpstream.id, selectedNode.id, removeBgModel);
    } else {
      await runRemoveBackground(selectedNode.id, null, removeBgModel);
    }
    setIsCommitting(false);
    onPreviewChange(null);
  }

  const subtitle = isEditingExistingNode
    ? `Editing Step #${selectedNode.step_index} In-Place`
    : 'On-Demand AI Segmentation';

  const primaryLabel = isEditingExistingNode
    ? `Re-Run Step #${selectedNode.step_index} Remove Bg`
    : 'Apply & Commit Remove Bg';

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<RemoveBgIcon size={16} />}
        title="Remove Background (AI)"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <ToolDrawerShell.StepName selectedNode={selectedNode} visible={isEditingExistingNode} />

      <div className="space-y-3 text-xs">
        <div className="rounded-btn border border-brand-petrol/30 bg-brand-mintSoft/70 p-3">
          <div className="text-[11px] font-bold text-brand-petrol">Pre-Selected Model</div>
          <div className="mt-0.5 font-bold text-brand-ink">
            {getModelDisplayLabel(removeBgModel)}
          </div>
          <p className="mt-1 text-[11px] text-brand-muted">
            Extracts a transparent RGBA cutout and grayscale alpha matte mask on fal.ai.
          </p>
        </div>

        <CollapsibleSection title="Advanced Options" compact>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wide text-brand-muted">
              Segmentation Model
            </label>
            <select
              value={removeBgModel}
              onChange={(e) => setRemoveBgModel(e.target.value as RemoveBgModelId)}
              className="mt-1 w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="fal-ai/birefnet">BiRefNet (Fast Default) — ~0.001€</option>
              <option value="fal-ai/birefnet/v2">BiRefNet v2 (Fine Hair & Fur) — ~0.002€</option>
              <option value="fal-ai/bria/background/remove">
                Bria Commercial Cutout — ~0.018€
              </option>
            </select>
          </div>
        </CollapsibleSection>

        <ToolDrawerShell.CommitFooter
          primaryLabel={primaryLabel}
          isCommitting={isCommitting}
          onCommitPrimary={() => void handleCommit()}
        />
      </div>
    </ToolDrawerShell.Root>
  );
}
