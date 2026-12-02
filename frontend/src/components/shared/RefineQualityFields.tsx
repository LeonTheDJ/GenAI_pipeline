import {
  BASE_QUALITY_MODELS,
  REFINE_QUALITY_MODELS,
  resolveBaseQualitySelection,
  resolveQualitySelection,
  type AdvancedParametersInput,
  type BaseQuality,
  type ModelDescriptor,
  type RefineQuality,
} from '../../types/studio';

export interface RefineSelectionPatch {
  modelId: string;
  parameters: AdvancedParametersInput;
}

export interface RefineQualityDropdownProps {
  id?: string;
  modelId: string;
  activeModel?: ModelDescriptor;
  compact?: boolean;
  onSelect: (patch: RefineSelectionPatch) => void;
}

export function RefineQualityDropdown({
  id,
  modelId,
  activeModel,
  compact = false,
  onSelect,
}: RefineQualityDropdownProps) {
  const qualitySelection = resolveQualitySelection(modelId);

  function handleQualityChange(rawValue: string): void {
    if (rawValue !== 'low' && rawValue !== 'medium' && rawValue !== 'high') return;
    const quality = rawValue as RefineQuality;
    onSelect({
      modelId: REFINE_QUALITY_MODELS[quality],
      parameters: {},
    });
  }

  if (compact) {
    return (
      <div>
        <label className="block text-[10px] font-bold uppercase text-brand-muted [.node-petrol-surface_&]:text-white/90">
          Quality
        </label>
        <select
          id={id}
          value={qualitySelection}
          onChange={(e) => handleQualityChange(e.target.value)}
          className="nodrag mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
        >
          <option value="low">Low (FLUX.2 Turbo)</option>
          <option value="medium">Medium (FLUX.2 Pro)</option>
          <option value="high">High (Nano Banana Pro)</option>
          {qualitySelection === 'custom' && activeModel ? (
            <option value="custom" disabled>
              Custom ({activeModel.name})
            </option>
          ) : null}
        </select>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-brand-ink">
        Quality
      </label>
      <select
        id={id}
        value={qualitySelection}
        onChange={(e) => handleQualityChange(e.target.value)}
        className="mt-1.5 w-full rounded-btn border border-brand-border bg-white px-3 py-2 text-sm font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
      >
        <option value="low">Low — FLUX.2 [turbo] Edit (~0.015€)</option>
        <option value="medium">Medium — FLUX.2 [pro] Edit (~0.04€)</option>
        <option value="high">High — Nano Banana Pro Edit (~0.14€)</option>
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
  );
}

export interface BaseQualityDropdownProps {
  id?: string;
  modelId: string;
  activeModel?: ModelDescriptor;
  compact?: boolean;
  onSelect: (modelId: string) => void;
}

export function BaseQualityDropdown({
  id,
  modelId,
  activeModel,
  compact = false,
  onSelect,
}: BaseQualityDropdownProps) {
  const qualitySelection = resolveBaseQualitySelection(modelId);

  function handleQualityChange(rawValue: string): void {
    if (rawValue !== 'low' && rawValue !== 'medium' && rawValue !== 'high') return;
    const quality = rawValue as BaseQuality;
    onSelect(BASE_QUALITY_MODELS[quality]);
  }

  if (compact) {
    return (
      <div>
        <label className="block text-[10px] font-bold uppercase text-brand-muted [.node-petrol-surface_&]:text-white/90">
          Quality
        </label>
        <select
          id={id}
          value={qualitySelection}
          onChange={(e) => handleQualityChange(e.target.value)}
          className="nodrag mt-0.5 w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
        >
          <option value="low">Low (NVIDIA Sana)</option>
          <option value="medium">Medium (FLUX.1 Schnell)</option>
          <option value="high">High (Nano Banana Pro)</option>
          {qualitySelection === 'custom' && activeModel ? (
            <option value="custom" disabled>
              Custom ({activeModel.name})
            </option>
          ) : null}
        </select>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-brand-ink">
        Quality
      </label>
      <select
        id={id}
        value={qualitySelection}
        onChange={(e) => handleQualityChange(e.target.value)}
        className="mt-1.5 w-full rounded-btn border border-brand-border bg-white px-3 py-2 text-sm font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
      >
        <option value="low">Low — NVIDIA Sana (~0.001€)</option>
        <option value="medium">Medium — FLUX.1 Schnell (~0.003€)</option>
        <option value="high">High — Nano Banana Pro (~0.14€)</option>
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
  );
}

export interface Img2ImgModelSelectProps {
  id?: string;
  modelId: string;
  img2imgModels: ModelDescriptor[];
  showHelperText?: boolean;
  onSelect: (patch: RefineSelectionPatch) => void;
}

export function Img2ImgModelSelect({
  id,
  modelId,
  img2imgModels,
  showHelperText = false,
  onSelect,
}: Img2ImgModelSelectProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[11px] font-medium text-brand-muted [.node-petrol-surface_&]:text-white/90"
      >
        Img2Img Model
      </label>
      <select
        id={id}
        value={modelId}
        onChange={(e) => {
          const nextId = e.target.value;
          onSelect({
            modelId: nextId,
            parameters: {},
          });
        }}
        className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
      >
        {img2imgModels.map((model) => (
          <option key={model.id} value={model.id}>
            {model.name} ({model.cost_label})
          </option>
        ))}
      </select>
      {showHelperText ? (
        <p className="mt-1 text-[10px] text-brand-subtle">
          Only models that support image-to-image modification are listed.
        </p>
      ) : null}
    </div>
  );
}
