import { FlipHorizontal2, FlipVertical2 } from 'lucide-react';
import { RangeSliderField } from '../ui/RangeSliderField';

export interface TransformValues {
  scale: number;
  x: number;
  y: number;
  rotation?: number;
  flipH?: boolean;
  flipV?: boolean;
}

export interface TransformControlsGroupProps {
  values: TransformValues;
  onChange: (patch: Partial<TransformValues>) => void;
  offsetMode: 'px' | 'percent';
  scaleMin?: number;
  scaleMax?: number;
  compact?: boolean;
  includeRotationAndFlip?: boolean;
}

export function TransformControlsGroup({
  values,
  onChange,
  offsetMode,
  scaleMin = 0.2,
  scaleMax = 3.0,
  compact = false,
  includeRotationAndFlip = true,
}: TransformControlsGroupProps) {
  const spacingClass = compact ? 'space-y-1.5' : 'space-y-2.5';

  return (
    <div className={`nodrag nowheel ${spacingClass}`}>
      <RangeSliderField
        label="Scale"
        value={values.scale}
        min={scaleMin}
        max={scaleMax}
        step={0.05}
        valueDisplay={`${values.scale.toFixed(2)}x`}
        badgeValue={!compact}
        compact={compact}
        onChange={(scale) => onChange({ scale })}
      />

      {offsetMode === 'px' ? (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              className={
                compact
                  ? 'text-[10px] font-bold text-brand-muted [.node-petrol-surface_&]:text-white/90'
                  : 'text-[11px] font-semibold text-brand-ink [.node-petrol-surface_&]:text-white'
              }
            >
              {compact ? 'Pos X' : 'Offset X (px)'}
            </label>
            <input
              type="number"
              value={values.x}
              onChange={(e) => {
                const val = Number(e.target.value);
                onChange({ x: Number.isFinite(val) ? val : 0 });
              }}
              className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs text-brand-ink"
            />
          </div>
          <div>
            <label
              className={
                compact
                  ? 'text-[10px] font-bold text-brand-muted [.node-petrol-surface_&]:text-white/90'
                  : 'text-[11px] font-semibold text-brand-ink [.node-petrol-surface_&]:text-white'
              }
            >
              {compact ? 'Pos Y' : 'Offset Y (px)'}
            </label>
            <input
              type="number"
              value={values.y}
              onChange={(e) => {
                const val = Number(e.target.value);
                onChange({ y: Number.isFinite(val) ? val : 0 });
              }}
              className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs text-brand-ink"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <RangeSliderField
            label="Pos X"
            value={values.x}
            min={-100}
            max={100}
            valueDisplay={`${values.x}%`}
            compact={compact}
            onChange={(x) => onChange({ x })}
          />
          <RangeSliderField
            label="Pos Y"
            value={values.y}
            min={-100}
            max={100}
            valueDisplay={`${values.y}%`}
            compact={compact}
            onChange={(y) => onChange({ y })}
          />
        </div>
      )}

      {includeRotationAndFlip ? (
        <>
          <RangeSliderField
            label="Rotation"
            value={values.rotation ?? 0}
            min={-180}
            max={180}
            valueDisplay={`${values.rotation ?? 0}°`}
            badgeValue={!compact}
            compact={compact}
            onChange={(rotation) => onChange({ rotation })}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChange({ flipH: !values.flipH })}
              className={`nodrag inline-flex items-center justify-center gap-1 rounded-btn border py-1.5 text-[11px] font-bold ${
                values.flipH
                  ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white text-brand-ink'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              <span>Flip H</span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ flipV: !values.flipV })}
              className={`nodrag inline-flex items-center justify-center gap-1 rounded-btn border py-1.5 text-[11px] font-bold ${
                values.flipV
                  ? 'border-brand-petrol bg-brand-mint text-brand-petrol'
                  : 'border-brand-border bg-white text-brand-ink'
              }`}
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
              <span>Flip V</span>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
