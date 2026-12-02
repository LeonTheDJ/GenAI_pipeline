import { useState } from 'react';
import { AlertTriangle, FolderPlus, Trash2 } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function SessionSwitcherControls() {
  const sessions = useStudioStore((s) => s.sessions);
  const activeSession = useStudioStore((s) => s.activeSession);
  const selectSession = useStudioStore((s) => s.selectSession);
  const createNewSession = useStudioStore((s) => s.createNewSession);
  const deleteSession = useStudioStore((s) => s.deleteSession);

  const [creatingSession, setCreatingSession] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleCreateSession(): Promise<void> {
    const title = newSessionTitle.trim() || `Campaign Session ${sessions.length + 1}`;
    await createNewSession(title);
    setNewSessionTitle('');
    setCreatingSession(false);
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!activeSession || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteSession(activeSession.id);
      setConfirmingDelete(false);
    } finally {
      setIsDeleting(false);
    }
  }

  if (creatingSession) {
    return (
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={newSessionTitle}
          onChange={(e) => setNewSessionTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleCreateSession();
            if (e.key === 'Escape') setCreatingSession(false);
          }}
          placeholder="Campaign name..."
          autoFocus
          className="w-44 rounded-btn border border-brand-petrol px-2.5 py-1.5 text-xs focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void handleCreateSession()}
          className="rounded-btn bg-brand-cta px-2.5 py-1.5 text-xs font-bold text-white"
        >
          Create
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        <label htmlFor="session-select" className="sr-only">
          Active Session
        </label>
        <select
          id="session-select"
          value={activeSession?.id ?? ''}
          onChange={(e) => void selectSession(e.target.value)}
          className="rounded-btn border border-brand-border bg-brand-canvas/60 px-2.5 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
        >
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              Session: {s.name} ({s.node_count})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setCreatingSession(true)}
          title="Start a new campaign session"
          className="inline-flex items-center gap-1 rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-ink hover:bg-brand-canvas"
        >
          <FolderPlus className="h-3.5 w-3.5 text-brand-petrol" />
          <span className="hidden md:inline">New Session</span>
        </button>
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          disabled={!activeSession}
          title="Delete active session"
          aria-label="Delete session"
          className="inline-flex items-center justify-center rounded-btn border border-brand-border bg-white p-1.5 text-brand-muted transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {confirmingDelete && activeSession ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => !isDeleting && setConfirmingDelete(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !isDeleting) setConfirmingDelete(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-session-title"
        >
          <div
            className="w-full max-w-sm rounded-panel border border-brand-border bg-white p-5 shadow-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 id="delete-session-title" className="text-sm font-bold text-brand-ink">
                  Delete session?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-brand-muted">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-brand-ink">&ldquo;{activeSession.name}&rdquo;</span>?
                  This will permanently remove all {activeSession.nodes.length} step
                  {activeSession.nodes.length === 1 ? '' : 's'} in this session and cannot be undone.
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={isDeleting}
                className="rounded-btn border border-brand-border bg-white px-3 py-1.5 text-xs font-semibold text-brand-ink hover:bg-brand-canvas disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="rounded-btn bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete Session'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
