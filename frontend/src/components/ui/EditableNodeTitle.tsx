import { useStudioStore } from '../../store/useStudioStore';
import type { GenerationNode } from '../../types/studio';

interface EditableNodeTitleProps {
  node: GenerationNode;
}

export function EditableNodeTitle({ node }: EditableNodeTitleProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);

  return (
    <input
      type="text"
      value={node.label}
      aria-label="Node name"
      onChange={(e) => updateLocalNodeData(node.id, { label: e.target.value })}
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
