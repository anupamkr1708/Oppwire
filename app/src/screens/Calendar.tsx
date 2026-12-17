import { useMemo, useState } from 'react';
import { useStore } from '../data/store';
import type { Post } from '../data/types';
import { clockTime, until } from '../lib/time';
import { getSetting, setSetting } from '../lib/settings';
import { AgendaRow, Button, CalendarCell, EmptyState, SegmentedControl, Tooltip } from '../ui';
import { useVisiblePosts } from '../app/hooks';
import { useListIds, useSelection } from '../app/selection';

const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const DAYLONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function Calendar() {
  const { all } = useVisiblePosts();
  const { setFlag } = useStore();
  const sel = useSelection();
  const [view, setView] = useState<string>(() => getSetting('view.calendar', 'month'));
  const [month, setMonth] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });

  const dated = useMemo(() => all.filter((p) => p.deadline).sort((a, b) => Date.parse(a.deadline!) - Date.parse(b.deadline!)), [all]);
  const byDay = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of dated) { const k = key(new Date(p.deadline!)); m.set(k, [...(m.get(k) ?? []), p]); }
    return m;
  }, [dated]);

  // Monday-first grid of whole weeks.
  const first = new Date(month);
  const lead = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: Math.ceil((lead + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - lead + i));
  const todayKey = key(new Date());

  const agenda = dated.filter((p) => (until(p.deadline)?.daysLeft ?? -1) >= 0 || key(new Date(p.deadline!)) === todayKey);
  const days = useMemo(() => {
    const m = new Map<string, { label: string; posts: Post[] }>();
    for (const p of agenda) { const d = new Date(p.deadline!); const k = key(d); const g = m.get(k) ?? { label: DAYLONG.format(d), posts: [] }; g.posts.push(p); m.set(k, g); }
    return [...m.values()];
  }, [agenda]);
  useListIds(view === 'agenda' ? agenda.map((p) => p.id) : []);

  const step = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const pick = (p: Post) => { sel.select(p.id, true); setFlag(p.id, { seen: true }); };

  return (
    <div className="screen">
      <div className="screen__head">
        <h1 className="title-lg">Calendar</h1>
        {view === 'month' ? (
          <div className="rowflex">
            <Tooltip content="Previous month" side="bottom"><Button variant="ghost" size="sm" isIconOnly icon="chevron-left" aria-label="Previous month" onClick={() => step(-1)} /></Tooltip>
            <span className="body-strong" aria-live="polite">{MONTH.format(month)}</span>
            <Tooltip content="Next month" side="bottom"><Button variant="ghost" size="sm" isIconOnly icon="chevron-right" aria-label="Next month" onClick={() => step(1)} /></Tooltip>
            <Button variant="ghost" size="sm" onClick={() => { const n = new Date(); setMonth(new Date(n.getFullYear(), n.getMonth(), 1)); }}>Today</Button>
          </div>
        ) : null}
        <span className="spacer" />
        <SegmentedControl label="Calendar view" size="sm" value={view} onChange={(v) => { setView(v); setSetting('view.calendar', v); }} options={[{ value: 'month', label: 'Month' }, { value: 'agenda', label: 'Agenda' }]} />
      </div>
      {!dated.length ? (
        <EmptyState icon="calendar" title="No dates yet">Posts with a deadline or start time show up here.</EmptyState>
      ) : view === 'month' ? (
        <div className="cal-grid" role="grid" aria-label={MONTH.format(month)}>
          {DOW.map((d) => <div key={d} className="cal-dow overline" role="columnheader">{d}</div>)}
          {cells.map((d) => {
            const posts = byDay.get(key(d)) ?? [];
            return (
              <div key={d.toISOString()} role="gridcell" onClick={() => posts[0] && pick(posts[0])}>
                <CalendarCell day={d.getDate()} isOutside={d.getMonth() !== month.getMonth()} isToday={key(d) === todayKey} isSelected={posts.some((p) => p.id === sel.selectedId)}
                  events={posts.map((p) => ({ title: p.title ?? p.author, category: p.category, time: clockTime(p.deadline!) }))} />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="stack">
          {days.map((g) => (
            <section className="agenda-day" key={g.label} aria-label={g.label}>
              <h2 className="overline">{g.label}</h2>
              {g.posts.map((p) => {
                const d = until(p.deadline);
                return <AgendaRow key={p.id} date={new Date(p.deadline!).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} time={clockTime(p.deadline!)}
                  title={p.title ?? p.summary} category={p.category} source={p.source} location={p.location} daysLeft={d?.daysLeft} hoursLeft={d?.hoursLeft} verb={p.deadlineVerb}
                  isSelected={sel.selectedId === p.id} onSelect={() => pick(p)} />;
              })}
            </section>
          ))}
          {!days.length ? <EmptyState icon="calendar" title="Nothing coming up">Upcoming deadlines and events appear here.</EmptyState> : null}
        </div>
      )}
    </div>
  );
}
