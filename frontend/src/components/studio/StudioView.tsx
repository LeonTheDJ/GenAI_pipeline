import { useEffect, useRef, useState } from 'react';
import { useStudioStore } from '../../store/useStudioStore';
import { SessionHistorySidebar } from './SessionHistorySidebar';
import { StudioActionToolbar } from './StudioActionToolbar';
import { StudioComposerSidebar } from './StudioComposerSidebar';
import { StudioEmptyState } from './StudioEmptyState';
import { StudioHeroStage } from './StudioHeroStage';

export function StudioView() {
  const activeSession = useStudioStore((s) => s.activeSession);
  const activeStudioTool = useStudioStore((s) => s.activeStudioTool);
  const uiRefreshNonce = useStudioStore((s) => s.uiRefreshNonce);

  const selectNode = useStudioStore((s) => s.selectNode);
  const setActiveStudioTool = useStudioStore((s) => s.setActiveStudioTool);
  const prepareIterationFromNode = useStudioStore((s) => s.prepareIterationFromNode);
  const clearParentIteration = useStudioStore((s) => s.clearParentIteration);
  const updateComposer = useStudioStore((s) => s.updateComposer);
  const uploadReferenceFile = useStudioStore((s) => s.uploadReferenceFile);

  const [toolPreviewUrl, setToolPreviewUrl] = useState<string | null>(null);
  const [isPromptNewMode, setIsPromptNewMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allNodes = activeSession?.nodes ?? [];
  const studioNodes = allNodes.filter((n) => n.operation !== 'text');
  const selectedNode =
    studioNodes.find((n) => n.id === activeSession?.selected_node_id) ??
    [...studioNodes].reverse().find((n) => n.status === 'completed') ??
    studioNodes[studioNodes.length - 1] ??
    null;

  const stageParentNode = selectedNode?.parent_node_id
    ? studioNodes.find((n) => n.id === selectedNode.parent_node_id) ?? null
    : null;

  useEffect(() => {
    setToolPreviewUrl(null);
  }, [selectedNode?.id, activeStudioTool, uiRefreshNonce]);

  useEffect(() => {
    setIsPromptNewMode(false);
  }, [activeSession?.id]);

  function triggerFileUpload(): void {
    fileInputRef.current?.click();
  }

  function handleSelectStep(nodeId: string): void {
    setIsPromptNewMode(false);
    selectNode(nodeId);
  }

  function handleStartPromptNew(): void {
    setIsPromptNewMode(true);
    setActiveStudioTool('none');
    setToolPreviewUrl(null);
    clearParentIteration();
  }

  function handleSelectStarterPrompt(prompt: string): void {
    handleStartPromptNew();
    updateComposer({ prompt });
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void uploadReferenceFile(file);
          e.target.value = '';
        }}
      />

      <StudioComposerSidebar
        selectedNode={selectedNode}
        isPromptNewMode={isPromptNewMode}
        onStartPromptNew={handleStartPromptNew}
        onPreviewChange={setToolPreviewUrl}
        onTriggerUpload={triggerFileUpload}
      />

      <main className="flex min-w-0 flex-1 flex-col justify-between overflow-y-auto bg-brand-canvas p-6">
        {selectedNode ? (
          <>
            <StudioHeroStage
              selectedNode={selectedNode}
              stageParentNode={stageParentNode}
              toolPreviewUrl={toolPreviewUrl}
              onSelectParent={handleSelectStep}
            />
            <StudioActionToolbar
              selectedNode={selectedNode}
              onStartRefine={() => {
                setToolPreviewUrl(null);
                prepareIterationFromNode(selectedNode);
              }}
              onTriggerUpload={triggerFileUpload}
            />
          </>
        ) : (
          <StudioEmptyState
            onSelectStarterPrompt={handleSelectStarterPrompt}
            onTriggerUpload={triggerFileUpload}
          />
        )}
      </main>

      <SessionHistorySidebar
        nodes={studioNodes}
        selectedNodeId={selectedNode?.id ?? null}
        onSelectHistoryNode={handleSelectStep}
        onTriggerUpload={triggerFileUpload}
      />
    </div>
  );
}
