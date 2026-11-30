import { useState, type CSSProperties } from 'react';
import { Code2, Download, GitBranch, Loader2, Minus, Plus, RotateCcw } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { formatDefaultStepDescription, type GenerationNode } from '../../types/studio';
import { RemoveBgIcon } from '../icons/StudioIcons';

const STAGE_CHECKERBOARD: CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
  backgroundSize: '14px 14px',
  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
};

function resolveStageImageSrc(
  selectedNode: GenerationNode,
  toolPreviewUrl: string | null,
  showMaskOnStage: boolean,
): string | null {
  if (toolPreviewUrl) {
    return toolPreviewUrl;
  }
  if (selectedNode.operation === 'remove_bg' && showMaskOnStage && selectedNode.mask_url) {
    return selectedNode.mask_url;
  }
  return selectedNode.image_url ?? null;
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
  const setViewMode = useStudioStore((s) => s.setViewMode);

  const [showNormalizedPayload, setShowNormalizedPayload] = useState(false);
  const [showMaskOnStage, setShowMaskOnStage] = useState(false);
  const [stageZoom, setStageZoom] = useState(1);
  const [stagePanX, setStagePanX] = useState(0);
  const [stagePanY, setStagePanY] = useState(0);

  const defaultDesc = formatDefaultStepDescription(selectedNode);
  const stageImageSrc = resolveStageImageSrc(selectedNode, toolPreviewUrl, showMaskOnStage);
  const showCheckerboard = selectedNode.operation === 'remove_bg' || Boolean(toolPreviewUrl);
  const hasPayload = Object.keys(selectedNode.normalized_fal_arguments || {}).length > 0;
  const isViewportModified = stageZoom !== 1 || stagePanX !== 0 || stagePanY !== 0;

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

        <button
          type="button"
          onClick={() => setViewMode('canvas')}
          className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3 py-1.5 text-xs font-bold text-brand-ink hover:border-brand-petrol"
        >
          <GitBranch className="h-3.5 w-3.5 text-brand-petrol" />
          <span>Inspect Lineage & Advanced Params in Node Canvas</span>
        </button>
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
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-2 py-1 text-xs shadow-sm">
              <button
                type="button"
                onClick={() => setStageZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out stage image"
                title="Zoom out"
                className="flex h-6 w-6 items-center justify-center rounded border border-brand-border bg-brand-canvas text-brand-ink hover:bg-brand-mintSoft"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[46px] text-center font-mono text-[11px] font-bold text-brand-ink">
                {Math.round(stageZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setStageZoom((z) => Math.min(4.0, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in stage image"
                title="Zoom in"
                className="flex h-6 w-6 items-center justify-center rounded border border-brand-border bg-brand-canvas text-brand-ink hover:bg-brand-mintSoft"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              {isViewportModified ? (
                <button
                  type="button"
                  onClick={() => {
                    setStageZoom(1);
                    setStagePanX(0);
                    setStagePanY(0);
                  }}
                  title="Reset zoom and position"
                  className="ml-1 inline-flex items-center gap-1 rounded border border-brand-petrol/30 bg-brand-mintSoft px-2 py-0.5 text-[10px] font-bold text-brand-petrol hover:bg-brand-mint"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              ) : null}
            </div>

            <div className="flex items-stretch gap-2.5">
              <div className="overflow-hidden rounded-card border border-brand-border bg-white p-2 shadow-md">
                <img
                  src={stageImageSrc}
                  alt={selectedNode.prompt}
                  className="max-h-[50vh] max-w-full rounded-[8px] object-contain transition-transform duration-75"
                  style={{
                    transform: `translate(${stagePanX}%, ${stagePanY}%) scale(${stageZoom})`,
                    transformOrigin: 'center center',
                    ...(showCheckerboard ? STAGE_CHECKERBOARD : {}),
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
                  value={stagePanY}
                  onChange={(e) => setStagePanY(Number(e.target.value))}
                  className="my-2 h-40 w-4 cursor-pointer accent-brand-petrol"
                  style={{ writingMode: 'vertical-lr' }}
                />
                <span className="font-mono text-[9px] text-brand-subtle">{stagePanY}</span>
              </div>
            </div>

            <div className="mt-2 flex w-full max-w-md items-center gap-2 rounded-btn border border-brand-border bg-white px-3 py-1.5 shadow-sm">
              <span className="text-[10px] font-bold uppercase text-brand-muted">X</span>
              <input
                type="range"
                aria-label="Pan X"
                min={-100}
                max={100}
                value={stagePanX}
                onChange={(e) => setStagePanX(Number(e.target.value))}
                className="w-full cursor-pointer accent-brand-petrol"
              />
              <span className="min-w-[28px] text-right font-mono text-[10px] text-brand-subtle">
                {stagePanX}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-brand-ink">
              <span className="rounded-full border border-brand-border bg-white px-3 py-1 font-semibold">
                {selectedNode.model_name} • {selectedNode.effective_aspect_ratio}
                {selectedNode.seed ? ` • Seed ${selectedNode.seed}` : ''}
                {selectedNode.duration_ms
                  ? ` • ${(selectedNode.duration_ms / 1000).toFixed(1)}s`
                  : ''}
              </span>

              {selectedNode.operation === 'remove_bg' && selectedNode.mask_url ? (
                <button
                  type="button"
                  onClick={() => setShowMaskOnStage((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full border border-brand-petrol bg-brand-mintSoft px-3 py-1 font-bold text-brand-petrol hover:bg-brand-mint"
                >
                  <RemoveBgIcon size={13} />
                  <span>{showMaskOnStage ? 'Show Cutout' : 'Show Alpha Mask'}</span>
                </button>
              ) : null}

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
