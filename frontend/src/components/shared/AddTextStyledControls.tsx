import type { RefObject } from 'react';
import type { AddTextStyledParams } from '../../types/studio';
import { ColorPickerField } from '../ui/ColorPickerField';
import { RangeSliderField } from '../ui/RangeSliderField';

const ALIGNMENTS: ReadonlyArray<AddTextStyledParams['align']> = ['left', 'center', 'right'];

const FONT_FAMILIES: ReadonlyArray<{
  value: AddTextStyledParams['fontFamily'];
  label: string;
}> = [
  { value: 'Archivo Variable, sans-serif', label: 'Archivo' },
  { value: 'sans-serif', label: 'Sans-Serif' },
  { value: 'Georgia, serif', label: 'Georgia Serif' },
  { value: 'Courier New, monospace', label: 'Monospace' },
  { value: 'Impact, sans-serif', label: 'Display (Impact)' },
];

const FONT_WEIGHTS: ReadonlyArray<AddTextStyledParams['fontWeight']> = [
  '400',
  '500',
  '600',
  '700',
  '800',
];

interface AddTextStyledControlsProps {
  values: AddTextStyledParams;
  textValue: string;
  textDisabled?: boolean;
  textareaRef?: RefObject<HTMLTextAreaElement>;
  compact?: boolean;
  onTextChange: (nextText: string) => void;
  onTextBlur?: () => void;
  onChange: (patch: Partial<AddTextStyledParams>) => void;
}

