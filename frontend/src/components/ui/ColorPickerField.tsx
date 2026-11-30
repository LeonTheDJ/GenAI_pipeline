export interface ColorPickerFieldProps {
  value: string;
  onChange: (nextColor: string) => void;
  label?: string;
  compact?: boolean;
  title?: string;
}

export function ColorPickerField({
  value,
  onChange,
  label,
  compact = false,
  title,
}: ColorPickerFieldProps) {
  if (compact) {
    return (
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        title={title ?? label ?? 'Select color'}
        className="nodrag h-6 w-full cursor-pointer rounded border border-brand-border bg-white p-0.5"
      />
    );
  }

  return (
    <div>
      {label ? <label className="mb-1 block text-[11px] font-semibold">{label}</label> : null}
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          title={title ?? label ?? 'Select color'}
          className="nodrag h-8 w-10 cursor-pointer rounded border border-brand-border bg-white p-0.5"
        />
        <span className="font-mono text-[11px] text-brand-muted">{value}</span>
      </div>
    </div>
  );
}
