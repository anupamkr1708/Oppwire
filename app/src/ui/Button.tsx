import { cx } from './cx';
import { Icon } from './Icon';
import { Kbd } from './Kbd';
import type { ButtonProps } from './types';

export function Button({ variant = 'secondary', size = 'md', icon, isIconOnly: iconOnly, kbd, children, className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} className={cx('ow-btn', `ow-btn--${variant}`, `ow-btn--${size}`, iconOnly && 'ow-btn--icon', className)}>
      {icon ? <Icon name={icon} size={size === 'sm' ? 14 : 16} /> : null}
      {iconOnly ? null : children}
      {kbd ? <Kbd>{kbd}</Kbd> : null}
    </button>
  );
}
