import { cx } from './cx';
import { Kbd } from './Kbd';
import type { TooltipProps } from './types';

export function Tooltip({ content, kbd, side, isOpen: open, children }: TooltipProps) {
  return (
    <span className={cx('ow-tip', open && 'is-open', side === 'bottom' && 'ow-tip--bottom')}>
      {children}
      <span className="ow-tip__bubble" role="tooltip">{content}{kbd ? <Kbd>{kbd}</Kbd> : null}</span>
    </span>
  );
}
