import { cx, useControlled } from './cx';
import type { SwitchProps } from './types';

export function Switch({ label, isChecked: checked, isDefaultChecked: defaultChecked, onChange, isDisabled: disabled }: SwitchProps) {
  const [on, set] = useControlled(checked, !!defaultChecked);
  const toggle = () => {
    if (disabled) return;
    if (checked == null) set(!on);
    onChange?.(!on);
  };
  return (
    <label className={cx('ow-switch', disabled && 'is-disabled')}>
      <button type="button" role="switch" aria-checked={on ? 'true' : 'false'} disabled={disabled} className="ow-switch__track" onClick={toggle}>
        <span className="ow-switch__thumb" />
      </button>
      {label ? <span className="ow-switch__label">{label}</span> : null}
    </label>
  );
}
