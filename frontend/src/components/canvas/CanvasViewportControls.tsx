import { LayoutGrid, Maximize2, Minus, Plus } from 'lucide-react';

export interface CanvasViewportControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onAutoLayout: () => void;
}

export function CanvasViewportControls({
  onZoomIn,
  onZoomOut,
  onFitView,
  onAutoLayout,
}: CanvasViewportControlsProps) {
  return (
    <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1.5">
      <button
        type="button"
        onClick={onZoomIn}
        aria-label="Zoom in"
        className="flex h-8 w-8 items-center justify-center rounded-btn border border-brand-border bg-white text-brand-ink shadow-sm hover:bg-brand-mintSoft"
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onZoomOut}
        aria-label="Zoom out"
        className="flex h-8 w-8 items-center justify-center rounded-btn border border-brand-border bg-white text-brand-ink shadow-sm hover:bg-brand-mintSoft"
      >
        <Minus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onFitView}
        className="inline-flex h-8 items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3 text-xs font-bold text-brand-ink shadow-sm hover:bg-brand-mintSoft"
      >
        <Maximize2 className="h-3.5 w-3.5 text-brand-petrol" />
        <span>Fit View</span>
      </button>
      <button
        type="button"
        onClick={onAutoLayout}
        className="inline-flex h-8 items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3 text-xs font-bold text-brand-ink shadow-sm hover:bg-brand-mintSoft"
      >
        <LayoutGrid className="h-3.5 w-3.5 text-brand-petrol" />
        <span>Tidy Tree</span>
      </button>
    </div>
  );
}
