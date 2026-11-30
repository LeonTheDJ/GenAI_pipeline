import { useEffect, useRef, useState } from 'react';

export interface ColorPickerFieldProps {
  value: string;
  onChange: (nextColor: string) => void;
  label?: string;
  compact?: boolean;
  title?: string;
  /** Minimum interval (ms) between upstream onChange emissions while dragging. */
  throttleMs?: number;
}

const DEFAULT_THROTTLE_MS = 150;

export function ColorPickerField({
  value,
  onChange,
  label,
  compact = false,
  title,
  throttleMs = DEFAULT_THROTTLE_MS,
}: ColorPickerFieldProps) {
  const [localColor, setLocalColor] = useState(value);
  const lastEmitTimeRef = useRef(0);
  const pendingColorRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    setLocalColor(value);
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  function flushPending(): void {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingColorRef.current;
    if (pending !== null) {
      pendingColorRef.current = null;
      lastEmitTimeRef.current = Date.now();
      onChangeRef.current(pending);
    }
  }

  function handleChange(nextColor: string): void {
    setLocalColor(nextColor);

    const now = Date.now();
    const elapsed = now - lastEmitTimeRef.current;
    if (elapsed >= throttleMs) {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingColorRef.current = null;
      lastEmitTimeRef.current = now;
      onChangeRef.current(nextColor);
      return;
    }

    pendingColorRef.current = nextColor;
    if (timerRef.current === null) {
      timerRef.current = setTimeout(() => {
        flushPending();
      }, throttleMs - elapsed);
    }
  }

  const inputElement = (
    <input
      type="color"
      value={localColor}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={flushPending}
      title={title ?? label ?? 'Select color'}
      className={
        compact
          ? 'nodrag h-6 w-full cursor-pointer rounded border border-brand-border bg-white p-0.5'
          : 'nodrag h-8 w-10 cursor-pointer rounded border border-brand-border bg-white p-0.5'
      }
    />
  );

  if (compact) {
    return inputElement;
  }

  return (
    <div>
      {label ? <label className="mb-1 block text-[11px] font-semibold">{label}</label> : null}
      <div className="flex items-center gap-1.5">
        {inputElement}
        <span className="font-mono text-[11px] text-brand-muted">{localColor}</span>
      </div>
    </div>
  );
}
