import { memo, useEffect, useState } from 'react';
import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  GitBranchPlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import {
  formatDefaultStepDescription,
  REFINE_QUALITY_MODELS,
  resolveQualitySelection,
  type AspectRatio,
  type GenerationNode,
  type RefineQuality,
} from '../../types/studio';

export type GenerationCardFlowData = {
  record: GenerationNode;
  isSelected: boolean;
};

export type GenerationCardFlowNode = Node<GenerationCardFlowData, 'generationCard'>;

const RATIOS: AspectRatio[] = ['1:1', '4:5', '16:9', '9:16', '4:3', '3:4'];

function GenerationCardNodeComponent({ data }: NodeProps<GenerationCardFlowNode>) {
  const { record, isSelected } = data;
  const activeSession = useStudioStore((s) => s.activeSession);
  const models = useStudioStore((s) => s.models);
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);
  const toggleCompareNode = useStudioStore((s) => s.toggleCompareNode);
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const runCanvasNode = useStudioStore((s) => s.runCanvasNode);
  const addCanvasDraftNode = useStudioStore((s) => s.addCanvasDraftNode);
  const deleteCanvasNode = useStudioStore((s) => s.deleteCanvasNode);
  const updateNodeInternals = useUpdateNodeInternals();

  const [expandedParams, setExpandedParams] = useState(
    record.status === 'draft' || Boolean(record.parameters?.strength),
  );

  const modelDesc = models.find((m) => m.id === record.model_id);
  const budgetModels = models.filter((m) => m.cost_tier === 'budget');
  const studioModels = models.filter((m) => m.cost_tier === 'studio');
  const img2imgModels = models.filter((m) => m.requires_source_image);
  const isEditOrVariation = record.operation === 'edit' || record.operation === 'variation';
  const qualitySelection = resolveQualitySelection(record.model_id);
  const isCompared = compareNodeIds.includes(record.id);
  const isUpload = record.operation === 'upload';

  const incomingEdges = (activeSession?.edges ?? []).filter((e) => e.target === record.id);
  const wiredTextEdge = [...incomingEdges].reverse().find((e) => {
    const src = activeSession?.nodes.find((n) => n.id === e.source);
    return src?.operation === 'text' || e.target_handle === 'text';
  });
  const wiredTextNode = wiredTextEdge
    ? activeSession?.nodes.find((n) => n.id === wiredTextEdge.source) ?? null
    : null;

  useEffect(() => {
    updateNodeInternals(record.id);
  }, [
    record.id,
    record.operation,
    record.status,
    Boolean(record.image_url),
    Boolean(record.source_image_url),
    updateNodeInternals,
  ]);

  return (
    <div
      className={`w-[355px] rounded-card border bg-white shadow-md transition ${
        isSelected
          ? 'border-2 border-brand-petrol ring-2 ring-brand-mint'
          : 'border-brand-border hover:border-brand-petrol/60'
      }`}
    >
      {/* Card Header */}
      <div
        className={`flex items-center justify-between rounded-t-[10px] border-b border-brand-border px-3.5 py-2.5 ${
          isSelected ? 'bg-brand-mint' : 'bg-brand-mintSoft/60'
        }`}
      >
        <div className="min-w-0 flex-1 pr-2">
          <input
            type="text"
            value={record.label}
            aria-label="Node name"
            onChange={(e) => updateLocalNodeData(record.id, { label: e.target.value })}
            onBlur={() => void persistNodePatch(record.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            className="nodrag w-full truncate rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-bold text-brand-ink hover:border-brand-border focus:border-brand-petrol focus:bg-white focus:outline-none"
          />
          <div className="flex items-center gap-1.5 px-1 text-[10px] font-semibold text-brand-petrol">
            <span>{record.model_name}</span>
            {modelDesc ? <span>• {modelDesc.cost_label}</span> : null}
          </div>
        </div>

        <div className="nodrag flex items-center gap-1">
          {record.image_url ? (
            <button
              type="button"
              onClick={() => toggleCompareNode(record.id)}
              title="Toggle Side-by-Side Compare"
              className={`nodrag inline-flex h-6 w-6 items-center justify-center rounded border text-xs ${
                isCompared
                  ? 'border-brand-petrol bg-brand-petrol text-white'
                  : 'border-brand-border bg-white text-brand-muted hover:text-brand-ink'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void deleteCanvasNode(record.id)}
            aria-label="Delete node"
            title="Remove node from canvas"
            className="nodrag rounded p-1 text-brand-muted hover:bg-white hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="space-y-3 p-3.5 text-xs">
        {/* Visual Output / Status Preview */}
        {record.status === 'running' ? (
          <div className="flex h-40 flex-col items-center justify-center rounded-btn border border-brand-border bg-brand-canvas text-brand-petrol">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="mt-2 font-bold">Running on fal.ai...</span>
          </div>
        ) : record.image_url ? (
          <div className="relative overflow-hidden rounded-btn border border-brand-border bg-brand-canvas">
            <img
              src={record.image_url}
              alt={record.prompt}
              className="h-44 w-full object-contain"
            />
            <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {record.effective_aspect_ratio}
            </span>
          </div>
        ) : record.source_image_url ? (
          <div className="flex items-center gap-2.5 rounded-btn border border-dashed border-brand-petrol/40 bg-brand-mintSoft/50 p-2">
            <img
              src={record.source_image_url}
              alt="Parent input"
              className="h-12 w-12 rounded object-cover"
            />
            <div className="text-[11px] text-brand-muted">
              <div className="font-bold text-brand-petrol">Ready to Transform Parent Image</div>
              <div>Enter prompt/edit below and click Run Node.</div>
            </div>
          </div>
        ) : null}

        {/* Default Step & Kind Subtitle underneath the image */}
        <div className="flex items-center justify-between px-0.5 text-[10px] font-semibold text-brand-muted">
          <span>{formatDefaultStepDescription(record)}</span>
        </div>

        {/* Named Input (Left) & Output (Right) Ports Container between description and settings */}
        <div className="-mx-3.5 flex items-start justify-between border-y border-brand-border/60 bg-brand-canvas/40 py-1.5">
          <div className="flex flex-col gap-1.5">
            {!isUpload && (
              <>
                <div className="relative flex h-5 items-center pl-4 pr-2">
                  <Handle
                    type="target"
                    position={Position.Left}
                    id="image"
                    style={{ top: '50%', left: 0 }}
                    title="Image Input (1 wire)"
                    className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-white"
                  />
                  <span className="text-[11px] font-semibold text-brand-ink">image</span>
                </div>
                <div className="relative flex h-5 items-center pl-4 pr-2">
                  <Handle
                    type="target"
                    position={Position.Left}
                    id="text"
                    style={{ top: '50%', left: 0 }}
                    title="Text Prompt Input (1 wire)"
                    className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-brand-mint"
                  />
                  <span className="text-[11px] font-semibold text-brand-ink">text</span>
                </div>
              </>
            )}
          </div>

          <div className="ml-auto flex flex-col items-end gap-1.5">
            <div className="relative flex h-5 items-center pl-2 pr-4">
              <span className="text-[11px] font-semibold text-brand-ink">image</span>
              <Handle
                type="source"
                position={Position.Right}
                style={{ top: '50%', right: 0 }}
                title="Generated Image Output"
                className="!h-3.5 !w-3.5 !border-2 !border-brand-petrol !bg-brand-mint"
              />
            </div>
          </div>
        </div>

        {record.status === 'error' && record.error_message ? (
          <div className="rounded-btn border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] text-red-700">
            {record.error_message}
          </div>
        ) : null}

        {!isUpload ? (
          <>
            {/* Model / Quality & Aspect Ratio Selectors */}
            <div className="nodrag grid grid-cols-3 gap-2">
              <div className="col-span-2">
                {isEditOrVariation ? (
                  <>
                    <label className="block text-[10px] font-bold uppercase text-brand-muted">
                      Quality
                    </label>
                    <select
                      value={qualitySelection}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val !== 'medium' && val !== 'high') return;
                        const q = val as RefineQuality;
                        updateLocalNodeData(record.id, {
                          model_id: REFINE_QUALITY_MODELS[q],
                          operation: 'edit',
                          parameters: q === 'medium' ? { strength: 0.75 } : {},
                        });
                        void persistNodePatch(record.id);
                      }}
                      className="nodrag mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
                    >
                      <option value="medium">Medium (SDXL Lightning)</option>
                      <option value="high">High (Kontext Pro)</option>
                      {qualitySelection === 'custom' && modelDesc ? (
                        <option value="custom" disabled>
                          Custom ({modelDesc.name})
                        </option>
                      ) : null}
                    </select>
                  </>
                ) : (
                  <>
                    <label className="block text-[10px] font-bold uppercase text-brand-muted">
                      Model
                    </label>
                    <select
                      value={record.model_id}
                      onChange={(e) => {
                        updateLocalNodeData(record.id, { model_id: e.target.value });
                        void persistNodePatch(record.id);
                      }}
                      className="nodrag mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
                    >
                      <optgroup label="Budget Test Tier (~0.001–0.003 EUR)">
                        {budgetModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.cost_label})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Studio Pro Tier (~0.03–0.04 EUR)">
                        {studioModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.cost_label})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-brand-muted">
                  Format
                </label>
                <select
                  value={record.aspect_ratio}
                  onChange={(e) => {
                    updateLocalNodeData(record.id, {
                      aspect_ratio: e.target.value as AspectRatio,
                    });
                    void persistNodePatch(record.id);
                  }}
                  className="nodrag mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
                >
                  {RATIOS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Prompt / Edit Instruction Input */}
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-[10px] font-bold uppercase text-brand-muted">
                  {isEditOrVariation ? 'Edit Instruction' : 'Prompt'}
                </label>
                {wiredTextNode ? (
                  <span className="text-[10px] font-semibold text-brand-petrol">
                    Wired from #{wiredTextNode.step_index}
                  </span>
                ) : null}
              </div>
              <textarea
                rows={2}
                value={wiredTextNode ? wiredTextNode.prompt : record.prompt}
                disabled={Boolean(wiredTextNode)}
                onChange={(e) => updateLocalNodeData(record.id, { prompt: e.target.value })}
                onBlur={() => void persistNodePatch(record.id)}
                placeholder="Describe visual output or scene edit..."
                className="nodrag nowheel mt-0.5 w-full resize-none rounded-btn border border-brand-border bg-brand-canvas/40 p-2 text-xs text-brand-ink focus:border-brand-petrol focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-75"
              />
            </div>

            {/* Collapsible Power-User Advanced Parameters Drawer */}
            {isEditOrVariation || (modelDesc && modelDesc.advanced_parameters.length > 0) ? (
              <div className="nodrag nowheel rounded-btn border border-brand-border bg-brand-canvas/50 p-2.5">
                <button
                  type="button"
                  onClick={() => setExpandedParams((v) => !v)}
                  className="nodrag flex w-full items-center justify-between text-[11px] font-bold text-brand-ink"
                >
                  <span>Advanced Parameters</span>
                  {expandedParams ? (
                    <ChevronUp className="h-3.5 w-3.5 text-brand-petrol" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-brand-muted" />
                  )}
                </button>

                {expandedParams ? (
                  <div className="mt-2.5 space-y-2.5 border-t border-brand-border pt-2.5">
                    {isEditOrVariation ? (
                      <div>
                        <label className="block text-[11px] font-medium text-brand-muted">
                          Img2Img Model
                        </label>
                        <select
                          value={record.model_id}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            updateLocalNodeData(record.id, {
                              model_id: nextId,
                              operation: 'edit',
                              parameters: nextId === 'flux-kontext' ? {} : { strength: 0.75 },
                            });
                            void persistNodePatch(record.id);
                          }}
                          className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs font-semibold"
                        >
                          {img2imgModels.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.cost_label})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                    {modelDesc?.advanced_parameters.map((spec) => {
                      const currentVal = record.parameters?.[spec.key];

                      if (spec.param_type === 'slider') {
                        const numVal =
                          typeof currentVal === 'number'
                            ? currentVal
                            : Number(spec.default ?? spec.min_val ?? 1);
                        return (
                          <div key={spec.key}>
                            <div className="flex justify-between text-[11px]">
                              <span className="font-medium text-brand-muted">{spec.label}</span>
                              <span className="font-bold text-brand-petrol">{numVal}</span>
                            </div>
                            <input
                              type="range"
                              min={spec.min_val ?? 0}
                              max={spec.max_val ?? 10}
                              step={spec.step ?? 0.1}
                              value={numVal}
                              onChange={(e) =>
                                updateLocalNodeData(record.id, {
                                  parameters: {
                                    ...record.parameters,
                                    [spec.key]: parseFloat(e.target.value),
                                  },
                                })
                              }
                              onMouseUp={() => void persistNodePatch(record.id)}
                              className="nodrag mt-1 w-full"
                            />
                          </div>
                        );
                      }

                      if (spec.param_type === 'select') {
                        return (
                          <div key={spec.key}>
                            <label className="block text-[11px] font-medium text-brand-muted">
                              {spec.label}
                            </label>
                            <select
                              value={String(currentVal ?? spec.default ?? '')}
                              onChange={(e) => {
                                updateLocalNodeData(record.id, {
                                  parameters: {
                                    ...record.parameters,
                                    [spec.key]: e.target.value,
                                  },
                                });
                                void persistNodePatch(record.id);
                              }}
                              className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs"
                            >
                              {spec.options.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      }

                      if (spec.param_type === 'number') {
                        return (
                          <div key={spec.key} className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-brand-muted">
                              {spec.label}
                            </span>
                            <input
                              type="number"
                              value={currentVal ?? record.seed ?? ''}
                              placeholder="Random"
                              onChange={(e) => {
                                const raw = e.target.value.trim();
                                updateLocalNodeData(record.id, {
                                  parameters: {
                                    ...record.parameters,
                                    [spec.key]: raw ? parseInt(raw, 10) : null,
                                  },
                                });
                              }}
                              onBlur={() => void persistNodePatch(record.id)}
                              className="nodrag w-28 rounded border border-brand-border bg-white px-2 py-1 text-right text-xs"
                            />
                          </div>
                        );
                      }

                      return (
                        <div key={spec.key}>
                          <label className="block text-[11px] font-medium text-brand-muted">
                            {spec.label}
                          </label>
                          <input
                            type="text"
                            value={String(currentVal ?? '')}
                            placeholder="Optional..."
                            onChange={(e) =>
                              updateLocalNodeData(record.id, {
                                parameters: {
                                  ...record.parameters,
                                  [spec.key]: e.target.value,
                                },
                              })
                            }
                            onBlur={() => void persistNodePatch(record.id)}
                            className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs"
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-[11px] text-brand-muted">{record.prompt}</p>
        )}

        {/* Card Action Footer */}
        <div className="nodrag flex items-center gap-2 pt-1">
          {!isUpload ? (
            <button
              type="button"
              disabled={record.status === 'running'}
              onClick={() => void runCanvasNode(record.id)}
              className="nodrag flex flex-1 items-center justify-center gap-1.5 rounded-btn bg-brand-cta px-3 py-2 text-xs font-bold text-white transition hover:bg-brand-ctaHover disabled:opacity-50"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>{record.status === 'completed' ? 'Re-Run Node' : 'Run Node'}</span>
            </button>
          ) : null}

          {record.image_url ? (
            <>
              <button
                type="button"
                onClick={() => void addCanvasDraftNode(record.id, 'edit')}
                title="Branch a child Refine/Restyle node from this output"
                className="nodrag inline-flex items-center gap-1 rounded-btn border border-brand-petrol bg-brand-mintSoft px-2.5 py-2 text-xs font-bold text-brand-petrol hover:bg-brand-mint"
              >
                <GitBranchPlus className="h-3.5 w-3.5" />
                <span>Branch</span>
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export const GenerationCardNode = memo(GenerationCardNodeComponent);
