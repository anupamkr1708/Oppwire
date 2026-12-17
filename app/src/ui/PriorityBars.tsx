import { cx } from './cx';
import type { PriorityBarsProps } from './types';

export function PriorityBars({ value, isValueShown: showValue }: PriorityBarsProps) {
  const v = Math.max(0, Math.min(5, value || 0));
  const label = `Priority ${v} of 5`;
  return (
    <span className="ow-prio" role="img" aria-label={label} title={label}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={cx('ow-prio__bar', i <= v && 'is-on')} />)}
      {showValue ? <span className="ow-prio__num">{`P${v}`}</span> : null}
    </span>
  );
}
