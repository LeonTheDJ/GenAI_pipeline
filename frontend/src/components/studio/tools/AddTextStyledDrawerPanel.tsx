import { useState } from 'react';
import type { AddTextStyledParams } from '../../../types/studio';
import { DEFAULT_ADD_TEXT_STYLED, renderAddTextStyled } from '../../../utils/imageProcessing';
import { AddTextStyledIcon } from '../../icons/StudioIcons';
import { AddTextStyledControls } from '../../shared/AddTextStyledControls';
import { ToolDrawerShell } from './ToolDrawerShell';
import {
  getDrawerPanelCopy,
  useDrawerPreviewEffect,
  type StudioToolSession,
} from './useStudioToolSession';

interface AddTextStyledDrawerPanelProps {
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

  useDrawerPreviewEffect(
    Boolean(baseImageUrl),
    () => (baseImageUrl ? renderAddTextStyled(baseImageUrl, textParams) : Promise.resolve(null)),
    onPreviewChange,
    [baseImageUrl, textParams],
    150,
  );

  function handleCommit(): void {
    void commitClientTool({
      operation: 'add_text_styled',
      targetHandle: 'image',
      toolParams: { ...textParams },
      prompt: textParams.text,
      renderBaked: (srcUrl) => renderAddTextStyled(srcUrl, textParams),
    });
  }

  const { subtitle, primaryLabel } = getDrawerPanelCopy(
    selectedNode,
    isEditingExistingNode,
    'Live Client Preview • 0.00€ API Spend',
    'Text Node',
  );

  return (
    <ToolDrawerShell.Root>
      <ToolDrawerShell.Header
        icon={<AddTextStyledIcon size={16} />}
        title="Add Text Styled"
        subtitle={subtitle}
        onClose={closeDrawer}
      />

      <div className="space-y-3 text-xs">
        <AddTextStyledControls
          values={textParams}
          textValue={textParams.text}
          onTextChange={(text) => setTextParams({ ...textParams, text })}
          onChange={(patch) => setTextParams({ ...textParams, ...patch })}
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
