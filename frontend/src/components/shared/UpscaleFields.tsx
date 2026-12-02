import { AlertTriangle, Lock } from 'lucide-react';
import {
  UPSCALE_MODELS,
  UPSCALE_QUALITY_MODELS,
  resolveUpscaleQuality,
  type UpscaleModelId,
  type UpscalePreset,
  type UpscaleQuality,
} from '../../types/studio';
import { CollapsibleSection } from '../ui/CollapsibleSection';

export const MAX_UPSCALE_FACTOR = 4;

export interface UpscalePlan {
  inputWidth: number;
  inputHeight: number;
  requestedWidth: number;
  requestedHeight: number;
  effectiveWidth: number;
  effectiveHeight: number;
  scaleFactor: number;
  isCappedAt4x: boolean;
  noUpscaleNeeded: boolean;
}

/**
 * Compute proportional target dimensions from input size and preset/custom settings,
 * enforcing the 4x upscale cap and flagging when no upscale is needed.
 */
export function computeUpscalePlan(
  inputWidth: number,
  inputHeight: number,
  preset: UpscalePreset,
  customWidth: number,
  customHeight: number,
): UpscalePlan {
  const safeW = Math.max(1, Math.round(inputWidth || 1024));
  const safeH = Math.max(1, Math.round(inputHeight || 1024));
  const longEdge = Math.max(safeW, safeH);

  let requestedWidth: number;
  let requestedHeight: number;

  if (preset === '2k' || preset === '4k') {
    const targetLongEdge = preset === '2k' ? 2048 : 4096;
    const ratio = targetLongEdge / longEdge;
    requestedWidth = Math.max(64, Math.round(safeW * ratio));
    requestedHeight = Math.max(64, Math.round(safeH * ratio));
  } else {
    requestedWidth = Math.max(64, Math.round(customWidth || safeW));
    requestedHeight = Math.max(64, Math.round(customHeight || safeH));
  }

  const noUpscaleNeeded = requestedWidth <= safeW && requestedHeight <= safeH;
  const maxW = safeW * MAX_UPSCALE_FACTOR;
  const maxH = safeH * MAX_UPSCALE_FACTOR;
  const isCappedAt4x = !noUpscaleNeeded && (requestedWidth > maxW || requestedHeight > maxH);

  const effectiveWidth = isCappedAt4x ? maxW : requestedWidth;
  const effectiveHeight = isCappedAt4x ? maxH : requestedHeight;
  const scaleFactor = Number((effectiveWidth / safeW).toFixed(2));

  return {
    inputWidth: safeW,
    inputHeight: safeH,
    requestedWidth,
    requestedHeight,
    effectiveWidth,
    effectiveHeight,
    scaleFactor,
    isCappedAt4x,
    noUpscaleNeeded,
  };
}

export interface UpscaleFieldsProps {
  inputWidth: number;
  inputHeight: number;
  preset: UpscalePreset;
  customWidth: number;
  customHeight: number;
  modelId: UpscaleModelId;
  compact?: boolean;
  onPresetChange: (preset: UpscalePreset) => void;
  onCustomDimensionsChange: (width: number, height: number) => void;
  onModelChange: (modelId: UpscaleModelId) => void;
}

