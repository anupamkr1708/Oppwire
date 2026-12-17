import type { MediaSettings, MediaView } from '../data/types';

/** The backend takes the media settings as a whole and the app writes them from two places, so requests go one at a time. */
export function mediaSync(get: () => Promise<MediaView>, put: (s: MediaSettings) => Promise<MediaView>) {
  let tail: Promise<unknown> = Promise.resolve();
  const queue = (job: () => Promise<MediaView>) => {
    const run = tail.then(job);
    tail = run.catch(() => {/* empty */});
    return run;
  };
  return {
    read: () => queue(get),
    update: (patch: Partial<MediaSettings>) => queue(async () => {
      const view = await get();
      const next = { ...view.settings, ...patch };
      return JSON.stringify(next) === JSON.stringify(view.settings) ? view : put(next);
    }),
  };
}
