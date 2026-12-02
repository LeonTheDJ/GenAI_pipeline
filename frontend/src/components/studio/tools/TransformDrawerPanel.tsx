import { useState } from 'react';
import type { TransformParams } from '../../../types/studio';
import { DEFAULT_TRANSFORM, renderTransform } from '../../../utils/imageProcessing';
import { TransformIcon } from '../../icons/StudioIcons';
import { TransformControlsGroup } from '../../shared/TransformControlsGroup';
import { ToolDrawerShell } from './ToolDrawerShell';
import {
  getDrawerPanelCopy,
  useDrawerPreviewEffect,
  type StudioToolSession,
} from './useStudioToolSession';

interface TransformDrawerPanelProps {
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

  useDrawerPreviewEffect(
    Boolean(baseImageUrl),
    () => {
      if (!baseImageUrl) return Promise.resolve(null);
      return renderTransform(baseImageUrl, transformParams, baseWidth, baseHeight);
    },
    onPreviewChange,
    [baseImageUrl, baseWidth, baseHeight, transformParams],
  );

  function handleCommit(): void {
    void commitClientTool({
      operation: 'transform',
      targetHandle: 'input',
      toolParams: { ...transformParams },
      renderBaked: (srcUrl, width, height) =>
        renderTransform(srcUrl, transformParams, width, height),
    });
  }

  const { subtitle, primaryLabel } = getDrawerPanelCopy(
    selectedNode,
    isEditingExistingNode,
    'Live Client Preview • 0.00€ API Spend',
    'Transform Node',
  );

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<TransformIcon size={16} />}
        title="Transform & Scale"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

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
          onCommitPrimary={handleCommit}
        />
      </div>
    </ToolDrawerShell.Root>
  );
}
