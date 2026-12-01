import { useState, type CSSProperties } from 'react';
import { Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';

export const STAGE_CHECKERBOARD: CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
  backgroundSize: '14px 14px',
  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
};

export interface ZoomableImageViewerProps {
  src: string;
  alt?: string;
  checkerboard?: boolean;
  maxHeightClass?: string;
  panTrackHeightClass?: string;
  onFullScale?: () => void;
}

export function ZoomableImageViewer({
  src,
  alt = 'Preview',
  checkerboard = false,
  maxHeightClass = 'max-h-[50vh]',
  panTrackHeightClass = 'h-40',
  onFullScale,
}: ZoomableImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);

  const isViewportModified = zoom !== 1 || panX !== 0 || panY !== 0;

  return (
    <div className="flex flex-col items-center">
      <div className="mb-2 inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2 py-1 text-xs shadow-sm">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
          aria-label="Zoom out stage image"
          title="Zoom out"
          className="flex h-6 w-6 items-center justify-center rounded border border-brand-border bg-brand-canvas text-brand-ink hover:bg-brand-mintSoft"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[46px] text-center font-mono text-[11px] font-bold text-brand-ink">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(4.0, Number((z + 0.25).toFixed(2))))}
          aria-label="Zoom in stage image"
          title="Zoom in"
          className="flex h-6 w-6 items-center justify-center rounded border border-brand-border bg-brand-canvas text-brand-ink hover:bg-brand-mintSoft"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        {onFullScale ? (
          <button
            type="button"
            onClick={onFullScale}
            aria-label="Open full scale image viewer"
            title="Open full scale viewer"
            className="flex h-6 w-6 items-center justify-center rounded border border-brand-border bg-brand-canvas text-brand-petrol hover:bg-brand-mintSoft"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPanX(0);
            setPanY(0);
          }}
          disabled={!isViewportModified}
          tabIndex={isViewportModified ? 0 : -1}
          aria-hidden={!isViewportModified}
          title="Reset zoom and position"
          className={`ml-1 inline-flex items-center gap-1 rounded border border-brand-petrol/30 bg-brand-mintSoft px-2 py-0.5 text-[10px] font-bold text-brand-petrol hover:bg-brand-mint ${
            isViewportModified ? '' : 'invisible pointer-events-none'
          }`}
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      </div>

      <div className="flex items-stretch gap-2.5">
        <div className="overflow-hidden rounded-card border border-brand-border bg-white p-2 shadow-md">
          <img
            src={src}
            alt={alt}
            className={`${maxHeightClass} max-w-full rounded-[8px] object-contain transition-transform duration-75`}
            style={{
              transform: `translate(${panX}%, ${panY}%) scale(${zoom})`,
              transformOrigin: 'center center',
              ...(checkerboard ? STAGE_CHECKERBOARD : {}),
            }}
          />
        </div>

        <div className="flex flex-col items-center justify-between rounded-btn border border-brand-border bg-white px-1.5 py-2 shadow-sm">
          <span className="text-[9px] font-bold uppercase text-brand-muted">Y</span>
          <input
            type="range"
            aria-label="Pan Y"
            min={-100}
            max={100}
            value={panY}
            onChange={(e) => setPanY(Number(e.target.value))}
            className={`my-2 ${panTrackHeightClass} w-4 cursor-pointer accent-brand-petrol`}
            style={{ writingMode: 'vertical-lr' }}
          />
          <span className="font-mono text-[9px] text-brand-subtle">{panY}</span>
        </div>
      </div>

      <div className="mt-2 flex w-full max-w-md items-center gap-2 rounded-btn border border-brand-border bg-white px-3 py-1.5 shadow-sm">
        <span className="text-[10px] font-bold uppercase text-brand-muted">X</span>
        <input
          type="range"
          aria-label="Pan X"
          min={-100}
          max={100}
          value={panX}
          onChange={(e) => setPanX(Number(e.target.value))}
          className="w-full cursor-pointer accent-brand-petrol"
        />
        <span className="min-w-[28px] text-right font-mono text-[10px] text-brand-subtle">
          {panX}
        </span>
      </div>
    </div>
  );
}
