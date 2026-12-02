import type { ColorCorrectParams } from '../../types/studio';
import { RangeSliderField } from '../ui/RangeSliderField';

interface ColorCorrectSlidersProps {
  values: ColorCorrectParams;
  compact?: boolean;
  onChange: (patch: Partial<ColorCorrectParams>) => void;
}

export function ColorCorrectSliders({
  values,
  compact = false,
  onChange,
}: ColorCorrectSlidersProps) {
  const hueDisplay =
    !compact && values.hue > 0 ? `+${values.hue}°` : `${values.hue}°`;

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
      <RangeSliderField
        label="Hue"
        value={values.hue}
        min={-180}
        max={180}
        valueDisplay={hueDisplay}
        badgeValue={!compact}
        compact={compact}
        onChange={(hue) => onChange({ hue })}
      />
      <RangeSliderField
        label="Saturation"
        value={values.saturation}
        min={0}
        max={200}
        valueDisplay={`${values.saturation}%`}
        badgeValue={!compact}
        compact={compact}
        onChange={(saturation) => onChange({ saturation })}
      />
      <RangeSliderField
        label="Brightness"
        value={values.brightness}
        min={0}
        max={200}
        valueDisplay={`${values.brightness}%`}
        badgeValue={!compact}
        compact={compact}
        onChange={(brightness) => onChange({ brightness })}
      />
      <RangeSliderField
        label="Contrast"
        value={values.contrast}
        min={0}
        max={200}
        valueDisplay={`${values.contrast}%`}
        badgeValue={!compact}
        compact={compact}
        onChange={(contrast) => onChange({ contrast })}
      />
    </div>
  );
}
