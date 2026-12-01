import { useEffect } from 'react';
import { Maximize2, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { ZoomableImageViewer } from '../shared/ZoomableImageViewer';

export function ImageLightboxModal() {
  const previewModalImage = useStudioStore((s) => s.previewModalImage);
  const setPreviewModalImage = useStudioStore((s) => s.setPreviewModalImage);

  useEffect(() => {
    if (!previewModalImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewModalImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewModalImage, setPreviewModalImage]);

  if (!previewModalImage) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-6 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={previewModalImage.title || 'Full Scale Image Viewer'}
      onClick={() => setPreviewModalImage(null)}
    >
      <div
        className="flex max-h-[95vh] w-full max-w-6xl flex-col rounded-card border border-brand-border bg-brand-canvas shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-brand-border bg-white px-5 py-3 rounded-t-card">
          <div className="flex items-center gap-2">
            <Maximize2 className="h-4 w-4 text-brand-petrol" />
            <h2 className="text-sm font-bold text-brand-ink">
              {previewModalImage.title || 'Full Scale Image Viewer'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setPreviewModalImage(null)}
            aria-label="Close full scale viewer"
            className="rounded-btn p-1.5 text-brand-muted hover:bg-brand-canvas hover:text-brand-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto p-6">
          <ZoomableImageViewer
            src={previewModalImage.src}
            alt={previewModalImage.title || 'Full Scale Preview'}
            checkerboard
            maxHeightClass="max-h-[70vh]"
            panTrackHeightClass="h-56"
          />
        </div>
      </div>
    </div>
  );
}