export function UpscaleFields({
  inputWidth,
  inputHeight,
  preset,
  customWidth,
  customHeight,
  modelId,
  compact = false,
  onPresetChange,
  onCustomDimensionsChange,
  onModelChange,
}: UpscaleFieldsProps) {
  const plan = computeUpscalePlan(inputWidth, inputHeight, preset, customWidth, customHeight);
  const qualitySelection = resolveUpscaleQuality(modelId);
  const activeModelSpec = UPSCALE_MODELS.find((m) => m.id === modelId) ?? UPSCALE_MODELS[0];

  function handleQualitySelect(rawValue: string): void {
    if (rawValue !== 'medium' && rawValue !== 'high') return;
    onModelChange(UPSCALE_QUALITY_MODELS[rawValue as UpscaleQuality]);
  }

  function handleWidthInput(rawWidth: number): void {
    if (!Number.isFinite(rawWidth) || rawWidth < 1) return;
    const clampedW = Math.min(16384, Math.max(64, Math.round(rawWidth)));
    const lockedH = Math.max(64, Math.round(clampedW * (plan.inputHeight / plan.inputWidth)));
    onPresetChange('custom');
    onCustomDimensionsChange(clampedW, lockedH);
  }

  function handleHeightInput(rawHeight: number): void {
    if (!Number.isFinite(rawHeight) || rawHeight < 1) return;
    const clampedH = Math.min(16384, Math.max(64, Math.round(rawHeight)));
    const lockedW = Math.max(64, Math.round(clampedH * (plan.inputWidth / plan.inputHeight)));
    onPresetChange('custom');
    onCustomDimensionsChange(lockedW, clampedH);
  }

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3 text-xs'}>
      {/* Resolution Preset (2K / 4K) */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span
            className={
              compact
                ? 'text-[10px] font-bold uppercase text-brand-muted [.node-petrol-surface_&]:text-white/90'
                : 'text-sm font-bold text-brand-ink [.node-petrol-surface_&]:text-white'
            }
          >
            Target Resolution
          </span>
          <span className="text-[10px] font-semibold text-brand-muted [.node-petrol-surface_&]:text-white/80">
            {plan.inputWidth}×{plan.inputHeight} → {plan.effectiveWidth}×{plan.effectiveHeight}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(['2k', '4k'] as const).map((option) => {
            const isActive = preset === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => onPresetChange(option)}
                className={`nodrag rounded-btn border px-2.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? 'border-brand-petrol bg-brand-mint text-brand-petrol ring-1 ring-brand-petrol'
                    : 'border-brand-border bg-white text-brand-ink hover:border-brand-petrol'
                }`}
              >
                {option.toUpperCase()} ({option === '2k' ? '2048px' : '4096px'})
              </button>
            );
          })}
        </div>
      </div>

      {/* Quality Selector (Medium / High) */}
      <div>
        <label
          className={
            compact
              ? 'block text-[10px] font-bold uppercase text-brand-muted [.node-petrol-surface_&]:text-white/90'
              : 'block text-sm font-bold text-brand-ink [.node-petrol-surface_&]:text-white'
          }
        >
          Quality
        </label>
        <select
          value={qualitySelection}
          onChange={(e) => handleQualitySelect(e.target.value)}
          className={`nodrag mt-1 w-full rounded-btn border border-brand-border bg-white font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none ${
            compact ? 'px-2 py-1.5 text-xs' : 'px-3 py-2 text-sm'
          }`}
        >
          <option value="medium">
            {compact ? 'Medium (Real-ESRGAN)' : 'Medium — Real-ESRGAN (~0.002€)'}
          </option>
          <option value="high">
            {compact ? 'High (SeedVR2)' : 'High — SeedVR2 (~0.015€)'}
          </option>
          {qualitySelection === 'custom' ? (
            <option value="custom" disabled>
              Custom ({activeModelSpec.shortLabel})
            </option>
          ) : null}
        </select>
      </div>

      {/* Direct Pre-Apply User Notices */}
      {plan.noUpscaleNeeded ? (
        <div className="flex items-start gap-1.5 rounded-btn border border-brand-border bg-brand-canvas px-2.5 py-2 text-[11px] font-semibold text-brand-ink">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            No upscale needed — input ({plan.inputWidth}×{plan.inputHeight}) is already at or above{' '}
            {plan.requestedWidth}×{plan.requestedHeight}.
          </span>
        </div>
      ) : null}

      {plan.isCappedAt4x ? (
        <div className="flex items-start gap-1.5 rounded-btn border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            Capped at 4× max: {plan.inputWidth}×{plan.inputHeight} will upscale to{' '}
            {plan.effectiveWidth}×{plan.effectiveHeight} instead of {plan.requestedWidth}×
            {plan.requestedHeight}.
          </span>
        </div>
      ) : null}

      {/* Advanced Settings: Aspect-Locked Custom Pixels + Model Override */}
      <CollapsibleSection title="Advanced Settings">
        <div className="space-y-2.5">
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-brand-muted [.node-petrol-surface_&]:text-white/90">
              <span>Custom Resolution (px)</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand-petrol [.node-petrol-surface_&]:text-brand-mint">
                <Lock className="h-3 w-3" />
                Aspect Locked
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-semibold text-brand-subtle [.node-petrol-surface_&]:text-white/80">
                  Width
                </span>
                <input
                  type="number"
                  min={64}
                  max={16384}
                  value={preset === 'custom' ? customWidth : plan.requestedWidth}
                  onChange={(e) => handleWidthInput(Number(e.target.value))}
                  className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold text-brand-subtle [.node-petrol-surface_&]:text-white/80">
                  Height
                </span>
                <input
                  type="number"
                  min={64}
                  max={16384}
                  value={preset === 'custom' ? customHeight : plan.requestedHeight}
                  onChange={(e) => handleHeightInput(Number(e.target.value))}
                  className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-brand-muted [.node-petrol-surface_&]:text-white/90">
              AI Upscale Model
            </label>
            <select
              value={modelId}
              onChange={(e) => onModelChange(e.target.value as UpscaleModelId)}
              className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1.5 text-xs font-semibold text-brand-ink focus:border-brand-petrol focus:outline-none"
            >
              {UPSCALE_MODELS.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} ({model.costLabel})
                </option>
              ))}
            </select>
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
}
