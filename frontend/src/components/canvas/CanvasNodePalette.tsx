import { CANVAS_PALETTE_NODES } from '../../nodes/registry';
import { useStudioStore } from '../../store/useStudioStore';
import type { NodeOperation } from '../../types/studio';

type ModularAddableOp = Extract<
  NodeOperation,
  'text' | 'add_text_styled' | 'color_correct' | 'blur' | 'transform' | 'remove_bg' | 'upscale' | 'blend'
>;

export interface CanvasNodePaletteProps {
  selectedNodeId: string | null;
  onTriggerUpload: () => void;
}

export function CanvasNodePalette({
  selectedNodeId,
  onTriggerUpload,
}: CanvasNodePaletteProps) {
  const addModularNode = useStudioStore((s) => s.addModularNode);
  const addCanvasDraftNode = useStudioStore((s) => s.addCanvasDraftNode);

  function handlePaletteClick(operation: NodeOperation, defaultTargetHandle?: string): void {
    if (operation === 'upload') {
      onTriggerUpload();
      return;
    }
    if (operation === 'generate') {
      void addCanvasDraftNode(null, 'generate');
      return;
    }
    if (operation === 'text') {
      void addModularNode('text');
      return;
    }
    void addModularNode(operation as ModularAddableOp, {
      parentNodeId: selectedNodeId,
      targetHandle: defaultTargetHandle ?? null,
    });
  }

  return (
    <div className="absolute right-3 top-3 z-10 flex flex-wrap items-center gap-1.5 rounded-card border border-brand-border bg-white/95 p-1.5 shadow-sm backdrop-blur">
      <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-brand-muted">
        Add Node:
      </span>
      {CANVAS_PALETTE_NODES.map((nodeDef) => {
        const Icon = nodeDef.icon;
        return (
          <button
            key={nodeDef.operation}
            type="button"
            onClick={() =>
              handlePaletteClick(nodeDef.operation, nodeDef.getDefaultTargetHandle())
            }
            className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-mintSoft"
            title={`${nodeDef.title} Node`}
          >
            {Icon ? <Icon size={14} className="text-brand-petrol" /> : null}
            <span>{nodeDef.paletteLabel ?? nodeDef.title}</span>
          </button>
        );
      })}
    </div>
  );
}
