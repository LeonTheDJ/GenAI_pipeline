export interface RangeSliderFieldProps {
  id?: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  valueDisplay?: string | number;
  badgeValue?: boolean;
  compact?: boolean;
  description?: string;
  onChange: (nextValue: number) => void;
  onCommit?: () => void;
}

export function RangeSliderField({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  valueDisplay,
  badgeValue = false,
  compact = false,
  description,
  onChange,
  onCommit,
}: RangeSliderFieldProps) {
  const formattedValue = valueDisplay ?? value;
  const headerTextClass = compact ? 'text-[10px]' : 'text-[11px]';
  const labelWeightClass = compact
    ? 'font-bold text-brand-muted [.node-petrol-surface_&]:text-white/90'
    : 'font-semibold text-brand-ink [.node-petrol-surface_&]:text-white';

  let valueClass = 'font-mono text-brand-ink [.node-petrol-surface_&]:text-white';
  if (badgeValue) {
    valueClass = 'rounded bg-brand-mint px-1.5 font-mono text-brand-petrol';
  } else if (!compact) {
    valueClass = 'font-mono text-brand-muted [.node-petrol-surface_&]:text-white/90';
  }

  return (
    <div>
      <div className={`flex items-center justify-between ${headerTextClass}`}>
        {id ? (
          <label htmlFor={id} className={labelWeightClass}>
            {label}
          </label>
        ) : (
          <span className={labelWeightClass}>{label}</span>
        )}
        <span className={valueClass}>{formattedValue}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onMouseUp={onCommit}
        onTouchEnd={onCommit}
        className="nodrag mt-0.5 w-full accent-brand-petrol"
      />
      {description ? (
        <p className="mt-0.5 text-[10px] text-brand-subtle [.node-petrol-surface_&]:text-white/75">
          {description}
        </p>
      ) : null}
    </div>
  );
}
