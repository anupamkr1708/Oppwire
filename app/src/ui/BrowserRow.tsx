import { useState } from 'react';
import { Button } from './Button';
import { cx } from './cx';
import { Icon } from './Icon';
import { StatusPill } from './StatusPill';
import type { BrowserRowProps } from './types';

export function BrowserRow({ name, meta, isOnline: online, lastSeen, isCurrent: current, icon, onRevoke, isDefaultConfirming: defaultConfirming }: BrowserRowProps) {
  const [confirm, setConfirm] = useState(!!defaultConfirming);
  return (
    <div className={cx('ow-brow', current && 'is-current')}>
      <span className="ow-brow__icon"><Icon name={icon ?? 'globe'} size={16} /></span>
      <div className="ow-brow__body">
        <span className="ow-brow__name">{name}{current ? <span className="ow-brow__badge">this device</span> : null}</span>
        <span className="ow-brow__meta">{meta}</span>
      </div>
      <span className="ow-brow__seen">{online ? <StatusPill status="ok">Online</StatusPill> : `seen ${lastSeen}`}</span>
      {confirm ? (
        <span className="ow-brow__confirm">
          {`Unpair ${name}?`}
          <Button variant="danger" size="sm" onClick={onRevoke}>Unpair</Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>Cancel</Button>
        </span>
      ) : <Button variant="ghost" size="sm" onClick={() => setConfirm(true)}>Unpair</Button>}
    </div>
  );
}
