// What the user said about posts, kept until the backend has it. Persisted, so clicks made while it is down are not lost.
import type { PostFlags } from '../data/types';
import type { Category } from '../ui';

export interface FeedbackPatch { saved?: boolean; done?: boolean; dismissed?: boolean; category?: Category | null }
export type Outbox = Record<string, FeedbackPatch>;

const JUDGEMENTS = ['saved', 'done', 'dismissed'] as const;

/** The part of a flag change the backend learns from: not seen, not notes. */
export function judgement(flags: PostFlags): FeedbackPatch {
  return Object.fromEntries(JUDGEMENTS.filter((k) => flags[k] !== undefined).map((k) => [k, flags[k]]));
}

/** Flags set before the backend could be told. Only true ones: false is what it already assumes. */
export function pastFeedback(all: Record<string, PostFlags>): [string, FeedbackPatch][] {
  return Object.entries(all)
    .map(([id, f]): [string, FeedbackPatch] => [id, Object.fromEntries(JUDGEMENTS.filter((k) => f[k]).map((k) => [k, true]))])
    .filter(([, patch]) => Object.keys(patch).length > 0);
}

export function feedbackSync(box: { load(): Outbox; save(o: Outbox): void }, send: (id: string, p: FeedbackPatch) => Promise<unknown>) {
  let tail: Promise<unknown> = Promise.resolve();
  const drain = async () => {
    let sent = false;
    for (const id of Object.keys(box.load())) {
      const patch = box.load()[id];
      try {
        await send(id, patch);
        sent = true;
      } catch (e) {
        const status = (e as { status?: number }).status ?? 0;
        // A refused entry would block the queue for good. Anything else is the backend being away.
        if (status < 400 || status >= 500 || status === 401) break;
      }
      const now = { ...box.load() };
      if (JSON.stringify(now[id]) === JSON.stringify(patch)) {
        delete now[id]; // otherwise it changed while being sent, and goes again next time
        box.save(now);
      }
    }
    return sent;
  };
  return {
    add(id: string, patch: FeedbackPatch) {
      const now = box.load();
      box.save({ ...now, [id]: { ...now[id], ...patch } });
    },
    /** One at a time. True when something was sent. */
    flush(): Promise<boolean> {
      const run = tail.then(drain);
      tail = run.catch(() => {/* empty */});
      return run;
    },
  };
}
