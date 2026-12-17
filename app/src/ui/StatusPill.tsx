import { Icon } from './Icon';
import type { IconName, StatusPillProps } from './types';

const STATUS: Record<StatusPillProps['status'], { label: string; tone: string; icon: IconName; spin?: boolean }> = {
  ok: { label: 'OK', tone: 'ok', icon: 'circle-check' },
  degraded: { label: 'Degraded', tone: 'warn', icon: 'triangle-alert' },
  broken: { label: 'Broken', tone: 'error', icon: 'circle-x' },
  offline: { label: 'Offline', tone: 'error', icon: 'wifi-off' },
  syncing: { label: 'Syncing', tone: 'neutral', icon: 'refresh-cw', spin: true },
  idle: { label: 'Idle', tone: 'neutral', icon: 'radio' },
};

export function StatusPill({ status, children }: StatusPillProps) {
  const s = STATUS[status] ?? STATUS.idle;
  return (
    <span className={`ow-pill ow-pill--${s.tone}`} role="status">
      <Icon name={s.icon} size={13} isSpinning={s.spin} />{children || s.label}
    </span>
  );
}
