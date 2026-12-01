import { useEffect, useState } from 'react';
import { Code2, Columns2, Download, Loader2, Maximize2 } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { formatDefaultStepDescription, type GenerationNode } from '../../types/studio';
import { RemoveBgIcon } from '../icons/StudioIcons';
import { ZoomableImageViewer } from '../shared/ZoomableImageViewer';

function extractAlphaMaskDataUrl(srcUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize 2D context for alpha preview'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        data[i] = alpha;
        data[i + 1] = alpha;
        data[i + 2] = alpha;
        data[i + 3] = 255;
      }
      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Failed to load image for alpha extraction'));
    img.src = srcUrl;
  });
}

export interface StudioHeroStageProps {
  selectedNode: GenerationNode;
  stageParentNode: GenerationNode | null;
  toolPreviewUrl: string | null;
  onSelectParent: (parentNodeId: string) => void;
}

export function StudioHeroStage({
  selectedNode,
  stageParentNode,
  toolPreviewUrl,
  onSelectParent,
}: StudioHeroStageProps) {
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);
  const toggleCompareNode = useStudioStore((s) => s.toggleCompareNode);
  const setCompareModalOpen = useStudioStore((s) => s.setCompareModalOpen);
  const setPreviewModalImage = useStudioStore((s) => s.setPreviewModalImage);

  const [showNormalizedPayload, setShowNormalizedPayload] = useState(false);
  const [showMaskOnStage, setShowMaskOnStage] = useState(false);
  const [generatedAlphaUrl, setGeneratedAlphaUrl] = useState<string | null>(null);

  const baseStageSrc = toolPreviewUrl ?? selectedNode.image_url ?? null;

  useEffect(() => {
    if (!showMaskOnStage || !baseStageSrc) {
      setGeneratedAlphaUrl(null);
      return;
    }
    if (!toolPreviewUrl && selectedNode.mask_url) {
      setGeneratedAlphaUrl(selectedNode.mask_url);
      return;
    }

    let cancelled = false;
    void extractAlphaMaskDataUrl(baseStageSrc)
      .then((url) => {
        if (!cancelled) setGeneratedAlphaUrl(url);
      })
      .catch(() => {
        if (!cancelled) setGeneratedAlphaUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [showMaskOnStage, baseStageSrc, toolPreviewUrl, selectedNode.mask_url]);

  const defaultDesc = formatDefaultStepDescription(selectedNode);
  const stageImageSrc =
    showMaskOnStage && generatedAlphaUrl ? generatedAlphaUrl : baseStageSrc;
  const showCheckerboard =
    !showMaskOnStage && (selectedNode.operation === 'remove_bg' || Boolean(toolPreviewUrl));
  const hasPayload = Object.keys(selectedNode.normalized_fal_arguments || {}).length > 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <div className="rounded border border-brand-border bg-white px-2.5 py-1 shadow-sm">
            <span className="font-bold text-brand-ink">{selectedNode.label}</span>
            {selectedNode.label !== defaultDesc ? (
              <span className="ml-2 text-[11px] font-medium text-brand-muted">
                ({defaultDesc})
              </span>
            ) : null}
          </div>
          {stageParentNode ? (
            <button
              type="button"
              onClick={() => onSelectParent(stageParentNode.id)}
              className="inline-flex items-center gap-1 rounded border border-brand-petrol/25 bg-brand-mintSoft px-2.5 py-1 font-semibold text-brand-petrol hover:bg-brand-mint"
            >
              <span>↳ Derived from Step #{stageParentNode.step_index}</span>
            </button>
          ) : null}
        </div>

        {selectedNode.image_url ? (
          <div className="flex items-center gap-2">
            {stageImageSrc ? (
              <button
                type="button"
                onClick={() =>
                  setPreviewModalImage({
                    src: stageImageSrc,
                    title: `${selectedNode.label} • Step #${selectedNode.step_index}`,
                  })
                }
                aria-label="Open full scale image viewer"
                title="Open full scale viewer"
                className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3 py-1.5 text-xs font-bold text-brand-ink hover:border-brand-petrol"
              >
                <Maximize2 className="h-3.5 w-3.5 text-brand-petrol" />
                <span>Full Scale</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                if (!compareNodeIds.includes(selectedNode.id)) {
                  toggleCompareNode(selectedNode.id);
                }
                setCompareModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3 py-1.5 text-xs font-bold text-brand-ink hover:border-brand-petrol"
            >
              <Columns2 className="h-3.5 w-3.5 text-brand-petrol" />
              <span>Compare Side-by-Side</span>
            </button>
          </div>
        ) : null}
      </div>

      <div className="my-4 flex flex-1 flex-col items-center justify-center">
        {selectedNode.status === 'running' ? (
          <div className="flex h-96 w-full max-w-lg flex-col items-center justify-center rounded-card border border-brand-border bg-white p-8 text-center shadow-sm">
            <Loader2 className="h-9 w-9 animate-spin text-brand-petrol" />
            <p className="mt-3 text-sm font-bold text-brand-ink">
              Rendering with {selectedNode.model_name}...
            </p>
            <p className="mt-1 line-clamp-2 text-xs text-brand-muted">{selectedNode.prompt}</p>
          </div>
        ) : selectedNode.status === 'error' ? (
          <div className="w-full max-w-lg rounded-card border border-red-200 bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-bold text-red-700">Generation Failed</p>
            <p className="mt-1.5 text-xs text-brand-muted">
              {selectedNode.error_message || 'Check your API key or model parameters.'}
            </p>
          </div>
        ) : selectedNode.image_url && stageImageSrc ? (
          <div className="flex flex-col items-center">
            <ZoomableImageViewer
              src={stageImageSrc}
              alt={selectedNode.prompt}
              checkerboard={showCheckerboard}
            />

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-brand-ink">
              <span className="rounded-full border border-brand-border bg-white px-3 py-1 font-semibold">
                {selectedNode.model_name} • {selectedNode.effective_aspect_ratio}
                {selectedNode.seed ? ` • Seed ${selectedNode.seed}` : ''}
                {selectedNode.duration_ms
                  ? ` • ${(selectedNode.duration_ms / 1000).toFixed(1)}s`
                  : ''}
              </span>

              <button
                type="button"
                onClick={() => setShowMaskOnStage((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-bold transition ${
                  showMaskOnStage
                    ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                    : 'border-brand-petrol/40 bg-brand-mintSoft text-brand-petrol hover:bg-brand-mint'
                }`}
              >
                <RemoveBgIcon size={13} />
                <span>{showMaskOnStage ? 'Show Image' : 'Show Alpha Channel'}</span>
              </button>

              <a
                href={toolPreviewUrl ?? selectedNode.image_url}
                download={`${selectedNode.id}.png`}
                className="inline-flex items-center gap-1 rounded-full border border-brand-border bg-white px-3 py-1 font-semibold hover:bg-brand-mintSoft"
              >
                <Download className="h-3.5 w-3.5 text-brand-petrol" />
                <span>Download</span>
              </a>

              {hasPayload ? (
                <button
                  type="button"
                  onClick={() => setShowNormalizedPayload((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full border border-brand-border bg-white px-3 py-1 font-semibold hover:bg-brand-mintSoft"
                >
                  <Code2 className="h-3.5 w-3.5 text-brand-petrol" />
                  <span>{showNormalizedPayload ? 'Hide API Payload' : 'API Payload'}</span>
                </button>
              ) : null}
            </div>

            {selectedNode.aspect_ratio_note ? (
              <p className="mt-1.5 text-[11px] text-brand-muted">
                {selectedNode.aspect_ratio_note}
              </p>
            ) : null}

            {showNormalizedPayload ? (
              <pre className="mt-3 max-w-xl overflow-x-auto rounded-btn border border-brand-border bg-white p-3 text-[11px] text-brand-ink shadow-sm">
                {JSON.stringify(selectedNode.normalized_fal_arguments, null, 2)}
              </pre>
            ) : null}
          </div>
        ) : (
          <div className="rounded-card border border-brand-border bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-bold text-brand-ink">{selectedNode.label} (Draft)</p>
            <p className="mt-1 text-xs text-brand-muted">
              Switch to Node Canvas to run this draft node, or generate from the left panel.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
