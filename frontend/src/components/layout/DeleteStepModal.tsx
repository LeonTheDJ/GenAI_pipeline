import { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function DeleteStepModal() {
  const pendingDeleteNodeId = useStudioStore((s) => s.pendingDeleteNodeId);
  const setPendingDeleteNodeId = useStudioStore((s) => s.setPendingDeleteNodeId);
  const deleteCanvasNode = useStudioStore((s) => s.deleteCanvasNode);
  const activeSession = useStudioStore((s) => s.activeSession);

  useEffect(() => {
    if (!pendingDeleteNodeId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingDeleteNodeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingDeleteNodeId, setPendingDeleteNodeId]);

  if (!pendingDeleteNodeId) return null;

  const targetNode = activeSession?.nodes.find((n) => n.id === pendingDeleteNodeId) ?? null;

  function handleConfirm(): void {
    if (!pendingDeleteNodeId) return;
    const idToDelete = pendingDeleteNodeId;
    setPendingDeleteNodeId(null);
    void deleteCanvasNode(idToDelete);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-step-modal-title"
      onClick={() => setPendingDeleteNodeId(null)}
    >
      <div
        className="w-full max-w-sm rounded-card border border-brand-border bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-brand-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-red-600" />
            <h2 id="delete-step-modal-title" className="text-sm font-bold text-brand-ink">
              Delete Step
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setPendingDeleteNodeId(null)}
            aria-label="Close"
            className="rounded p-1 text-brand-muted hover:bg-brand-canvas hover:text-brand-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 px-5 py-4 text-xs text-brand-ink">
          <p className="font-medium">Are you sure you want to delete this step?</p>
          {targetNode ? (
            <p className="rounded border border-brand-border bg-brand-canvas px-2.5 py-1.5 text-[11px] font-semibold text-brand-muted">
              {targetNode.label}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-brand-border px-5 py-3">
          <button
            type="button"
            onClick={() => setPendingDeleteNodeId(null)}
            className="rounded-btn border border-brand-border bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-ink hover:bg-brand-canvas"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-btn bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-700"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
