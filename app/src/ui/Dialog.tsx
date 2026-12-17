import { useEffect, useRef } from 'react';
import { Button } from './Button';
import { cx } from './cx';
import type { DialogProps } from './types';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function Dialog({ title, description, children, footer, size, onClose, isContained: contained }: DialogProps) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  // Modal behaviour: focus moves in, Tab stays inside, Esc closes, focus returns to the opener.
  useEffect(() => {
    if (contained) return;
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current?.(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hasAttribute('disabled'));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); opener?.focus?.(); };
  }, [contained]);

  return (
    <div className={cx('ow-backdrop', contained && 'ow-backdrop--contained')}>
      <div ref={box} className={cx('ow-dialog', size === 'sm' && 'ow-dialog--sm')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="ow-dialog__head">
          <div><div className="ow-dialog__title">{title}</div>{description ? <div className="ow-dialog__desc">{description}</div> : null}</div>
          <Button variant="ghost" size="sm" isIconOnly icon="x" aria-label="Close (esc)" onClick={onClose} />
        </div>
        <div className="ow-dialog__body">{children}</div>
        {footer ? <div className="ow-dialog__foot">{footer}</div> : null}
      </div>
    </div>
  );
}
