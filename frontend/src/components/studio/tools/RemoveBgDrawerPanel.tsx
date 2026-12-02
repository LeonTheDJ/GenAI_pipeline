import { useState } from 'react';
import { useStudioStore } from '../../../store/useStudioStore';
import {
  DEFAULT_REMOVE_BG_MODEL,
  REMOVE_BG_MODELS,
  resolveRemoveBgModel,
  type RemoveBgModelId,
} from '../../../types/studio';
import { RemoveBgIcon } from '../../icons/StudioIcons';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { ToolDrawerShell } from './ToolDrawerShell';
import { getDrawerPanelCopy, type StudioToolSession } from './useStudioToolSession';

interface RemoveBgDrawerPanelProps {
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

  const [removeBgModel, setRemoveBgModel] = useState<RemoveBgModelId>(() =>
    isEditingExistingNode ? resolveRemoveBgModel(selectedNode.model_id) : DEFAULT_REMOVE_BG_MODEL,
  );

  const activeSpec =
    REMOVE_BG_MODELS.find((m) => m.id === removeBgModel) ?? REMOVE_BG_MODELS[0];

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

  const { subtitle, primaryLabel } = getDrawerPanelCopy(
    selectedNode,
    isEditingExistingNode,
    'On-Demand AI Segmentation',
    'Remove Bg',
    'Re-Run',
  );

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<RemoveBgIcon size={16} />}
        title="Remove Background (AI)"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <div className="space-y-3 text-xs">
        <div className="rounded-btn border border-brand-petrol/30 bg-brand-mintSoft/70 p-3">
          <div className="text-[11px] font-bold text-brand-petrol">Pre-Selected Model</div>
          <div className="mt-0.5 font-bold text-brand-ink">{activeSpec.displayLabel}</div>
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
              {REMOVE_BG_MODELS.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.optionLabel}
                </option>
              ))}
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
