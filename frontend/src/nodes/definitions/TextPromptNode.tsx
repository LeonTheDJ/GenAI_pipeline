import { useEffect, useRef, useState } from 'react';
import { NodeShell } from '../../components/canvas/NodeShell';
import { TextPromptIcon } from '../../components/icons/StudioIcons';
import { useStudioStore } from '../../store/useStudioStore';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';

const INPUT_PORTS: readonly PortSpec[] = [];
const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'text', label: 'text', dataType: 'text', tone: 'alt' },
];

function TextPromptNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localPrompt, setLocalPrompt] = useState(record.prompt);
  const latestRecordPromptRef = useRef(record.prompt);
  latestRecordPromptRef.current = record.prompt;

  useEffect(() => {
    if (document.activeElement !== textareaRef.current) {
      setLocalPrompt(record.prompt);
    }
  }, [record.id, record.prompt]);

  useEffect(() => {
    if (localPrompt === latestRecordPromptRef.current) return;
    const timer = window.setTimeout(() => {
      updateLocalNodeData(record.id, { prompt: localPrompt });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [localPrompt, record.id, updateLocalNodeData]);

  function handleBlur(): void {
    if (localPrompt !== latestRecordPromptRef.current) {
      updateLocalNodeData(record.id, { prompt: localPrompt });
    }
    void persistNodePatch(record.id);
  }

  return (
    <NodeShell.Root record={record} isSelected={isSelected}>
      <NodeShell.Header
        icon={<TextPromptIcon size={16} className="text-brand-petrol" />}
        subtitle="Client Node • 0.00€"
      />

      <NodeShell.Body>
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-white/90">
            Prompt Snippet
          </label>
          <textarea
            ref={textareaRef}
            rows={3}
            value={localPrompt}
            onChange={(e) => setLocalPrompt(e.target.value)}
            onBlur={handleBlur}
            placeholder="Reusable prompt or edit instruction..."
            className="nodrag nowheel w-full resize-none rounded-btn border border-white/80 bg-white p-2 text-xs text-brand-ink focus:border-brand-mint focus:outline-none"
          />
          <div className="mt-1">
            <NodeShell.StepSubtitle />
          </div>
        </div>

        <NodeShell.Ports inputs={INPUT_PORTS} outputs={OUTPUT_PORTS} />
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class TextPromptNodeDefinition extends BaseCanvasNode {
  readonly operation = 'text' as const;
  readonly title = 'Text Prompt';
  readonly paletteLabel = 'Text';
  readonly category = 'source' as const;
  readonly icon = TextPromptIcon;
  readonly showInCanvasPalette = true;
  readonly Component = TextPromptNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;
}
