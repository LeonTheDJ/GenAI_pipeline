import { useState } from 'react';
import {
  ArrowRight,
  Coins,
  Columns2,
  FolderPlus,
  GitBranch,
  LayoutTemplate,
  Plus,
  Redo2,
  RefreshCw,
  Settings,
  Undo2,
} from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function HeaderBar() {
  const viewMode = useStudioStore((s) => s.viewMode);
  const setViewMode = useStudioStore((s) => s.setViewMode);
  const keyStatus = useStudioStore((s) => s.keyStatus);
  const budget = useStudioStore((s) => s.budget);
  const refreshBudget = useStudioStore((s) => s.refreshBudget);
  const setApiKeyModalOpen = useStudioStore((s) => s.setApiKeyModalOpen);
  const setCompareModalOpen = useStudioStore((s) => s.setCompareModalOpen);
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);
  const sessions = useStudioStore((s) => s.sessions);
  const activeSession = useStudioStore((s) => s.activeSession);
  const selectSession = useStudioStore((s) => s.selectSession);
  const createNewSession = useStudioStore((s) => s.createNewSession);
  const addCanvasDraftNode = useStudioStore((s) => s.addCanvasDraftNode);
  const refreshWorkspace = useStudioStore((s) => s.refreshWorkspace);
  const isRefreshingUi = useStudioStore((s) => s.isRefreshingUi);
  const canUndo = useStudioStore((s) => s.historyPast.length > 0 || s.pendingEditSnapshot !== null);
  const canRedo = useStudioStore((s) => s.historyFuture.length > 0);
  const isRestoringHistory = useStudioStore((s) => s.isRestoringHistory);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const [creatingSession, setCreatingSession] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [budgetPopoverOpen, setBudgetPopoverOpen] = useState(false);

  const completedCount =
    activeSession?.nodes.filter((n) => n.status === 'completed' && n.image_url).length ?? 0;

  const handleCreateSession = async () => {
    const title = newSessionTitle.trim() || `Campaign Session ${sessions.length + 1}`;
    await createNewSession(title);
    setNewSessionTitle('');
    setCreatingSession(false);
  };

  return (
    <header className="shrink-0 select-none">
      {/* Top Primary Petrol Corporate Bar (#01605B) */}
      <div className="flex h-14 items-center justify-between bg-brand-petrol px-6 text-white">
        <div className="flex items-center gap-3">
          <span className="text-xl font-extrabold uppercase tracking-tight">
            GENAI CREATIVE STUDIO
          </span>
          <span className="hidden rounded bg-brand-mint px-2 py-0.5 text-[11px] font-bold text-brand-petrol sm:inline-block">
            Multi-Model Iterative Pipeline
          </span>
        </div>

        <div className="relative flex items-center gap-2.5">
          {/* Live Budget Monitor Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                void refreshBudget();
                setBudgetPopoverOpen((v) => !v);
              }}
              title="Inspect fal.ai API spend & remaining budget"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
            >
              <Coins className="h-3.5 w-3.5 text-brand-mint" />
              <span>
                {budget
                  ? `${budget.total_spend_eur.toFixed(3)}€ / ${budget.budget_cap_eur.toFixed(0)}€`
                  : '0.00€ / 30€'}
              </span>
            </button>

            {budgetPopoverOpen && budget ? (
              <div className="absolute right-0 top-11 z-50 w-80 rounded-card border border-brand-border bg-white p-4 text-xs text-brand-ink shadow-xl">
                <div className="flex items-center justify-between border-b border-brand-border pb-2">
                  <span className="font-bold text-brand-ink">API Spend & Budget Monitor</span>
                  <button
                    type="button"
                    onClick={() => setBudgetPopoverOpen(false)}
                    className="text-brand-muted hover:text-brand-ink"
                  >
                    ✕
                  </button>
                </div>

                <div className="mt-3 space-y-2">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-brand-muted">Used (Persistent Ledger)</span>
                    <span className="font-bold text-brand-petrol">
                      {budget.total_spend_eur.toFixed(4)} € ({budget.total_generations} runs)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-brand-canvas">
                    <div
                      className="h-full bg-brand-petrol"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(1, (budget.total_spend_eur / budget.budget_cap_eur) * 100),
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-brand-muted">Remaining of {budget.budget_cap_eur.toFixed(2)} €</span>
                    <span className="font-bold text-brand-ink">
                      {budget.remaining_budget_eur.toFixed(4)} €
                    </span>
                  </div>
                </div>

                {Object.keys(budget.by_model).length > 0 ? (
                  <div className="mt-3 border-t border-brand-border pt-2.5 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">
                      Breakdown by Model
                    </div>
                    {Object.entries(budget.by_model).map(([modelId, info]) => (
                      <div key={modelId} className="flex items-center justify-between text-[11px]">
                        <span className="truncate pr-2 font-medium">
                          {info.name} <span className="text-brand-subtle">({info.count}×)</span>
                        </span>
                        <span className="shrink-0 font-mono font-bold text-brand-petrol">
                          {info.total_cost_eur.toFixed(4)} €
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}

                <p className="mt-3 rounded bg-brand-mintSoft px-2.5 py-1.5 text-[10px] text-brand-petrol">
                  Local tools (Remove Bg, Color Correct, Transform, Blend) run locally at 0.0000 €.
                </p>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setApiKeyModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-brand-ink shadow-sm transition hover:bg-brand-mintSoft"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                keyStatus?.configured ? 'bg-brand-petrol' : 'bg-amber-500'
              }`}
            />
            <span>
              {keyStatus?.configured
                ? keyStatus.source === 'ui_override'
                  ? 'API Key Ready (Custom)'
                  : 'API Key Configured'
                : 'Configure API Key'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setApiKeyModalOpen(true)}
            aria-label="Open API Key Settings"
            className="rounded-btn p-2 text-white/90 transition hover:bg-white/10 hover:text-white"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Secondary Pure White Navigation Bar (#FFFFFF) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border bg-white px-6">
        <nav className="flex items-center gap-7" aria-label="Workspace view mode">
          <button
            type="button"
            onClick={() => setViewMode('studio')}
            className={`relative flex items-center gap-2 py-3.5 text-sm font-bold transition ${
              viewMode === 'studio'
                ? 'text-brand-ink'
                : 'text-brand-muted hover:text-brand-ink'
            }`}
          >
            <LayoutTemplate className="h-4 w-4 text-brand-petrol" />
            <span>Studio View</span>
            {viewMode === 'studio' ? (
              <span className="absolute inset-x-0 bottom-0 h-[3px] bg-brand-petrol" />
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => setViewMode('canvas')}
            className={`relative flex items-center gap-2 py-3.5 text-sm font-bold transition ${
              viewMode === 'canvas'
                ? 'text-brand-ink'
                : 'text-brand-muted hover:text-brand-ink'
            }`}
          >
            <GitBranch className="h-4 w-4 text-brand-petrol" />
            <span>Node Canvas</span>
            <span className="rounded bg-brand-canvas px-1.5 py-0.5 text-[11px] font-semibold text-brand-muted">
              {activeSession?.nodes.length ?? 0}
            </span>
            {viewMode === 'canvas' ? (
              <span className="absolute inset-x-0 bottom-0 h-[3px] bg-brand-petrol" />
            ) : null}
          </button>

          <button
            type="button"
            disabled={isRefreshingUi}
            onClick={() => void refreshWorkspace()}
            title="Refresh Studio viewer, Session History, and Node Canvas"
            className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-brand-canvas/60 px-3 py-1.5 text-xs font-bold text-brand-ink shadow-sm transition hover:border-brand-petrol hover:bg-brand-mintSoft disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-brand-petrol ${isRefreshingUi ? 'animate-spin' : ''}`}
            />
            <span>Refresh UI</span>
          </button>

          <div className="flex items-center gap-1" role="group" aria-label="Undo and Redo">
            <button
              type="button"
              disabled={!canUndo || isRestoringHistory}
              onClick={() => void undo()}
              title="Undo (Ctrl+Z)"
              aria-label="Undo (Ctrl+Z)"
              className="inline-flex items-center justify-center rounded-btn border border-brand-border bg-brand-canvas/60 p-1.5 text-brand-ink shadow-sm transition hover:border-brand-petrol hover:bg-brand-mintSoft disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5 text-brand-petrol" />
            </button>
            <button
              type="button"
              disabled={!canRedo || isRestoringHistory}
              onClick={() => void redo()}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo (Ctrl+Shift+Z)"
              className="inline-flex items-center justify-center rounded-btn border border-brand-border bg-brand-canvas/60 p-1.5 text-brand-ink shadow-sm transition hover:border-brand-petrol hover:bg-brand-mintSoft disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5 text-brand-petrol" />
            </button>
          </div>
        </nav>

        {/* Right contextual controls: Session switcher + Node Canvas / Compare actions */}
        <div className="flex items-center gap-2.5 py-2">
          {creatingSession ? (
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
          ) : (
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
          )}

          {completedCount >= 2 ? (
            <button
              type="button"
              onClick={() => setCompareModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3 py-1.5 text-xs font-bold text-brand-ink hover:bg-brand-canvas"
            >
              <Columns2 className="h-3.5 w-3.5 text-brand-petrol" />
              <span>
                Compare{' '}
                {compareNodeIds.length > 0 ? `Selected (${compareNodeIds.length})` : 'Side-by-Side'}
              </span>
            </button>
          ) : null}

          {viewMode === 'canvas' ? (
            <button
              type="button"
              onClick={() => void addCanvasDraftNode(activeSession?.selected_node_id ?? null)}
              className="inline-flex items-center gap-1.5 rounded-btn bg-brand-cta px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-brand-ctaHover"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>Add Generation Node</span>
              <Plus className="h-3.5 w-3.5 opacity-80" />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
