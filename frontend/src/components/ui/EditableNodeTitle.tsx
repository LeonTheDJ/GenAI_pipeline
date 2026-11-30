import { useStudioStore } from '../../store/useStudioStore';
import { formatDefaultStepDescription, type GenerationNode } from '../../types/studio';

export interface EditableNodeTitleProps {
  node: GenerationNode;
  variant?: 'card-header' | 'panel-box';
}

export function EditableNodeTitle({ node, variant = 'card-header' }: EditableNodeTitleProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);

  if (variant === 'panel-box') {
    return (
      <div className="rounded-btn border border-brand-border bg-brand-canvas/60 p-3">
        <label className="block text-[10px] font-bold uppercase tracking-wider text-brand-muted">
          Step Name
        </label>
        <input
          type="text"
          value={node.label}
          onChange={(e) => updateLocalNodeData(node.id, { label: e.target.value })}
          onBlur={() => void persistNodePatch(node.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            }
          }}
          className="mt-1 w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink focus:border-brand-petrol focus:outline-none"
        />
        <div className="mt-1 text-[11px] font-semibold text-brand-muted">
          {formatDefaultStepDescription(node)}
        </div>
      </div>
    );
  }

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
