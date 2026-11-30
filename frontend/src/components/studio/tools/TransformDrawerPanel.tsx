import { useEffect, useState } from 'react';
import type { TransformParams } from '../../../types/studio';
import { DEFAULT_TRANSFORM, renderTransform } from '../../../utils/imageProcessing';
import { TransformIcon } from '../../icons/StudioIcons';
import { TransformControlsGroup } from '../../shared/TransformControlsGroup';
import { ToolDrawerShell } from './ToolDrawerShell';
import type { StudioToolSession } from './useStudioToolSession';

export interface TransformDrawerPanelProps {
  session: StudioToolSession;
  onPreviewChange: (previewUrl: string | null) => void;
}

export function TransformDrawerPanel({ session, onPreviewChange }: TransformDrawerPanelProps) {
  const {
    selectedNode,
    isEditingExistingNode,
    isCommitting,
    baseImageUrl,
    baseWidth,
    baseHeight,
    commitClientTool,
    closeDrawer,
  } = session;

  const [transformParams, setTransformParams] = useState<TransformParams>(() =>
    isEditingExistingNode
      ? { ...DEFAULT_TRANSFORM, ...(selectedNode.tool_params as Partial<TransformParams>) }
      : { ...DEFAULT_TRANSFORM },
  );

  useEffect(() => {
    if (!baseImageUrl) return;
    let cancelled = false;

    async function runPreview(): Promise<void> {
      const url = await renderTransform(baseImageUrl!, transformParams, baseWidth, baseHeight);
      if (!cancelled) onPreviewChange(url);
    }

    void runPreview();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseImageUrl, baseWidth, baseHeight, transformParams]);

  function handleCommit(asNew: boolean): void {
    void commitClientTool({
      operation: 'transform',
      targetHandle: 'input',
      toolParams: { ...transformParams },
      asNew,
      renderBaked: (srcUrl, width, height) =>
        renderTransform(srcUrl, transformParams, width, height),
    });
  }

  const subtitle = isEditingExistingNode
    ? `Editing Step #${selectedNode.step_index} In-Place`
    : 'Live Client Preview • 0.00€ API Spend';

  const primaryLabel = isEditingExistingNode
    ? `Update Step #${selectedNode.step_index} Transform Node`
    : 'Apply & Commit Transform Node';

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<TransformIcon size={16} />}
        title="Transform & Scale"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <ToolDrawerShell.StepName selectedNode={selectedNode} visible={isEditingExistingNode} />

      <div className="space-y-2.5 text-xs">
        <TransformControlsGroup
          values={transformParams}
          offsetMode="px"
          scaleMin={0.2}
          scaleMax={3.0}
          onChange={(patch) => setTransformParams({ ...transformParams, ...patch })}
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
