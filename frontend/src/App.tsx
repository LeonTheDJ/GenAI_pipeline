import { useEffect } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { NodeCanvasView } from './components/canvas/NodeCanvasView';
import { ApiKeyModal } from './components/layout/ApiKeyModal';
import { CompareModal } from './components/layout/CompareModal';
import { DeleteStepModal } from './components/layout/DeleteStepModal';
import { HeaderBar } from './components/layout/HeaderBar';
import { ImageLightboxModal } from './components/layout/ImageLightboxModal';
import { StudioView } from './components/studio/StudioView';
import { useStudioStore } from './store/useStudioStore';

export function App() {
  const initialized = useStudioStore((s) => s.initialized);
  const loadingInit = useStudioStore((s) => s.loadingInit);
  const viewMode = useStudioStore((s) => s.viewMode);
  const errorBanner = useStudioStore((s) => s.errorBanner);
  const clearError = useStudioStore((s) => s.clearError);
  const initialize = useStudioStore((s) => s.initialize);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key.toLowerCase() !== 'z') return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      e.preventDefault();
      if (e.shiftKey) {
        void redo();
      } else {
        void undo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  function renderMainContent() {
    if (!initialized && loadingInit) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-brand-muted">
          <Loader2 className="h-7 w-7 animate-spin text-brand-petrol" />
          <span className="text-sm font-semibold">Loading Creative Studio Workspace...</span>
        </div>
      );
    }
    if (viewMode === 'studio') {
      return <StudioView />;
    }
    return <NodeCanvasView />;
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-brand-canvas text-brand-ink">
      <HeaderBar />

      {errorBanner ? (
        <div className="flex items-center justify-between border-b border-red-200 bg-red-50 px-6 py-2.5 text-xs font-medium text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>{errorBanner}</span>
          </div>
          <div className="flex items-center gap-2">
            {!initialized ? (
              <button
                type="button"
                onClick={() => void initialize()}
                className="rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-800 hover:bg-red-100"
              >
                Retry
              </button>
            ) : null}
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss error"
              className="rounded p-1 hover:bg-red-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {renderMainContent()}

      <ApiKeyModal />
      <CompareModal />
      <DeleteStepModal />
      <ImageLightboxModal />
    </div>
  );
}
