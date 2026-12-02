import { useState } from 'react';
import { useStudioStore } from '../../store/useStudioStore';
import type { CostTier, GenerationNode, ModelDescriptor } from '../../types/studio';
import { ModelParametersForm } from '../shared/ModelParametersForm';
import {
  BaseQualityDropdown,
  Img2ImgModelSelect,
  RefineQualityDropdown,
} from '../shared/RefineQualityFields';
import { CollapsibleSection } from '../ui/CollapsibleSection';
import { RangeSliderField } from '../ui/RangeSliderField';

interface RefineComposerModelSectionProps {
  activeModel: ModelDescriptor | undefined;
  img2imgModels: ModelDescriptor[];
}

export function RefineComposerModelSection({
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

export function BaseComposerModelSection({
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
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${badgeClass}`}
                    >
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
