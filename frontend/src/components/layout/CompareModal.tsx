import { useEffect } from 'react';
import { ArrowRight, Columns2, Download, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { triggerImageDownload } from '../../utils/downloadImage';

export function CompareModal() {
  const isOpen = useStudioStore((s) => s.isCompareModalOpen);
  const setOpen = useStudioStore((s) => s.setCompareModalOpen);
  const activeSession = useStudioStore((s) => s.activeSession);
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);
  const toggleCompareNode = useStudioStore((s) => s.toggleCompareNode);
  const prepareIterationFromNode = useStudioStore((s) => s.prepareIterationFromNode);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

  if (!isOpen || !activeSession) return null;

  const completedNodes = activeSession.nodes.filter((n) => n.status === 'completed' && n.image_url);
  const comparedNodes =
    compareNodeIds.length > 0
      ? completedNodes.filter((n) => compareNodeIds.includes(n.id))
      : completedNodes.slice(-2);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-6 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col rounded-card border border-brand-border bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-brand-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Columns2 className="h-5 w-5 text-brand-petrol" />
            <div>
              <h2 id="compare-modal-title" className="text-lg font-bold text-brand-ink">
                Side-by-Side Model & Iteration Comparison
              </h2>
              <p className="text-xs text-brand-muted">
                Select up to 3 generated results below to evaluate prompt adherence, typography, and
                lighting across models.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close comparison"
            className="rounded-btn p-1.5 text-brand-muted hover:bg-brand-canvas hover:text-brand-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Selector strip */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-brand-border bg-brand-canvas px-6 py-2.5">
          <span className="text-xs font-bold uppercase tracking-wide text-brand-muted">
            Compare Items:
          </span>
          {completedNodes.map((node) => {
            const active = comparedNodes.some((c) => c.id === node.id);
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => toggleCompareNode(node.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-btn border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-brand-petrol bg-brand-mintSoft text-brand-petrol'
                    : 'border-brand-border bg-white text-brand-muted hover:text-brand-ink'
                }`}
              >
                <span>#{node.step_index}</span>
                <span>•</span>
                <span>{node.model_name}</span>
              </button>
            );
          })}
        </div>

        {/* Comparison columns */}
        <div className="flex-1 overflow-y-auto p-6">
          {comparedNodes.length === 0 ? (
            <div className="py-16 text-center text-sm text-brand-muted">
              Generate at least two images in this session to compare them side-by-side.
            </div>
          ) : (
            <div
              className={`grid gap-5 ${
                comparedNodes.length === 1
                  ? 'grid-cols-1 max-w-xl mx-auto'
                  : comparedNodes.length === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 md:grid-cols-3'
              }`}
            >
              {comparedNodes.map((node) => (
                <div
                  key={node.id}
                  className="flex flex-col overflow-hidden rounded-card border border-brand-border bg-brand-canvas/50"
                >
                  <div className="flex items-center justify-between border-b border-brand-border bg-white px-4 py-3">
                    <div>
                      <span className="text-xs font-bold text-brand-petrol">
                        Step #{node.step_index}
                      </span>
                      <h3 className="text-sm font-bold text-brand-ink">{node.model_name}</h3>
                    </div>
                    <span className="rounded bg-brand-mint px-2 py-0.5 text-[11px] font-bold text-brand-petrol">
                      {node.effective_aspect_ratio}
                    </span>
                  </div>

                  <div className="flex h-72 items-center justify-center bg-brand-canvas p-3">
                    {node.image_url ? (
                      <img
                        src={node.image_url}
                        alt={node.prompt}
                        className="max-h-full max-w-full rounded object-contain shadow-sm"
                      />
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col justify-between space-y-3 bg-white p-4 text-xs">
                    <div className="space-y-2">
                      <p className="line-clamp-3 text-brand-ink">
                        <span className="font-bold text-brand-muted">Prompt: </span>
                        {node.prompt}
                      </p>
                      <div className="flex flex-wrap gap-1.5 text-[11px] text-brand-muted">
                        <span className="rounded border border-brand-border px-1.5 py-0.5">
                          Mode: {node.operation}
                        </span>
                        {node.seed ? (
                          <span className="rounded border border-brand-border px-1.5 py-0.5">
                            Seed: {node.seed}
                          </span>
                        ) : null}
                        {node.duration_ms ? (
                          <span className="rounded border border-brand-border px-1.5 py-0.5">
                            {(node.duration_ms / 1000).toFixed(1)}s
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-brand-border pt-3">
                      {node.image_url ? (
                        <a
                          href={node.image_url}
                          download={`${node.id}.png`}
                          onClick={(e) => {
                            if (node.image_url) {
                              void triggerImageDownload(e, node.image_url, `${node.id}.png`);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-btn border border-brand-border px-2.5 py-1.5 font-semibold text-brand-ink hover:bg-brand-canvas"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Save
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          prepareIterationFromNode(node, 'edit');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-btn bg-brand-cta px-3 py-1.5 font-bold text-white hover:bg-brand-ctaHover"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                        Iterate from #{node.step_index}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
