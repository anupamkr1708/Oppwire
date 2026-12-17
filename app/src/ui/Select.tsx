import { useEffect, useRef, useState } from 'react';
import { cx, useControlled } from './cx';
import { Icon } from './Icon';
import type { SelectProps } from './types';

export function Select({ label, options, isMultiple: multiple, selected, defaultSelected, onChange, valueLabel, icon, isDefaultOpen: defaultOpen }: SelectProps) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [sel, setSel] = useControlled<string[]>(selected, defaultSelected ?? []);
  const root = useRef<HTMLDivElement>(null);

  // Close on outside click and Esc (the reference leaves the menu open).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey, true); };
  }, [open]);

  const pick = (v: string) => {
    const next = multiple ? (sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v]) : [v];
    setSel(next);
    onChange?.(next);
    if (!multiple) setOpen(false);
  };
  const names = options.filter((o) => sel.includes(o.value)).map((o) => o.label);
  const summary = valueLabel || (names.length === 0 ? null : names.length <= 2 ? names.join(', ') : `${names.length} selected`);
  return (
    <div className="ow-select" ref={root}>
      <button type="button" className={cx('ow-select__btn', !!summary && 'is-active')} aria-haspopup="listbox" aria-expanded={open ? 'true' : 'false'} onClick={() => setOpen(!open)}>
        {icon ? <Icon name={icon} size={14} /> : null}
        <span className="ow-select__label">{label}</span>
        {summary ? <span className="ow-select__value">{summary}</span> : null}
        <Icon name="chevron-down" size={14} />
      </button>
      {open ? (
        <div className="ow-menu" role="listbox" aria-multiselectable={multiple ? 'true' : undefined} aria-label={label}>
          {options.map((o) => {
            const on = sel.includes(o.value);
            return (
              <div key={o.value} role="option" aria-selected={on ? 'true' : 'false'} tabIndex={0} className={cx('ow-menu__item', on && 'is-selected')} onClick={() => pick(o.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(o.value); } }}>
                <span className="ow-menu__check">{on ? <Icon name="check" size={14} /> : null}</span>
                {o.leading ?? null}
                <span className="ow-menu__label">{o.label}</span>
                {o.meta != null ? <span className="ow-menu__meta">{o.meta}</span> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
