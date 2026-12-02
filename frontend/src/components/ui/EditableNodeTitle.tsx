import { useEffect, useRef, useState } from 'react';
import { useStudioStore } from '../../store/useStudioStore';
import type { GenerationNode } from '../../types/studio';

interface EditableNodeTitleProps {
  node: GenerationNode;
}

export function EditableNodeTitle({ node }: EditableNodeTitleProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const inputRef = useRef<HTMLInputElement>(null);
  const [localLabel, setLocalLabel] = useState<string>(node.label);

  useEffect(() => {
    setLocalLabel(node.label);
  }, [node.id]);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setLocalLabel(node.label);
    }
  }, [node.label]);

  return (
    <input
      ref={inputRef}
      type="text"
      value={localLabel}
      aria-label="Node name"
      onChange={(e) => {
        const next = e.target.value;
        setLocalLabel(next);
        updateLocalNodeData(node.id, { label: next });
      }}
      onBlur={() => void persistNodePatch(node.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        }
      }}
      className="nodrag w-full truncate rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-bold text-brand-ink hover:border-brand-border focus:border-brand-petrol focus:bg-white focus:outline-none"
    />
  );
}
