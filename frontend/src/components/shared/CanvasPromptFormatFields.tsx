import { useEffect, useRef, useState } from 'react';
import { VALID_ASPECT_RATIOS } from '../../store/helpers/aspectRatio';
import { useStudioStore } from '../../store/useStudioStore';
import type { AspectRatio, GenerationNode } from '../../types/studio';
import {
  LatestPromptsDropdown,
  PromptSuggestionsDropdown,
} from './PromptHelperDropdowns';

interface CanvasFormatSelectProps {
  nodeId: string;
  aspectRatio: string;
}

export function CanvasFormatSelect({ nodeId, aspectRatio }: CanvasFormatSelectProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);

  return (
    <div>
      <label className="block text-[10px] font-bold uppercase text-white/90">Format</label>
      <select
        value={aspectRatio}
        onChange={(e) => {
          updateLocalNodeData(nodeId, { aspect_ratio: e.target.value as AspectRatio });
          void persistNodePatch(nodeId);
        }}
        className="nodrag mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
      >
        {VALID_ASPECT_RATIOS.map((ratio) => (
          <option key={ratio} value={ratio}>
            {ratio}
          </option>
        ))}
      </select>
    </div>
  );
}

interface CanvasPromptEditorProps {
  record: GenerationNode;
  textUpstream: GenerationNode | null;
  label: string;
  placeholder: string;
  latestPrompts?: string[];
}

export function CanvasPromptEditor({
  record,
  textUpstream,
  label,
  placeholder,
  latestPrompts,
}: CanvasPromptEditorProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localPrompt, setLocalPrompt] = useState<string>(record.prompt);

  useEffect(() => {
    if (document.activeElement !== textareaRef.current) {
      setLocalPrompt(record.prompt);
    }
  }, [record.id, record.prompt]);

  function applySuggestedPrompt(prompt: string): void {
    setLocalPrompt(prompt);
    updateLocalNodeData(record.id, { prompt });
    void persistNodePatch(record.id);
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <label className="block text-[10px] font-bold uppercase text-white/90">{label}</label>
        {textUpstream ? (
          <span className="text-[10px] font-semibold text-brand-mint">
            Wired from #{textUpstream.step_index}
          </span>
        ) : null}
      </div>
      <textarea
        ref={textareaRef}
        rows={2}
        value={textUpstream ? textUpstream.prompt : localPrompt}
        disabled={Boolean(textUpstream)}
        onChange={(e) => {
          const next = e.target.value;
          setLocalPrompt(next);
          updateLocalNodeData(record.id, { prompt: next });
        }}
        onBlur={() => void persistNodePatch(record.id)}
        placeholder={placeholder}
        className="nodrag nowheel mt-0.5 w-full resize-none rounded-btn border border-white/80 bg-white p-2 text-xs text-brand-ink focus:border-brand-mint focus:outline-none disabled:cursor-not-allowed disabled:opacity-75"
      />
      <div className="mt-1.5 space-y-1">
        <PromptSuggestionsDropdown
          compact
          disabled={Boolean(textUpstream)}
          onSelect={applySuggestedPrompt}
        />
        {latestPrompts ? (
          <LatestPromptsDropdown
            prompts={latestPrompts}
            compact
            disabled={Boolean(textUpstream)}
            onSelect={applySuggestedPrompt}
          />
        ) : null}
      </div>
    </div>
  );
}
