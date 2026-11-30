import type { GenerationNode } from '../../types/studio';

export interface MaskSelectorFieldProps {
  maskCandidates: GenerationNode[];
  selectedMaskNodeId: string;
  onSelectMaskNode: (nodeId: string) => void;
  emptyLabel?: string;
  invertMask?: boolean;
  invertLabel?: string;
  onInvertMaskChange?: (inverted: boolean) => void;
}

export function MaskSelectorField({
  maskCandidates,
  selectedMaskNodeId,
  onSelectMaskNode,
  emptyLabel = 'None (Full Image)',
  invertMask = false,
  invertLabel = 'Invert Mask',
  onInvertMaskChange,
}: MaskSelectorFieldProps) {
  if (maskCandidates.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div>
        <label className="mb-1 block text-[11px] font-semibold">Optional Mask</label>
        <select
          value={selectedMaskNodeId}
          onChange={(e) => onSelectMaskNode(e.target.value)}
          className="nodrag w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">{emptyLabel}</option>
          {maskCandidates.map((maskNode) => {
            const channelTag = maskNode.mask_url ? '(Alpha Matte)' : '(R-Channel)';
            return (
              <option key={maskNode.id} value={maskNode.id}>
                #{maskNode.step_index} {maskNode.label} {channelTag}
              </option>
            );
          })}
        </select>
      </div>

      {selectedMaskNodeId && onInvertMaskChange ? (
        <label className="flex items-center gap-2 text-[11px] font-semibold text-brand-ink">
          <input
            type="checkbox"
            checked={invertMask}
            onChange={(e) => onInvertMaskChange(e.target.checked)}
            className="nodrag accent-brand-petrol"
          />
          <span>{invertLabel}</span>
        </label>
      ) : null}
    </div>
  );
}
