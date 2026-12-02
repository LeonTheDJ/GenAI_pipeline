import {
  ArrowRight,
  Columns2,
  GitBranch,
  LayoutTemplate,
  Plus,
  Redo2,
  RefreshCw,
  Settings,
  Undo2,
} from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { formatKeyStatusPillLabel } from '../../types/studio';
import { BudgetMonitorPopover } from './BudgetMonitorPopover';
import { SessionSwitcherControls } from './SessionSwitcherControls';

export function HeaderBar() {
  const viewMode = useStudioStore((s) => s.viewMode);
  const setViewMode = useStudioStore((s) => s.setViewMode);
  const keyStatus = useStudioStore((s) => s.keyStatus);
  const setApiKeyModalOpen = useStudioStore((s) => s.setApiKeyModalOpen);
  const setCompareModalOpen = useStudioStore((s) => s.setCompareModalOpen);
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);
  const activeSession = useStudioStore((s) => s.activeSession);
  const addCanvasDraftNode = useStudioStore((s) => s.addCanvasDraftNode);
  const refreshWorkspace = useStudioStore((s) => s.refreshWorkspace);
  const isRefreshingUi = useStudioStore((s) => s.isRefreshingUi);
  const canUndo = useStudioStore((s) => s.historyPast.length > 0 || s.pendingEditSnapshot !== null);
  const canRedo = useStudioStore((s) => s.historyFuture.length > 0);
  const isRestoringHistory = useStudioStore((s) => s.isRestoringHistory);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const completedCount =
    activeSession?.nodes.filter((n) => n.status === 'completed' && n.image_url).length ?? 0;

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
          <BudgetMonitorPopover />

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
            <span>{formatKeyStatusPillLabel(keyStatus)}</span>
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
            title="Refresh workspace and reapply all non-AI effects"
            className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-brand-canvas/60 px-3 py-1.5 text-xs font-bold text-brand-ink shadow-sm transition hover:border-brand-petrol hover:bg-brand-mintSoft disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-brand-petrol ${isRefreshingUi ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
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

        <div className="flex items-center gap-2.5 py-2">
          <SessionSwitcherControls />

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
