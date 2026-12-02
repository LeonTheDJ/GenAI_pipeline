import { useState } from 'react';
import { Check, Loader2, Star, Trash2, Upload } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { formatDefaultStepDescription, type GenerationNode } from '../../types/studio';

function renderHistoryThumbnail(node: GenerationNode) {
  if (node.image_url) {
    return (
      <img
        key={node.image_url}
        src={node.image_url}
        alt={node.label}
        className="h-full w-full object-cover"
      />
    );
  }
  if (node.status === 'running') {
    return <Loader2 className="h-4 w-4 animate-spin text-brand-petrol" />;
  }
  return <span className="text-[10px] font-bold uppercase text-brand-subtle">{node.status}</span>;
}

export interface SessionHistorySidebarProps {
  nodes: GenerationNode[];
  selectedNodeId: string | null;
  onSelectHistoryNode: (nodeId: string) => void;
  onTriggerUpload: () => void;
}

export function SessionHistorySidebar({
  nodes,
  selectedNodeId,
  onSelectHistoryNode,
  onTriggerUpload,
}: SessionHistorySidebarProps) {
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);
  const toggleCompareNode = useStudioStore((s) => s.toggleCompareNode);
  const setPendingDeleteNodeId = useStudioStore((s) => s.setPendingDeleteNodeId);
  const [filterTab, setFilterTab] = useState<'all' | 'favorites'>('all');

  const studioNodes = [...nodes]
    .filter((n) => n.operation !== 'text')
    .sort(
      (a, b) =>
        a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' }) ||
        a.step_index - b.step_index,
    );
  const favoriteCount = studioNodes.filter((n) => Boolean(n.is_favorite)).length;
  const visibleNodes =
    filterTab === 'favorites'
      ? studioNodes.filter((n) => Boolean(n.is_favorite))
      : studioNodes;

  function handleToggleFavorite(node: GenerationNode): void {
    updateLocalNodeData(node.id, { is_favorite: !node.is_favorite });
    void persistNodePatch(node.id);
  }

  return (
    <aside className="flex w-[320px] shrink-0 flex-col border-l border-brand-border bg-brand-violet">
      <div className="border-b border-brand-border px-4 py-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-brand-ink">Session History ({studioNodes.length})</h2>
          <button
            type="button"
            onClick={onTriggerUpload}
            title="Upload a local reference image"
            className="inline-flex items-center gap-1 rounded-btn border border-brand-border px-2 py-1 text-[11px] font-bold text-brand-ink hover:bg-brand-canvas"
          >
            <Upload className="h-3 w-3 text-brand-petrol" />
            <span>Upload</span>
          </button>
        </div>

        <div className="mt-2.5 inline-flex w-full rounded-btn border border-brand-border bg-brand-canvas p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`flex-1 rounded-[6px] px-2 py-1 transition ${filterTab === 'all'
              ? 'bg-white font-bold text-brand-petrol shadow-sm'
              : 'text-brand-muted hover:text-brand-ink'
              }`}
          >
            All ({studioNodes.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('favorites')}
            className={`flex-1 rounded-[6px] px-2 py-1 transition ${filterTab === 'favorites'
              ? 'bg-white font-bold text-brand-petrol shadow-sm'
              : 'text-brand-muted hover:text-brand-ink'
              }`}
          >
            Favorites ({favoriteCount})
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {visibleNodes.length === 0 ? (
          <p className="py-10 text-center text-xs text-brand-subtle">
            {filterTab === 'favorites'
              ? 'No favorite steps yet. Click the star on any step to mark it.'
              : 'Generated images, prompts, and models will be tracked here automatically.'}
          </p>
        ) : (
          visibleNodes.map((node) => {
            const isCurrent = selectedNodeId === node.id;
            const isFavorite = Boolean(node.is_favorite);
            const isCompared = compareNodeIds.includes(node.id);
            const parent = node.parent_node_id
              ? nodes.find((p) => p.id === node.parent_node_id)
              : null;

            return (
              <div
                key={node.id}
                onClick={() => onSelectHistoryNode(node.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectHistoryNode(node.id);
                  }
                }}
                className={`cursor-pointer rounded-card border p-2.5 transition ${isCurrent
                  ? 'border-brand-petrol bg-brand-mintSoft ring-1 ring-brand-petrol'
                  : 'border-brand-border bg-white hover:border-brand-petrol/50'
                  }`}
              >
                <div className="flex gap-2.5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-brand-border bg-brand-canvas">
                    {renderHistoryThumbnail(node)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-brand-ink">
                          {node.label}
                        </span>
                        <div className="text-[10px] font-semibold text-brand-petrol/80">
                          {formatDefaultStepDescription(node)}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(node);
                          }}
                          aria-label={isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                          title={isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded transition ${isFavorite
                            ? 'text-amber-500 hover:bg-amber-50'
                            : 'text-brand-subtle hover:bg-brand-canvas hover:text-amber-500'
                            }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
                        </button>
                        {node.image_url ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCompareNode(node.id);
                            }}
                            aria-label={
                              isCompared
                                ? 'Remove from side-by-side comparison'
                                : 'Select for side-by-side comparison'
                            }
                            title={
                              isCompared
                                ? 'Remove from side-by-side comparison'
                                : 'Select for side-by-side comparison'
                            }
                            aria-pressed={isCompared}
                            className={`inline-flex h-5 w-5 items-center justify-center rounded border text-xs transition ${isCompared
                              ? 'border-brand-petrol bg-brand-petrol text-white'
                              : 'border-brand-border bg-white text-transparent hover:border-brand-petrol/60'
                              }`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteNodeId(node.id);
                          }}
                          aria-label="Delete step"
                          title="Delete step"
                          className="inline-flex h-5 w-5 items-center justify-center rounded text-brand-subtle transition hover:bg-brand-canvas hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-0.5 line-clamp-2 text-[11px] text-brand-muted">
                      {node.prompt || 'Draft node (no prompt yet)'}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      <span className="rounded bg-brand-mint px-1.5 py-0.5 text-[10px] font-bold text-brand-petrol">
                        {node.model_name}
                      </span>
                      {parent ? (
                        <span className="text-[10px] font-medium text-brand-subtle">
                          ↳ #{parent.step_index}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
