import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Columns2,
  Download,
  GitBranch,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import {
  formatDefaultStepDescription,
  REFINE_QUALITY_MODELS,
  resolveQualitySelection,
  type AspectRatio,
  type CostTier,
  type RefineQuality,
} from '../../types/studio';
import { CopilotSlot } from '../copilot/CopilotSlot';
import {
  AddTextStyledIcon,
  BlendImagesIcon,
  BlurIcon,
  ColorCorrectIcon,
  LoadImageIcon,
  RemoveBgIcon,
  TextPromptIcon,
  TransformIcon,
} from '../icons/StudioIcons';
import { StudioToolDrawer } from './StudioToolDrawer';

const FORMAT_OPTIONS: { value: AspectRatio; title: string; subtitle: string }[] = [
  { value: '1:1', title: '1:1', subtitle: 'Post' },
  { value: '4:5', title: '4:5', subtitle: 'Feed' },
  { value: '3:4', title: '3:4', subtitle: 'Portrait' },
  { value: '9:16', title: '9:16', subtitle: 'Story' },
  { value: '16:9', title: '16:9', subtitle: 'Banner' },
];

const KONTEXT_STYLE_CHIPS = [
  'Transform into a comic book illustration',
  'Restyle as an oil painting',
  'Restyle as a watercolor illustration',
  'Make it photorealistic studio photography',
  'Restyle as a clean 3D product render',
];

const STARTER_BRIEFS = [
  'Fresh organic strawberries splashing into creamy yogurt, bright morning kitchen light, commercial food photography',
  'Minimalist glass sparkling water bottle on wet slate stone with fresh mint leaves and crisp sunlight shadows',
  'Bold modern seasonal harvest poster with clean headline "FRESH HARVEST", editorial flat illustration style',
];

