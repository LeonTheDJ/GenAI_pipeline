import { useState } from 'react';
import { ArrowRight, Loader2, Plus, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import type {
  AspectRatio,
  CostTier,
  GenerationNode,
  ModelDescriptor,
  StudioToolPanel,
} from '../../types/studio';
import { LoadImageIcon, TextPromptIcon } from '../icons/StudioIcons';
import { ModelParametersForm } from '../shared/ModelParametersForm';
import {
  BaseQualityDropdown,
  Img2ImgModelSelect,
  RefineQualityDropdown,
} from '../shared/RefineQualityFields';
import { CollapsibleSection } from '../ui/CollapsibleSection';
import { EditableNodeTitle } from '../ui/EditableNodeTitle';
import { RangeSliderField } from '../ui/RangeSliderField';
import { StudioToolDrawer } from './StudioToolDrawer';

const FORMAT_OPTIONS: ReadonlyArray<{ value: AspectRatio; title: string; subtitle: string }> = [
  { value: '1:1', title: '1:1', subtitle: 'Post' },
  { value: '4:5', title: '4:5', subtitle: 'Feed' },
  { value: '3:4', title: '3:4', subtitle: 'Portrait' },
  { value: '9:16', title: '9:16', subtitle: 'Story' },
  { value: '16:9', title: '16:9', subtitle: 'Banner' },
];

const KONTEXT_STYLE_CHIPS: readonly string[] = [
  'Transform into a comic book illustration',
  'Restyle as an oil painting',
  'Restyle as a watercolor illustration',
  'Make it photorealistic studio photography',
  'Restyle as a clean 3D product render',
];

function formatStyleChipShortLabel(chip: string): string {
  return chip
    .replace('Transform into a ', '')
    .replace('Restyle as an ', '')
    .replace('Restyle as a ', '')
    .replace('Make it ', '');
}

function getSidebarHeaderTitle(
  isToolDrawerActive: boolean,
  activeStudioTool: StudioToolPanel,
  selectedNode: GenerationNode | null,
  isRefineMode: boolean,
): string {
  if (isToolDrawerActive && selectedNode) {
    if (selectedNode.operation === activeStudioTool) {
      return `Edit Step #${selectedNode.step_index}`;
    }
    return 'Tool Settings';
  }
  if (isRefineMode) {
    return 'Refine/Restyle (Prompt)';
  }
  return 'Image Generator';
}

interface RefineComposerModelSectionProps {
  activeModel: ModelDescriptor | undefined;
  img2imgModels: ModelDescriptor[];
}

function RefineComposerModelSection({
  activeModel,
  img2imgModels,
}: RefineComposerModelSectionProps) {
  const composer = useStudioStore((s) => s.composer);
  const updateComposer = useStudioStore((s) => s.updateComposer);

  const nonSelectSpecs = (activeModel?.advanced_parameters ?? []).filter(
    (spec) => spec.param_type === 'slider' || spec.param_type === 'number',
  );

  return (
    <div className="space-y-3">
      <RefineQualityDropdown
        id="studio-quality-select"
        modelId={composer.modelId}
        activeModel={activeModel}
        onSelect={({ modelId, parameters }) =>
          updateComposer({
            modelId,
            operation: 'edit',
            parameters,
          })
        }
      />

      <CollapsibleSection title="Advanced Settings">
        <Img2ImgModelSelect
          id="studio-img2img-model"
          modelId={composer.modelId}
          img2imgModels={img2imgModels}
          showHelperText
          onSelect={({ modelId, parameters }) =>
            updateComposer({
              modelId,
              operation: 'edit',
              parameters,
            })
          }
        />

        <ModelParametersForm
          specs={nonSelectSpecs}
          values={composer.parameters}
          showDescriptions
          onChange={(parameters) => updateComposer({ parameters })}
        />
      </CollapsibleSection>
    </div>
  );
}

interface BaseComposerModelSectionProps {
  models: ModelDescriptor[];
  activeModel: ModelDescriptor | undefined;
  selectedNode: GenerationNode | null;
}

function BaseComposerModelSection({
  models,
  activeModel,
  selectedNode,
}: BaseComposerModelSectionProps) {
  const composer = useStudioStore((s) => s.composer);
  const updateComposer = useStudioStore((s) => s.updateComposer);
  const [tierFilter, setTierFilter] = useState<'all' | CostTier>('all');

  const visibleModels = models.filter((model) =>
    tierFilter === 'all' ? true : model.cost_tier === tierFilter,
  );
  const styleParamSpec = activeModel?.advanced_parameters.find((p) => p.key === 'style_preset');
  const strengthParamSpec = activeModel?.advanced_parameters.find((p) => p.key === 'strength');

  const tabs: ReadonlyArray<{ id: 'all' | CostTier; label: string }> = [
    { id: 'all', label: `All (${models.length})` },
    { id: 'budget', label: 'Budget Test' },
    { id: 'studio', label: 'Studio Pro' },
  ];

  return (
    <div className="space-y-3">
      <BaseQualityDropdown
        id="studio-base-quality-select"
        modelId={composer.modelId}
        activeModel={activeModel}
        onSelect={(modelId) => updateComposer({ modelId })}
      />

      <CollapsibleSection title="Advanced Settings">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-brand-ink">Available Models</span>
            <div className="inline-flex rounded-btn border border-brand-border bg-brand-canvas p-0.5 text-[10px] font-semibold">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTierFilter(tab.id)}
                  className={`rounded-[6px] px-1.5 py-0.5 transition ${
                    tierFilter === tab.id
                      ? 'bg-white font-bold text-brand-petrol shadow-sm'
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
                model.requires_source_image && !composer.parentNodeId && !selectedNode?.image_url;

              const cardClass = isSelected
                ? 'border-brand-petrol bg-brand-mintSoft ring-1 ring-brand-petrol'
                : 'border-brand-border bg-white hover:border-brand-petrol/50';
              const badgeClass =
                model.cost_tier === 'budget'
                  ? 'bg-brand-mint text-brand-petrol'
                  : 'bg-brand-canvas text-brand-muted';

              return (
                <button
                  key={model.id}
                  type="button"
                  disabled={needsSourceButMissing}
                  onClick={() => updateComposer({ modelId: model.id })}
                  className={`w-full rounded-btn border p-2.5 text-left transition ${cardClass} ${
                    needsSourceButMissing ? 'cursor-not-allowed opacity-50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-brand-ink">{model.name}</div>
                      <div className="text-[11px] text-brand-muted">
                        {model.tagline} • <span className="text-brand-subtle">{model.provider}</span>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                      {model.cost_label}
                    </span>
                  </div>
                  {needsSourceButMissing ? (
                    <p className="mt-1 text-[10px] text-amber-700">
                      Generate or upload a base image first to use image-to-image editing.
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {styleParamSpec ? (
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

        {strengthParamSpec ? (
          <RangeSliderField
            id="studio-strength-slider"
            label={strengthParamSpec.label}
            value={composer.parameters.strength ?? Number(strengthParamSpec.default ?? 0.75)}
            min={strengthParamSpec.min_val ?? 0.1}
            max={strengthParamSpec.max_val ?? 0.95}
            step={strengthParamSpec.step ?? 0.05}
            valueDisplay={(
              composer.parameters.strength ?? Number(strengthParamSpec.default ?? 0.75)
            ).toFixed(2)}
            description={strengthParamSpec.description}
            onChange={(strength) =>
              updateComposer({
                parameters: { ...composer.parameters, strength },
              })
            }
          />
        ) : null}
      </CollapsibleSection>
    </div>
  );
}

export interface StudioComposerSidebarProps {
  selectedNode: GenerationNode | null;
  isPromptNewMode: boolean;
  onStartPromptNew: () => void;
  onPreviewChange: (previewUrl: string | null) => void;
  onTriggerUpload: () => void;
}

export function StudioComposerSidebar({
  selectedNode,
  isPromptNewMode,
  onStartPromptNew,
  onPreviewChange,
  onTriggerUpload,
}: StudioComposerSidebarProps) {
  const models = useStudioStore((s) => s.models);
  const activeSession = useStudioStore((s) => s.activeSession);
  const composer = useStudioStore((s) => s.composer);
  const isGenerating = useStudioStore((s) => s.isGenerating);
  const activeStudioTool = useStudioStore((s) => s.activeStudioTool);
  const studioToolForceNew = useStudioStore((s) => s.studioToolForceNew);
  const uiRefreshNonce = useStudioStore((s) => s.uiRefreshNonce);

  const updateComposer = useStudioStore((s) => s.updateComposer);
  const submitStudioGeneration = useStudioStore((s) => s.submitStudioGeneration);
  const prepareIterationFromNode = useStudioStore((s) => s.prepareIterationFromNode);
  const clearParentIteration = useStudioStore((s) => s.clearParentIteration);
  const deleteCanvasNode = useStudioStore((s) => s.deleteCanvasNode);

  const nodes = activeSession?.nodes ?? [];
  const uploadedAssets = nodes.filter((n) => n.operation === 'upload' && n.image_url);
  const latestPrompts = Array.from(
    new Set(
      nodes
        .filter(
          (n) =>
            (n.operation === 'text' ||
              n.operation === 'generate' ||
              n.operation === 'edit' ||
              n.operation === 'variation') &&
            n.prompt.trim().length > 0,
        )
        .map((n) => n.prompt.trim())
        .reverse(),
    ),
  ).slice(0, 10);

  const parentNode = composer.parentNodeId
    ? nodes.find((n) => n.id === composer.parentNodeId) ?? null
    : null;

  const activeModel = models.find((m) => m.id === composer.modelId) ?? models[0];
  const img2imgModels = models.filter((m) => m.requires_source_image);
  const isRefineMode = Boolean(
    composer.parentNodeId && (composer.operation === 'edit' || composer.operation === 'variation'),
  );

  const canOpenToolDrawer = Boolean(
    activeStudioTool !== 'none' &&
      selectedNode &&
      (selectedNode.image_url || selectedNode.source_image_url || selectedNode.parent_node_id),
  );

  const isEditingSelectedStep = Boolean(
    selectedNode &&
      !isPromptNewMode &&
      !isRefineMode &&
      (!canOpenToolDrawer || (selectedNode.operation === activeStudioTool && !studioToolForceNew)),
  );

  const headerTitle = getSidebarHeaderTitle(
    canOpenToolDrawer,
    activeStudioTool,
    selectedNode,
    isRefineMode,
  );
  const promptLabel = isRefineMode ? 'Refine / Restyle Prompt' : 'Prompt';
  const ctaLabel = isRefineMode ? 'Apply Refine / Restyle' : 'Generate Image';
  const mappedFallbackRatio = activeModel?.aspect_ratio_fallbacks?.[composer.aspectRatio];

  return (
    <aside className="flex w-[350px] shrink-0 flex-col border-r border-brand-border bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-brand-border px-4 py-2.5">
        {isEditingSelectedStep && selectedNode ? (
          <div className="min-w-0 flex-1">
            <EditableNodeTitle node={selectedNode} variant="card-header" />
            <div className="px-1 text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
              Edit Step #{selectedNode.step_index}
            </div>
          </div>
        ) : (
          <span className="text-xs font-bold uppercase tracking-wide text-brand-muted">
            {headerTitle}
          </span>
        )}
        <button
          type="button"
          onClick={onStartPromptNew}
          className="inline-flex shrink-0 items-center gap-1 rounded-btn border border-brand-petrol/40 bg-brand-mintSoft px-2.5 py-1 text-[11px] font-bold text-brand-petrol transition hover:bg-brand-mint"
        >
          <Plus className="h-3 w-3" />
          <span>Prompt New Image</span>
        </button>
      </div>

      {canOpenToolDrawer && selectedNode ? (
        <StudioToolDrawer
          key={`${selectedNode.id}_${activeStudioTool}_${studioToolForceNew ? 'new' : 'edit'}_${uiRefreshNonce}`}
          selectedNode={selectedNode}
          onPreviewChange={onPreviewChange}
          onTriggerUpload={onTriggerUpload}
        />
      ) : (
        <>
          <div className="flex-1 space-y-5 overflow-y-auto p-5">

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
                      className="h-10 w-10 rounded border border-brand-petrol/30 bg-white object-cover"
                    />
                  ) : null}
                  <p className="line-clamp-2 text-[11px] text-brand-ink/85">
                    {parentNode.prompt || parentNode.label}
                  </p>
                </div>
              </div>
            ) : null}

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
                <div className="mt-2">
                  <select
                    aria-label="Prompt suggestions"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) updateComposer({ prompt: e.target.value });
                    }}
                    className="w-full truncate rounded-btn border border-brand-border bg-brand-canvas/70 px-2.5 py-1.5 text-xs font-medium text-brand-ink focus:border-brand-petrol focus:outline-none"
                  >
                    <option value="">Prompt suggestions...</option>
                    {KONTEXT_STYLE_CHIPS.map((chip) => (
                      <option key={chip} value={chip}>
                        {formatStyleChipShortLabel(chip)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {latestPrompts.length > 0 ? (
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
                    {latestPrompts.map((promptText, idx) => (
                      <option key={idx} value={promptText}>
                        {promptText.length > 65 ? `${promptText.slice(0, 65)}...` : promptText}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>

            <div className="rounded-btn border border-brand-border bg-brand-canvas/40 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-brand-ink">
                  <LoadImageIcon size={14} className="text-brand-petrol" />
                  <span>Reference Asset</span>
                </span>
                <button
                  type="button"
                  onClick={onTriggerUpload}
                  className="inline-flex items-center gap-1 rounded border border-brand-border bg-white px-2 py-1 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft"
                >
                  <LoadImageIcon size={12} className="text-brand-petrol" />
                  <span>Load Image</span>
                </button>
              </div>
              {uploadedAssets.length > 0 ? (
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
                    {uploadedAssets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        #{asset.step_index} {asset.prompt.replace('Uploaded reference image: ', '')}
                      </option>
                    ))}
                  </select>
                  {composer.parentNodeId &&
                  uploadedAssets.some((a) => a.id === composer.parentNodeId) ? (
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
                  ) : null}
                </div>
              ) : null}
            </div>

            {isRefineMode ? (
              <RefineComposerModelSection
                activeModel={activeModel}
                img2imgModels={img2imgModels}
              />
            ) : (
              <BaseComposerModelSection
                models={models}
                activeModel={activeModel}
                selectedNode={selectedNode}
              />
            )}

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
  );
}
