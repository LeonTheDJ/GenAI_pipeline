import { ArrowRight, Columns2, Upload } from 'lucide-react';
import { STUDIO_TOOL_NODES } from '../../nodes/registry';
import { useStudioStore } from '../../store/useStudioStore';
import type { GenerationNode, StudioToolPanel } from '../../types/studio';

export interface StudioActionToolbarProps {
  selectedNode: GenerationNode;
  onStartRefine: () => void;
  onTriggerUpload: () => void;
}

export function StudioActionToolbar({
  selectedNode,
  onStartRefine,
  onTriggerUpload,
}: StudioActionToolbarProps) {
  const isGenerating = useStudioStore((s) => s.isGenerating);
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);
  const toggleCompareNode = useStudioStore((s) => s.toggleCompareNode);
  const setCompareModalOpen = useStudioStore((s) => s.setCompareModalOpen);
  const activeStudioTool = useStudioStore((s) => s.activeStudioTool);
  const setActiveStudioTool = useStudioStore((s) => s.setActiveStudioTool);

  if (!selectedNode.image_url) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
      <button
        type="button"
        onClick={onStartRefine}
        className="inline-flex items-center gap-2 rounded-btn bg-brand-cta px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-ctaHover"
      >
        <ArrowRight className="h-3.5 w-3.5" />
        <span>Refine/Restyle (Prompt)</span>
      </button>

      <button
        type="button"
        onClick={() => {
          if (!compareNodeIds.includes(selectedNode.id)) {
            toggleCompareNode(selectedNode.id);
          }
          setCompareModalOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3.5 py-2.5 text-xs font-bold text-brand-ink transition hover:border-brand-petrol"
      >
        <Columns2 className="h-3.5 w-3.5 text-brand-petrol" />
        <span>Compare Side-by-Side</span>
      </button>

      <button
        type="button"
        onClick={onTriggerUpload}
        className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3.5 py-2.5 text-xs font-bold text-brand-ink transition hover:border-brand-petrol"
      >
        <Upload className="h-3.5 w-3.5 text-brand-petrol" />
        <span>Upload Reference</span>
      </button>

      <div className="mx-1 hidden h-6 w-px bg-brand-border sm:block" />

      {STUDIO_TOOL_NODES.map((toolDef) => {
        const toolPanel = toolDef.operation as StudioToolPanel;
        const isActive = activeStudioTool === toolPanel;
        const Icon = toolDef.icon;
        const isAiTool = toolDef.operation === 'remove_bg' || toolDef.operation === 'upscale';

        return (
          <button
            key={toolDef.operation}
            type="button"
            disabled={isAiTool && isGenerating}
            onClick={() => setActiveStudioTool(isActive ? 'none' : toolPanel)}
            className={`inline-flex items-center gap-1.5 rounded-btn border px-3.5 py-2.5 text-xs font-bold transition disabled:opacity-50 ${
              isActive
                ? 'border-brand-petrol bg-brand-mint text-brand-petrol ring-1 ring-brand-petrol'
                : 'border-brand-border bg-white text-brand-ink hover:border-brand-petrol'
            }`}
          >
            {Icon ? <Icon size={15} className="text-brand-petrol" /> : null}
            <span>{toolDef.studioToolbarLabel ?? toolDef.title}</span>
          </button>
        );
      })}
    </div>
  );
}
