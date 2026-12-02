import type { AdvancedParameterSpec, AdvancedParametersInput } from '../../types/studio';
import { RangeSliderField } from '../ui/RangeSliderField';

export interface ModelParametersFormProps {
  specs: AdvancedParameterSpec[];
  values: AdvancedParametersInput | undefined;
  fallbackSeed?: number | null;
  showDescriptions?: boolean;
  onChange: (nextParameters: AdvancedParametersInput) => void;
  onCommit?: () => void;
}

export function ModelParametersForm({
  specs,
  values,
  fallbackSeed,
  showDescriptions = false,
  onChange,
  onCommit,
}: ModelParametersFormProps) {
  const currentParams = values ?? {};

  function updateKey(key: AdvancedParameterSpec['key'], nextVal: number | string | null): void {
    onChange({
      ...currentParams,
      [key]: nextVal,
    });
  }

  return (
    <>
      {specs.map((spec) => {
        const rawValue = currentParams[spec.key];

        switch (spec.param_type) {
          case 'slider': {
            const numericValue =
              typeof rawValue === 'number'
                ? rawValue
                : Number(spec.default ?? spec.min_val ?? 1);
            return (
              <RangeSliderField
                key={spec.key}
                label={spec.label}
                value={numericValue}
                min={spec.min_val ?? 0}
                max={spec.max_val ?? 10}
                step={spec.step ?? 0.1}
                description={showDescriptions ? spec.description : undefined}
                onChange={(val) => updateKey(spec.key, val)}
                onCommit={onCommit}
              />
            );
          }

          case 'select': {
            return (
              <div key={spec.key}>
                <label className="block text-[11px] font-medium text-brand-muted [.node-petrol-surface_&]:text-white/90">
                  {spec.label}
                </label>
                <select
                  value={String(rawValue ?? spec.default ?? '')}
                  onChange={(e) => {
                    updateKey(spec.key, e.target.value);
                    onCommit?.();
                  }}
                  className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs text-brand-ink"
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

          case 'number': {
            const seedFallback = spec.key === 'seed' ? fallbackSeed : undefined;
            return (
              <div key={spec.key} className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-brand-muted [.node-petrol-surface_&]:text-white/90">
                  {spec.label}
                </span>
                <input
                  type="number"
                  value={rawValue ?? seedFallback ?? ''}
                  placeholder="Random"
                  onChange={(e) => {
                    const trimmed = e.target.value.trim();
                    updateKey(spec.key, trimmed ? parseInt(trimmed, 10) : null);
                  }}
                  onBlur={onCommit}
                  className="nodrag w-28 rounded border border-brand-border bg-white px-2 py-1 text-right text-xs text-brand-ink"
                />
              </div>
            );
          }

          case 'text':
          default: {
            return (
              <div key={spec.key}>
                <label className="block text-[11px] font-medium text-brand-muted [.node-petrol-surface_&]:text-white/90">
                  {spec.label}
                </label>
                <input
                  type="text"
                  value={String(rawValue ?? '')}
                  placeholder="Optional..."
                  onChange={(e) => updateKey(spec.key, e.target.value)}
                  onBlur={onCommit}
                  className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs text-brand-ink"
                />
              </div>
            );
          }
        }
      })}
    </>
  );
}
