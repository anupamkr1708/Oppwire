import { cx, useControlled } from './cx';
import { Icon } from './Icon';
import type { FilterChipProps } from './types';

export function FilterChip({ children, icon, isPressed: pressed, isDefaultPressed: defaultPressed, onChange }: FilterChipProps) {
  const [on, set] = useControlled(pressed, !!defaultPressed);
  return (
    <button type="button" aria-pressed={on ? 'true' : 'false'} className={cx('ow-fchip', on && 'is-on')} onClick={() => { set(!on); onChange?.(!on); }}>
      {icon ? <Icon name={icon} size={14} /> : null}{children}
    </button>
  );
}
