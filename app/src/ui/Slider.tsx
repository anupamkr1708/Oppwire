import { useId } from 'react';
import { useControlled } from './cx';
import type { SliderProps } from './types';

export function Slider({ label, min = 0, max = 100, step, value, defaultValue, onChange, format, hint, isDisabled: disabled }: SliderProps) {
  const id = useId();
  const [v, set] = useControlled(value, defaultValue ?? min);
  const pct = ((v - min) / (max - min)) * 100;
  const shown = format ? format(v) : String(v);
  return (
    <div className="ow-slider">
      <div className="ow-slider__head">
        <label className="ow-slider__label" htmlFor={id}>{label}</label>
        <span className="ow-slider__value">{shown}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step ?? 1} value={v} disabled={disabled} className="ow-slider__input"
        style={{ '--pct': `${pct}%` } as React.CSSProperties} aria-valuetext={shown}
        onChange={(e) => { const n = Number(e.target.value); set(n); onChange?.(n); }} />
      {hint ? <div className="ow-slider__hint">{hint}</div> : null}
    </div>
  );
}