export function StudioView() {
  const models = useStudioStore((s) => s.models);
  const activeSession = useStudioStore((s) => s.activeSession);
  const composer = useStudioStore((s) => s.composer);
  const isGenerating = useStudioStore((s) => s.isGenerating);
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);

  const updateComposer = useStudioStore((s) => s.updateComposer);
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const submitStudioGeneration = useStudioStore((s) => s.submitStudioGeneration);
  const selectNode = useStudioStore((s) => s.selectNode);
  const setViewMode = useStudioStore((s) => s.setViewMode);
  const prepareIterationFromNode = useStudioStore((s) => s.prepareIterationFromNode);
  const clearParentIteration = useStudioStore((s) => s.clearParentIteration);
  const uploadReferenceFile = useStudioStore((s) => s.uploadReferenceFile);
  const toggleCompareNode = useStudioStore((s) => s.toggleCompareNode);
  const setCompareModalOpen = useStudioStore((s) => s.setCompareModalOpen);
  const activeStudioTool = useStudioStore((s) => s.activeStudioTool);
  const setActiveStudioTool = useStudioStore((s) => s.setActiveStudioTool);
  const uiRefreshNonce = useStudioStore((s) => s.uiRefreshNonce);
  const deleteCanvasNode = useStudioStore((s) => s.deleteCanvasNode);

  const [tierFilter, setTierFilter] = useState<'all' | CostTier>('all');
  const [showRefineAdvanced, setShowRefineAdvanced] = useState(false);
  const [showNormalizedPayload, setShowNormalizedPayload] = useState(false);
  const [toolPreviewUrl, setToolPreviewUrl] = useState<string | null>(null);
  const [showMaskOnStage, setShowMaskOnStage] = useState(false);
  const [isPromptNewMode, setIsPromptNewMode] = useState(false);
  const [stageZoom, setStageZoom] = useState(1);
  const [stagePanX, setStagePanX] = useState(0);
  const [stagePanY, setStagePanY] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const nodes = activeSession?.nodes ?? [];
  const uploadedAssets = nodes.filter((n) => n.operation === 'upload' && n.image_url);
  const latestPrompts = Array.from(
    new Set(
      nodes
        .filter((n) => (n.operation === 'text' || n.operation === 'generate' || n.operation === 'edit' || n.operation === 'variation') && n.prompt.trim().length > 0)
        .map((n) => n.prompt.trim())
        .reverse(),
    ),
  ).slice(0, 10);
  const selectedNode =
    nodes.find((n) => n.id === activeSession?.selected_node_id) ??
    [...nodes].reverse().find((n) => n.status === 'completed') ??
    nodes[nodes.length - 1] ??
    null;

  // Clear stale live tool preview whenever selected step, tool mode, or UI refresh changes
  useEffect(() => {
    setToolPreviewUrl(null);
  }, [selectedNode?.id, activeStudioTool, uiRefreshNonce]);

  const parentNode = composer.parentNodeId
    ? nodes.find((n) => n.id === composer.parentNodeId) ?? null
    : null;

  const activeModel = models.find((m) => m.id === composer.modelId) ?? models[0];
  const stageParentNode = selectedNode?.parent_node_id
    ? nodes.find((n) => n.id === selectedNode.parent_node_id) ?? null
    : null;

  const visibleModels = models.filter((m) =>
    tierFilter === 'all' ? true : m.cost_tier === tierFilter,
  );
  const img2imgModels = models.filter((m) => m.requires_source_image);
  const isRefineMode = Boolean(
    composer.parentNodeId && (composer.operation === 'edit' || composer.operation === 'variation'),
  );
  const qualitySelection = resolveQualitySelection(composer.modelId);

  const mappedFallbackRatio = activeModel?.aspect_ratio_fallbacks?.[composer.aspectRatio];

  const styleParamSpec = activeModel?.advanced_parameters.find((p) => p.key === 'style_preset');
  const strengthParamSpec = activeModel?.advanced_parameters.find((p) => p.key === 'strength');

  const promptLabel = isRefineMode ? 'Refine / Restyle Prompt' : 'Prompt';

  const ctaLabel = isRefineMode ? 'Apply Refine / Restyle' : 'Generate Image';

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void uploadReferenceFile(file);
          e.target.value = '';
        }}
      />

      {/* LEFT SIDEBAR: Guided Prompt, Model & Format Composer OR Active Tool Settings */}
      <aside className="flex w-[350px] shrink-0 flex-col border-r border-brand-border bg-white">
        {/* Compact Top Bar with "Prompt New Image" action */}
        <div className="flex items-center justify-between border-b border-brand-border px-4 py-2.5">
          <span className="text-xs font-bold uppercase tracking-wide text-brand-muted">
            {activeStudioTool !== 'none' &&
            (selectedNode?.image_url || selectedNode?.source_image_url || selectedNode?.parent_node_id)
              ? selectedNode?.operation === activeStudioTool
                ? `Edit Step #${selectedNode.step_index}`
                : 'Tool Settings'
              : isRefineMode
                ? 'Refine/Restyle (Prompt)'
                : 'Image Generator'}
          </span>
          <button
            type="button"
            onClick={() => {
              setIsPromptNewMode(true);
              setActiveStudioTool('none');
              setToolPreviewUrl(null);
              clearParentIteration();
            }}
            className="inline-flex items-center gap-1 rounded-btn border border-brand-petrol/40 bg-brand-mintSoft px-2.5 py-1 text-[11px] font-bold text-brand-petrol transition hover:bg-brand-mint"
          >
            <Plus className="h-3 w-3" />
            <span>Prompt New Image</span>
          </button>
        </div>

        {activeStudioTool !== 'none' &&
        selectedNode &&
        (selectedNode.image_url || selectedNode.source_image_url || selectedNode.parent_node_id) ? (
          <StudioToolDrawer
            key={`${selectedNode.id}_${uiRefreshNonce}`}
            selectedNode={selectedNode}
            onPreviewChange={setToolPreviewUrl}
            onTriggerUpload={() => fileInputRef.current?.click()}
          />
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Editable Step Name & Default Type Subtitle when inspecting a selected step */}
              {selectedNode && !isPromptNewMode ? (
                <div className="rounded-btn border border-brand-border bg-brand-canvas/60 p-3">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-brand-muted">
                    Step Name
                  </label>
                  <input
                    type="text"
                    value={selectedNode.label}
                    onChange={(e) => updateLocalNodeData(selectedNode.id, { label: e.target.value })}
                    onBlur={() => void persistNodePatch(selectedNode.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    className="mt-1 w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-bold text-brand-ink focus:border-brand-petrol focus:outline-none"
                  />
                  <div className="mt-1 text-[11px] font-semibold text-brand-muted">
                    {formatDefaultStepDescription(selectedNode)}
                  </div>
                </div>
              ) : null}

              {/* Parent Iteration Context Banner (#CBFCE9 mint) */}
              {parentNode ? (
                <div className="rounded-btn border border-brand-petrol bg-brand-mint px-3.5 py-2.5 text-xs text-brand-ink">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-brand-petrol">
                      Iterating on Step #{parentNode.step_index} ({composer.operation.toUpperCase()})
                    </span>
                    <button
                      type="button"
                      onClick={clearParentIteration}
                      aria-label="Detach parent image"
                      className="rounded p-0.5 text-brand-ink/70 hover:bg-black/10 hover:text-brand-ink"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2.5">
                    {parentNode.image_url ? (
                      <img
                        src={parentNode.image_url}
                        alt={parentNode.label}
                        className="h-10 w-10 rounded object-cover border border-brand-petrol/30 bg-white"
                      />
                    ) : null}
                    <p className="line-clamp-2 text-[11px] text-brand-ink/85">
                      {parentNode.prompt || parentNode.label}
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Prompt Composer */}
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="studio-prompt-input" className="text-sm font-bold text-brand-ink">
                    {promptLabel}
                  </label>
                  <span className="text-[11px] text-brand-subtle">Ctrl + Enter</span>
                </div>
                <textarea
                  id="studio-prompt-input"
                  rows={4}
                  value={composer.prompt}
                  onChange={(e) => updateComposer({ prompt: e.target.value })}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void submitStudioGeneration();
                    }
                  }}
                  placeholder={
                    composer.operation === 'edit'
                      ? 'e.g., Change the background to dark slate marble, or restyle as an oil painting...'
                      : 'Describe your campaign scene, subject, lighting, and mood...'
                  }
                  className="mt-1.5 w-full resize-none rounded-btn border border-brand-border bg-white p-3 text-sm leading-relaxed text-brand-ink placeholder:text-brand-subtle focus:border-brand-petrol focus:outline-none focus:ring-1 focus:ring-brand-petrol"
                />
                {isRefineMode ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {KONTEXT_STYLE_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => updateComposer({ prompt: chip })}
                        className="rounded-full border border-brand-border bg-brand-canvas px-2.5 py-1 text-[10px] font-semibold text-brand-ink transition hover:border-brand-petrol hover:bg-brand-mintSoft"
                      >
                        {chip.replace('Transform into a ', '').replace('Restyle as an ', '').replace('Restyle as a ', '').replace('Make it ', '')}
                      </button>
                    ))}
                  </div>
                ) : null}
            {latestPrompts.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1.5">
                <TextPromptIcon size={14} className="shrink-0 text-brand-petrol" />
                <select
                  aria-label="Latest Prompts"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) updateComposer({ prompt: e.target.value });
                  }}
                  className="w-full truncate rounded-btn border border-brand-border bg-brand-canvas/70 px-2.5 py-1.5 text-xs font-medium text-brand-ink focus:border-brand-petrol focus:outline-none"
                >
                  <option value="">Latest Prompts ({latestPrompts.length})...</option>
                  {latestPrompts.map((p, idx) => (
                    <option key={idx} value={p}>
                      {p.length > 65 ? `${p.slice(0, 65)}...` : p}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="mt-2">
              <CopilotSlot />
            </div>
          </div>

          {/* Reference Image Loader (Load Image Node Sync) */}
          <div className="rounded-btn border border-brand-border bg-brand-canvas/40 p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-brand-ink">
                <LoadImageIcon size={14} className="text-brand-petrol" />
                <span>Reference Asset</span>
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded border border-brand-border bg-white px-2 py-1 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft"
              >
                <LoadImageIcon size={12} className="text-brand-petrol" />
                <span>Load Image</span>
              </button>
            </div>
            {uploadedAssets.length > 0 && (
              <div className="mt-2 flex items-center gap-1.5">
                <select
                  aria-label="Uploaded Reference Images"
                  value={
                    uploadedAssets.some((a) => a.id === composer.parentNodeId)
                      ? composer.parentNodeId ?? ''
                      : ''
                  }
                  onChange={(e) => {
                    const asset = uploadedAssets.find((a) => a.id === e.target.value);
                    if (asset) prepareIterationFromNode(asset, 'variation');
                  }}
                  className="w-full truncate rounded border border-brand-border bg-white px-2 py-1 text-[11px] font-medium"
                >
                  <option value="">Select uploaded image ({uploadedAssets.length})...</option>
                  {uploadedAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      #{a.step_index} {a.prompt.replace('Uploaded reference image: ', '')}
                    </option>
                  ))}
                </select>
                {composer.parentNodeId &&
                  uploadedAssets.some((a) => a.id === composer.parentNodeId) && (
                    <button
                      type="button"
                      title="Remove uploaded image"
                      onClick={() => {
                        const targetId = composer.parentNodeId!;
                        clearParentIteration();
                        void deleteCanvasNode(targetId);
                      }}
                      className="rounded border border-brand-border bg-white p-1 text-brand-muted hover:text-red-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
              </div>
            )}
          </div>

          {/* Model / Quality Selector */}
          {isRefineMode ? (
            <div className="space-y-3">
              <div>
                <label htmlFor="studio-quality-select" className="block text-sm font-bold text-brand-ink">
                  Quality
                </label>
                <select
                  id="studio-quality-select"
                  value={qualitySelection}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val !== 'medium' && val !== 'high') return;
                    const q = val as RefineQuality;
                    updateComposer({
                      modelId: REFINE_QUALITY_MODELS[q],
                      operation: 'edit',
                      parameters: q === 'medium' ? { strength: 0.75 } : {},
                    });
                  }}
                  className="mt-1.5 w-full rounded-btn border border-brand-border bg-white px-3 py-2 text-sm font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
                >
                  <option value="medium">Medium — SDXL Lightning Img2Img (~0.0015€)</option>
                  <option value="high">High — FLUX.1 Kontext [Pro] (~0.04€)</option>
                  {qualitySelection === 'custom' && activeModel ? (
                    <option value="custom" disabled>
                      Custom — {activeModel.name} ({activeModel.cost_label})
                    </option>
                  ) : null}
                </select>
                {activeModel ? (
                  <div className="mt-1.5 flex items-center justify-between rounded bg-brand-mintSoft/70 px-2.5 py-1.5 text-[11px] font-semibold text-brand-petrol">
                    <span>{activeModel.name}</span>
                    <span>{activeModel.cost_label}</span>
                  </div>
                ) : null}
              </div>

              {/* Expandable Advanced Parameters (Img2Img Model Override + Model Params) */}
              <div className="rounded-btn border border-brand-border bg-brand-canvas/50 p-3">
                <button
                  type="button"
                  onClick={() => setShowRefineAdvanced((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-bold text-brand-ink"
                >
                  <span>Advanced Parameters</span>
                  {showRefineAdvanced ? (
                    <ChevronUp className="h-4 w-4 text-brand-petrol" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-brand-muted" />
                  )}
                </button>

                {showRefineAdvanced ? (
                  <div className="mt-3 space-y-3 border-t border-brand-border pt-3">
                    <div>
                      <label
                        htmlFor="studio-img2img-model"
                        className="block text-[11px] font-bold uppercase tracking-wide text-brand-muted"
                      >
                        Img2Img Model
                      </label>
                      <select
                        id="studio-img2img-model"
                        value={composer.modelId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          updateComposer({
                            modelId: nextId,
                            operation: 'edit',
                            parameters: nextId === 'flux-kontext' ? {} : { strength: 0.75 },
                          });
                        }}
                        className="mt-1 w-full rounded-btn border border-brand-border bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
                      >
                        {img2imgModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.cost_label})
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[10px] text-brand-subtle">
                        Only models that support image-to-image modification are listed.
                      </p>
                    </div>

                    {activeModel?.advanced_parameters.map((spec) => {
                      const currentVal = composer.parameters?.[spec.key];
                      if (spec.param_type === 'slider') {
                        const numVal =
                          typeof currentVal === 'number'
                            ? currentVal
                            : Number(spec.default ?? spec.min_val ?? 1);
                        return (
                          <div key={spec.key}>
                            <div className="flex justify-between text-xs">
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
                                updateComposer({
                                  parameters: {
                                    ...composer.parameters,
                                    [spec.key]: parseFloat(e.target.value),
                                  },
                                })
                              }
                              className="mt-1 w-full"
                            />
                            {spec.description ? (
                              <p className="text-[10px] text-brand-subtle">{spec.description}</p>
                            ) : null}
                          </div>
                        );
                      }
                      if (spec.param_type === 'number') {
                        return (
                          <div key={spec.key} className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-brand-muted">{spec.label}</span>
                            <input
                              type="number"
                              value={currentVal ?? ''}
                              placeholder="Random"
                              onChange={(e) => {
                                const raw = e.target.value.trim();
                                updateComposer({
                                  parameters: {
                                    ...composer.parameters,
                                    [spec.key]: raw ? parseInt(raw, 10) : null,
                                  },
                                });
                              }}
                              className="w-28 rounded border border-brand-border bg-white px-2 py-1 text-right text-xs"
                            />
                          </div>
                        );
                      }
                      return null;
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-brand-ink">Model</span>
                <div className="inline-flex rounded-btn border border-brand-border bg-brand-canvas p-0.5 text-[11px] font-semibold">
                  {(
                    [
                      { id: 'all', label: `All (${models.length})` },
                      { id: 'budget', label: 'Budget Test' },
                      { id: 'studio', label: 'Studio Pro' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTierFilter(tab.id)}
                      className={`rounded-[6px] px-2 py-0.5 transition ${
                        tierFilter === tab.id
                          ? 'bg-white text-brand-petrol shadow-sm font-bold'
                          : 'text-brand-muted hover:text-brand-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2 space-y-2">
                {visibleModels.map((model) => {
                  const isSelected = composer.modelId === model.id;
                  const needsSourceButMissing =
                    model.requires_source_image &&
                    !composer.parentNodeId &&
                    !selectedNode?.image_url;

                  return (
                    <button
                      key={model.id}
                      type="button"
                      disabled={needsSourceButMissing}
                      onClick={() => updateComposer({ modelId: model.id })}
                      className={`w-full rounded-btn border p-3 text-left transition ${
                        isSelected
                          ? 'border-brand-petrol bg-brand-mintSoft ring-1 ring-brand-petrol'
                          : 'border-brand-border bg-white hover:border-brand-petrol/50'
                      } ${needsSourceButMissing ? 'cursor-not-allowed opacity-50' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-brand-ink">{model.name}</div>
                          <div className="text-xs text-brand-muted">
                            {model.tagline} • <span className="text-brand-subtle">{model.provider}</span>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${
                            model.cost_tier === 'budget'
                              ? 'bg-brand-mint text-brand-petrol'
                              : 'bg-brand-canvas text-brand-muted'
                          }`}
                        >
                          {model.cost_label}
                        </span>
                      </div>
                      {needsSourceButMissing ? (
                        <p className="mt-1 text-[11px] text-amber-700">
                          Generate or upload a base image first to use image-to-image editing.
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Contextual Model Parameter (Style Preset or Transformation Strength) */}
          {!isRefineMode && styleParamSpec ? (
            <div>
              <label
                htmlFor="studio-style-preset"
                className="block text-xs font-bold uppercase tracking-wide text-brand-muted"
              >
                {styleParamSpec.label}
              </label>
              <select
                id="studio-style-preset"
                value={composer.parameters.style_preset ?? String(styleParamSpec.default ?? '')}
                onChange={(e) =>
                  updateComposer({
                    parameters: { ...composer.parameters, style_preset: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-btn border border-brand-border bg-white px-3 py-2 text-sm text-brand-ink focus:border-brand-petrol focus:outline-none"
              >
                {styleParamSpec.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {!isRefineMode && strengthParamSpec ? (
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="studio-strength-slider" className="font-bold text-brand-ink">
                  {strengthParamSpec.label}
                </label>
                <span className="font-bold text-brand-petrol">
                  {(composer.parameters.strength ?? Number(strengthParamSpec.default ?? 0.75)).toFixed(
                    2,
                  )}
                </span>
              </div>
              <input
                id="studio-strength-slider"
                type="range"
                min={strengthParamSpec.min_val ?? 0.1}
                max={strengthParamSpec.max_val ?? 0.95}
                step={strengthParamSpec.step ?? 0.05}
                value={composer.parameters.strength ?? Number(strengthParamSpec.default ?? 0.75)}
                onChange={(e) =>
                  updateComposer({
                    parameters: { ...composer.parameters, strength: parseFloat(e.target.value) },
                  })
                }
                className="mt-1.5 w-full"
              />
              <p className="text-[11px] text-brand-subtle">{strengthParamSpec.description}</p>
            </div>
          ) : null}

          {/* Format / Aspect Ratio Selector */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-brand-ink">Format</span>
              {mappedFallbackRatio ? (
                <span className="text-[11px] font-medium text-brand-petrol">
                  Auto-maps to {mappedFallbackRatio}
                </span>
              ) : null}
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {FORMAT_OPTIONS.map((fmt) => {
                const active = composer.aspectRatio === fmt.value;
                return (
                  <button
                    key={fmt.value}
                    type="button"
                    onClick={() => updateComposer({ aspectRatio: fmt.value })}
                    className={`flex flex-col items-center rounded-btn border py-2 text-xs transition ${
                      active
                        ? 'border-brand-petrol bg-brand-petrol font-bold text-white shadow-sm'
                        : 'border-brand-border bg-white font-semibold text-brand-ink hover:border-brand-petrol'
                    }`}
                  >
                    <span>{fmt.title}</span>
                    <span className={`text-[11px] ${active ? 'text-white/85' : 'text-brand-muted'}`}>
                      {fmt.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

            {/* Sticky Primary Action Footer */}
            <div className="border-t border-brand-border bg-white p-4">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void submitStudioGeneration()}
                className="flex w-full items-center justify-center gap-2 rounded-btn bg-brand-cta px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-ctaHover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating on fal.ai...</span>
                  </>
                ) : (
                  <>
                    <ArrowRight className="h-4 w-4" />
                    <span>{ctaLabel}</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </aside>

      {/* CENTER HERO STAGE & ITERATIVE TOOLBAR */}
      <main className="flex flex-1 min-w-0 flex-col justify-between overflow-y-auto bg-brand-canvas p-6">
        {selectedNode ? (
          <>
            {/* Top Lineage Breadcrumb */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <div className="rounded bg-white px-2.5 py-1 shadow-sm border border-brand-border">
                  <span className="font-bold text-brand-ink">{selectedNode.label}</span>
                  {selectedNode.label !== formatDefaultStepDescription(selectedNode) ? (
                    <span className="ml-2 text-[11px] font-medium text-brand-muted">
                      ({formatDefaultStepDescription(selectedNode)})
                    </span>
                  ) : null}
                </div>
                {stageParentNode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsPromptNewMode(false);
                      selectNode(stageParentNode.id);
                    }}
                    className="inline-flex items-center gap-1 rounded bg-brand-mintSoft px-2.5 py-1 font-semibold text-brand-petrol border border-brand-petrol/25 hover:bg-brand-mint"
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

            {/* Main Visual Inspection Stage */}
            <div className="my-4 flex flex-1 flex-col items-center justify-center">
              {selectedNode.status === 'running' ? (
                <div className="flex h-96 w-full max-w-lg flex-col items-center justify-center rounded-card border border-brand-border bg-white p-8 text-center shadow-sm">
                  <Loader2 className="h-9 w-9 animate-spin text-brand-petrol" />
                  <p className="mt-3 text-sm font-bold text-brand-ink">
                    Rendering with {selectedNode.model_name}...
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-brand-muted">
                    {selectedNode.prompt}
                  </p>
                </div>
              ) : selectedNode.status === 'error' ? (
                <div className="w-full max-w-lg rounded-card border border-red-200 bg-white p-6 text-center shadow-sm">
                  <p className="text-sm font-bold text-red-700">Generation Failed</p>
                  <p className="mt-1.5 text-xs text-brand-muted">
                    {selectedNode.error_message || 'Check your API key or model parameters.'}
                  </p>
                </div>
              ) : selectedNode.image_url ? (
                <div className="flex flex-col items-center">
                  {/* Zoom (+ / - / Reset) Toolbar */}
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
                    {(stageZoom !== 1 || stagePanX !== 0 || stagePanY !== 0) && (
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
                    )}
                  </div>

                  {/* Image Frame + Right (Y) Slider + Bottom (X) Slider */}
                  <div className="flex items-stretch gap-2.5">
                    <div className="overflow-hidden rounded-card border border-brand-border bg-white p-2 shadow-md">
                      <img
                        src={
                          toolPreviewUrl ??
                          (selectedNode.operation === 'remove_bg' &&
                          showMaskOnStage &&
                          selectedNode.mask_url
                            ? selectedNode.mask_url
                            : selectedNode.image_url)
                        }
                        alt={selectedNode.prompt}
                        className="max-h-[50vh] max-w-full rounded-[8px] object-contain transition-transform duration-75"
                        style={{
                          transform: `translate(${stagePanX}%, ${stagePanY}%) scale(${stageZoom})`,
                          transformOrigin: 'center center',
                          backgroundImage:
                            selectedNode.operation === 'remove_bg' || toolPreviewUrl
                              ? 'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)'
                              : undefined,
                          backgroundSize: '14px 14px',
                          backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
                        }}
                      />
                    </div>

                    {/* Right Vertical (Y) Movement Slider */}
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

                  {/* Bottom Horizontal (X) Movement Slider */}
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

                  {/* Metadata + Normalized API Payload Inspector */}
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
                        onClick={() => setShowMaskOnStage((v) => !v)}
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

                    {Object.keys(selectedNode.normalized_fal_arguments || {}).length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowNormalizedPayload((v) => !v)}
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

            {/* Bottom Iterative Workflow Action Bar */}
            {selectedNode.image_url ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setToolPreviewUrl(null);
                    prepareIterationFromNode(selectedNode, 'edit');
                  }}
                  className="inline-flex items-center gap-2 rounded-btn bg-brand-cta px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-ctaHover"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>Refine/Restyle (Prompt)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!compareNodeIds.includes(selectedNode.id)) {
                      toggleCompareNode(selectedNode.id);
                    }
                    setCompareModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3.5 py-2.5 text-xs font-bold text-brand-ink transition hover:border-brand-petrol"
                >
                  <Columns2 className="h-3.5 w-3.5 text-brand-petrol" />
                  <span>Compare Side-by-Side</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3.5 py-2.5 text-xs font-bold text-brand-ink transition hover:border-brand-petrol"
                >
                  <Upload className="h-3.5 w-3.5 text-brand-petrol" />
                  <span>Upload Reference</span>
                </button>

                {/* Post-Processing & Compositing Tools (0.00 EUR) */}
                <div className="mx-1 h-6 w-px bg-brand-border hidden sm:block" />

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() =>
                    setActiveStudioTool(activeStudioTool === 'remove_bg' ? 'none' : 'remove_bg')
                  }
                  className={`inline-flex items-center gap-1.5 rounded-btn border px-3.5 py-2.5 text-xs font-bold transition disabled:opacity-50 ${
                    activeStudioTool === 'remove_bg'
                      ? 'border-brand-petrol bg-brand-mint text-brand-petrol ring-1 ring-brand-petrol'
                      : 'border-brand-border bg-white text-brand-ink hover:border-brand-petrol'
                  }`}
                >
                  <RemoveBgIcon size={15} className="text-brand-petrol" />
                  <span>Remove Bg</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveStudioTool(
                      activeStudioTool === 'color_correct' ? 'none' : 'color_correct',
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-btn border px-3.5 py-2.5 text-xs font-bold transition ${
                    activeStudioTool === 'color_correct'
                      ? 'border-brand-petrol bg-brand-mint text-brand-petrol ring-1 ring-brand-petrol'
                      : 'border-brand-border bg-white text-brand-ink hover:border-brand-petrol'
                  }`}
                >
                  <ColorCorrectIcon size={15} className="text-brand-petrol" />
                  <span>Color Correct</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveStudioTool(activeStudioTool === 'blur' ? 'none' : 'blur')
                  }
                  className={`inline-flex items-center gap-1.5 rounded-btn border px-3.5 py-2.5 text-xs font-bold transition ${
                    activeStudioTool === 'blur'
                      ? 'border-brand-petrol bg-brand-mint text-brand-petrol ring-1 ring-brand-petrol'
                      : 'border-brand-border bg-white text-brand-ink hover:border-brand-petrol'
                  }`}
                >
                  <BlurIcon size={15} className="text-brand-petrol" />
                  <span>Blur</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveStudioTool(
                      activeStudioTool === 'add_text_styled' ? 'none' : 'add_text_styled',
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-btn border px-3.5 py-2.5 text-xs font-bold transition ${
                    activeStudioTool === 'add_text_styled'
                      ? 'border-brand-petrol bg-brand-mint text-brand-petrol ring-1 ring-brand-petrol'
                      : 'border-brand-border bg-white text-brand-ink hover:border-brand-petrol'
                  }`}
                >
                  <AddTextStyledIcon size={15} className="text-brand-petrol" />
                  <span>Add Text</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveStudioTool(activeStudioTool === 'transform' ? 'none' : 'transform')
                  }
                  className={`inline-flex items-center gap-1.5 rounded-btn border px-3.5 py-2.5 text-xs font-bold transition ${
                    activeStudioTool === 'transform'
                      ? 'border-brand-petrol bg-brand-mint text-brand-petrol ring-1 ring-brand-petrol'
                      : 'border-brand-border bg-white text-brand-ink hover:border-brand-petrol'
                  }`}
                >
                  <TransformIcon size={15} className="text-brand-petrol" />
                  <span>Transform</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveStudioTool(activeStudioTool === 'blend' ? 'none' : 'blend')
                  }
                  className={`inline-flex items-center gap-1.5 rounded-btn border px-3.5 py-2.5 text-xs font-bold transition ${
                    activeStudioTool === 'blend'
                      ? 'border-brand-petrol bg-brand-mint text-brand-petrol ring-1 ring-brand-petrol'
                      : 'border-brand-border bg-white text-brand-ink hover:border-brand-petrol'
                  }`}
                >
                  <BlendImagesIcon size={15} className="text-brand-petrol" />
                  <span>Blend Images</span>
                </button>
              </div>
            ) : null}
          </>
        ) : (
          /* Empty Session Onboarding Stage */
          <div className="m-auto max-w-xl rounded-card border border-brand-border bg-white p-8 shadow-sm">
            <div className="inline-flex items-center gap-1.5 rounded bg-brand-mint px-2.5 py-1 text-xs font-bold text-brand-petrol">
              <Sparkles className="h-3.5 w-3.5" />
              Creative Marketing Workflow
            </div>
            <h2 className="mt-3 text-xl font-bold text-brand-ink">
              Start Your Visual Campaign Concept
            </h2>
            <p className="mt-1.5 text-sm text-brand-muted">
              Enter a prompt on the left, try one of the starter campaign briefs below, or upload a
              product reference photo to iterate across multiple AI models.
            </p>

            <div className="mt-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wide text-brand-muted">
                Quick-Start Campaign Prompts:
              </span>
              {STARTER_BRIEFS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => updateComposer({ prompt: sample })}
                  className="block w-full rounded-btn border border-brand-border bg-brand-canvas/60 p-3 text-left text-xs text-brand-ink transition hover:border-brand-petrol hover:bg-brand-mintSoft"
                >
                  “{sample}”
                </button>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-3 border-t border-brand-border pt-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-btn border border-brand-border bg-white px-4 py-2 text-xs font-bold text-brand-ink hover:bg-brand-canvas"
              >
                <ImagePlus className="h-4 w-4 text-brand-petrol" />
                <span>Upload Reference Photo Instead</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* RIGHT SIDEBAR: Session Generation History */}
      <aside className="flex w-[320px] shrink-0 flex-col border-l border-brand-border bg-white">

        <div className="flex items-center justify-between border-b border-brand-border px-4 py-3.5">
          <h2 className="text-sm font-bold text-brand-ink">Session History ({nodes.length})</h2>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload a local reference image"
            className="inline-flex items-center gap-1 rounded-btn border border-brand-border px-2 py-1 text-[11px] font-bold text-brand-ink hover:bg-brand-canvas"
          >
            <Upload className="h-3 w-3 text-brand-petrol" />
            <span>Upload</span>
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
          {nodes.length === 0 ? (
            <p className="py-10 text-center text-xs text-brand-subtle">
              Generated images, prompts, and models will be tracked here automatically.
            </p>
          ) : (
            nodes.map((node) => {
              const isCurrent = selectedNode?.id === node.id;
              const isCompared = compareNodeIds.includes(node.id);
              const parent = node.parent_node_id
                ? nodes.find((p) => p.id === node.parent_node_id)
                : null;

              return (
                <div
                  key={node.id}
                  onClick={() => {
                    setIsPromptNewMode(false);
                    selectNode(node.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsPromptNewMode(false);
                      selectNode(node.id);
                    }
                  }}
                  className={`cursor-pointer rounded-card border p-2.5 transition ${
                    isCurrent
                      ? 'border-brand-petrol bg-brand-mintSoft ring-1 ring-brand-petrol'
                      : 'border-brand-border bg-white hover:border-brand-petrol/50'
                  }`}
                >
                  <div className="flex gap-2.5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-brand-border bg-brand-canvas">
                      {node.image_url ? (
                        <img
                          src={node.image_url}
                          alt={node.label}
                          className="h-full w-full object-cover"
                        />
                      ) : node.status === 'running' ? (
                        <Loader2 className="h-4 w-4 animate-spin text-brand-petrol" />
                      ) : (
                        <span className="text-[10px] font-bold text-brand-subtle uppercase">
                          {node.status}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold text-brand-ink">
                          {node.label}
                        </span>
                        {node.image_url ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCompareNode(node.id);
                            }}
                            title="Select for side-by-side comparison"
                            className={`inline-flex h-5 w-5 items-center justify-center rounded border text-[10px] ${
                              isCompared
                                ? 'border-brand-petrol bg-brand-petrol text-white'
                                : 'border-brand-border bg-white text-transparent hover:border-brand-petrol'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        ) : null}
                      </div>

                      <div className="text-[10px] font-semibold text-brand-petrol/80">
                        {formatDefaultStepDescription(node)}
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
    </div>
  );
}