export function AddTextStyledControls({
  values,
  textValue,
  textDisabled = false,
  textareaRef,
  compact = false,
  onTextChange,
  onTextBlur,
  onChange,
}: AddTextStyledControlsProps) {
  const toggleActiveClass = compact
    ? 'border-white bg-brand-mint text-brand-petrol'
    : 'border-brand-petrol bg-brand-mint text-brand-petrol';
  const toggleIdleClass = 'border-brand-border bg-white text-brand-ink';

  return (
    <div className={compact ? 'nodrag nowheel space-y-1.5' : 'space-y-3 text-xs'}>
      <div>
        {!compact ? (
          <label className="mb-1 block text-[11px] font-semibold">Overlay Text</label>
        ) : null}
        <textarea
          ref={textareaRef}
          rows={2}
          value={textValue}
          disabled={textDisabled}
          onChange={(e) => onTextChange(e.target.value)}
          onBlur={onTextBlur}
          placeholder={compact ? 'Headline text...' : 'Enter campaign headline...'}
          className={
            compact
              ? 'nodrag w-full resize-none rounded border border-white/80 bg-white p-1.5 text-[11px] text-brand-ink disabled:cursor-not-allowed disabled:opacity-75'
              : 'w-full resize-none rounded-btn border border-brand-border bg-white p-2 text-xs focus:border-brand-petrol focus:outline-none'
          }
        />
      </div>

      <div className={compact ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-2 gap-2'}>
        <ColorPickerField
          label={compact ? undefined : 'Text Color'}
          title="Text Color"
          value={values.color}
          compact={compact}
          onChange={(color) => onChange({ color })}
        />

        <div>
          {!compact ? (
            <label className="mb-1 block text-[11px] font-semibold">Font Family</label>
          ) : null}
          <select
            value={values.fontFamily}
            title="Font Family"
            onChange={(e) =>
              onChange({ fontFamily: e.target.value as AddTextStyledParams['fontFamily'] })
            }
            className={
              compact
                ? 'nodrag w-full rounded border border-brand-border bg-white px-1.5 py-1 text-[10px] font-semibold text-brand-ink'
                : 'w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs'
            }
          >
            {FONT_FAMILIES.map((font) => (
              <option key={font.value} value={font.value}>
                {font.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={compact ? 'grid grid-cols-3 gap-1' : 'grid grid-cols-3 gap-2'}>
        <div>
          {!compact ? (
            <label className="mb-1 block text-[11px] font-semibold">Weight</label>
          ) : null}
          <select
            value={values.fontWeight}
            title="Font Weight"
            onChange={(e) =>
              onChange({ fontWeight: e.target.value as AddTextStyledParams['fontWeight'] })
            }
            className={
              compact
                ? 'nodrag w-full rounded border border-brand-border bg-white px-1 py-0.5 text-[10px] font-semibold text-brand-ink'
                : 'w-full rounded-btn border border-brand-border bg-white px-2 py-1.5 text-xs'
            }
          >
            {FONT_WEIGHTS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>

        <div className={compact ? '' : 'flex items-end'}>
          <button
            type="button"
            onClick={() => onChange({ bold: !values.bold })}
            className={
              compact
                ? `nodrag w-full rounded border py-0.5 text-[10px] font-bold ${values.bold ? toggleActiveClass : toggleIdleClass}`
                : `h-8 w-full rounded-btn border text-xs font-bold ${values.bold ? toggleActiveClass : toggleIdleClass}`
            }
          >
            Bold
          </button>
        </div>

        <div className={compact ? '' : 'flex items-end'}>
          <button
            type="button"
            onClick={() => onChange({ italic: !values.italic })}
            className={
              compact
                ? `nodrag w-full rounded border py-0.5 text-[10px] italic ${values.italic ? toggleActiveClass : toggleIdleClass}`
                : `h-8 w-full rounded-btn border text-xs font-semibold italic ${values.italic ? toggleActiveClass : toggleIdleClass}`
            }
          >
            Italic
          </button>
        </div>
      </div>

      <div>
        {!compact ? (
          <label className="mb-1 block text-[11px] font-semibold">Alignment</label>
        ) : null}
        <div className={compact ? 'grid grid-cols-3 gap-1' : 'grid grid-cols-3 gap-1.5'}>
          {ALIGNMENTS.map((align) => {
            const isSelected = values.align === align;
            const alignClass = compact
              ? `nodrag rounded border py-0.5 text-[10px] font-bold uppercase ${isSelected ? toggleActiveClass : toggleIdleClass}`
              : `rounded-btn border py-1.5 text-xs font-bold capitalize ${
                  isSelected
                    ? 'border-brand-petrol bg-brand-petrol text-white'
                    : 'border-brand-border bg-white text-brand-ink hover:bg-brand-mintSoft'
                }`;
            return (
              <button
                key={align}
                type="button"
                onClick={() => onChange({ align })}
                className={alignClass}
              >
                {align}
              </button>
            );
          })}
        </div>
      </div>

      <RangeSliderField
        label="Scale"
        value={values.scale}
        min={0.2}
        max={3.5}
        step={0.05}
        valueDisplay={`${values.scale.toFixed(2)}x`}
        badgeValue={!compact}
        compact={compact}
        onChange={(scale) => onChange({ scale })}
      />

      <div className={compact ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-2 gap-2'}>
        <RangeSliderField
          label="Pos X"
          value={values.positionX}
          min={-45}
          max={45}
          valueDisplay={`${values.positionX}%`}
          compact={compact}
          onChange={(positionX) => onChange({ positionX })}
        />
        <RangeSliderField
          label="Pos Y"
          value={values.positionY}
          min={-45}
          max={45}
          valueDisplay={`${values.positionY}%`}
          compact={compact}
          onChange={(positionY) => onChange({ positionY })}
        />
      </div>

      <div className={compact ? 'border-t border-white/20 pt-1.5 space-y-1.5' : 'border-t border-brand-border pt-2.5 space-y-2'}>
        <div className="flex items-center justify-between gap-2">
          <span
            className={
              compact
                ? 'text-[10px] font-bold text-white/90'
                : 'text-[11px] font-semibold text-brand-ink'
            }
          >
            Background Box
          </span>
          <button
            type="button"
            onClick={() => onChange({ backgroundEnabled: !values.backgroundEnabled })}
            className={
              compact
                ? `nodrag rounded border px-2 py-0.5 text-[10px] font-bold ${
                    values.backgroundEnabled ? toggleActiveClass : toggleIdleClass
                  }`
                : `rounded-btn border px-2.5 py-1 text-[11px] font-bold ${
                    values.backgroundEnabled ? toggleActiveClass : toggleIdleClass
                  }`
            }
          >
            {values.backgroundEnabled ? 'On' : 'Off'}
          </button>
        </div>

        {values.backgroundEnabled ? (
          <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
            <div className={compact ? 'grid grid-cols-2 gap-1.5 items-center' : 'grid grid-cols-2 gap-2 items-end'}>
              <ColorPickerField
                label={compact ? undefined : 'Box Color'}
                title="Background Box Color"
                value={values.backgroundColor}
                compact={compact}
                onChange={(backgroundColor) => onChange({ backgroundColor })}
              />
              <RangeSliderField
                label="Opacity"
                value={values.backgroundOpacity}
                min={0}
                max={100}
                step={5}
                valueDisplay={`${values.backgroundOpacity}%`}
                compact={compact}
                onChange={(backgroundOpacity) => onChange({ backgroundOpacity })}
              />
            </div>

            <RangeSliderField
              label="Box Padding"
              value={values.backgroundPadding}
              min={0}
              max={80}
              step={2}
              valueDisplay={`${values.backgroundPadding}px`}
              badgeValue={!compact}
              compact={compact}
              onChange={(backgroundPadding) => onChange({ backgroundPadding })}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
