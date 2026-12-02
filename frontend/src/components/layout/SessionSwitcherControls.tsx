import { useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function SessionSwitcherControls() {
  const sessions = useStudioStore((s) => s.sessions);
  const activeSession = useStudioStore((s) => s.activeSession);
  const selectSession = useStudioStore((s) => s.selectSession);
  const createNewSession = useStudioStore((s) => s.createNewSession);

  const [creatingSession, setCreatingSession] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');

  async function handleCreateSession(): Promise<void> {
    const title = newSessionTitle.trim() || `Campaign Session ${sessions.length + 1}`;
    await createNewSession(title);
    setNewSessionTitle('');
    setCreatingSession(false);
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
    </div>
  );
}
