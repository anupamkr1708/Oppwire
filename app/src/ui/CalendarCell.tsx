import { cx } from './cx';
import type { CalendarCellProps } from './types';

export function CalendarCell({ day, events = [], isToday: today, isSelected: selected, isOutside: outside, maxEvents = 3 }: CalendarCellProps) {
  return (
    <div className={cx('ow-cal', outside && 'is-outside', today && 'is-today', selected && 'is-selected')}>
      <span className="ow-cal__day" aria-label={today ? `Today, ${day}` : undefined}>{day}</span>
      {events.slice(0, maxEvents).map((e, i) => (
        <span key={i} className={`ow-cal__ev ow-cal__ev--${e.category || 'noise'}`} title={`${e.time ? `${e.time} ` : ''}${e.title}`}>
          <span className="ow-cal__dot" aria-hidden="true" />
          {e.time ? <span className="ow-cal__time">{e.time}</span> : null}
          <span className="ow-cal__title">{e.title}</span>
        </span>
      ))}
      {events.length > maxEvents ? <span className="ow-cal__more">{`+${events.length - maxEvents} more`}</span> : null}
    </div>
  );
}
