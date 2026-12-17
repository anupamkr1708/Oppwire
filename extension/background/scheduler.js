// Auto-Scroll scheduler. MV3 worker: no globals, all run state lives in chrome.storage.local ("autorun") and every
// step is driven by an event (alarm, tab message, tab close). Runs one platform at a time in a single dedicated
// window. The window is normal-sized and unfocused, not minimized or a background tab: Chrome stops rendering
// hidden pages, which freezes lazy loading and scroll events, so a hidden tab would collect nothing.
import { SITES, getSettings } from '../lib/settings.js';

export const FEEDS = {
  x: 'https://x.com/home',
  instagram: 'https://www.instagram.com/',
  linkedin: 'https://www.linkedin.com/feed/',
  youtube: 'https://www.youtube.com/',
};
export const RUN_ALARM = 'oppwire-auto-run';
export const STARTUP_ALARM = 'oppwire-auto-startup';
export const TIMEOUT_ALARM = 'oppwire-auto-timeout';
const SITE_TIMEOUT_MIN = 10;

const store = () => chrome.storage.local;
export const getRun = async () => (await store().get('autorun')).autorun ?? null;
const setRun = (autorun) => store().set({ autorun });
// Message handlers interleave across awaits; one lock keeps the read-modify-write of the run state atomic.
const locked = (fn) => (globalThis.navigator?.locks ? navigator.locks.request('oppwire-auto', fn) : fn());

/** Opens the next queued platform, or finishes the run. Caller holds the lock. */
async function openNext(run) {
  const site = run.queue.shift();
  if (!site) {
    run.state = 'done'; run.current = null; run.finishedAt = Date.now();
    await setRun(run);
    await chrome.alarms.clear(TIMEOUT_ALARM);
    if (run.windowId != null) await chrome.windows.remove(run.windowId).catch(() => {/* empty */});
    return;
  }
  const { auto } = await getSettings();
  try {
    let tab;
    if (run.windowId == null) {
      const w = await chrome.windows.create({ url: FEEDS[site], focused: false, state: 'normal', width: 1100, height: 900 });
      run.windowId = w.id; tab = w.tabs[0];
    } else {
      tab = await chrome.tabs.create({ windowId: run.windowId, url: FEEDS[site], active: true });
    }
    run.current = { site, tabId: tab.id, collected: 0, target: auto.sites[site].target, speed: auto.speed };
    await setRun(run);
    await chrome.alarms.create(TIMEOUT_ALARM, { delayInMinutes: SITE_TIMEOUT_MIN });
  } catch (e) {
    run.results[site] = { collected: 0, status: 'stopped', reason: `could not open tab: ${e?.message ?? e}` };
    run.current = null;
    await openNext(run);
  }
}

async function endCurrent(run, reason) {
  const cur = run.current;
  if (!cur) return;
  run.results[cur.site] = { collected: cur.collected, status: reason === 'target reached' ? 'done' : 'stopped', reason };
  run.current = null;
  await openNext(run);
  if (run.state !== 'done') chrome.tabs.remove(cur.tabId).catch(() => {/* empty */}); // after the next tab exists, so the window never empties mid-run; a finished run already closed it
}

export const startRun = () => locked(async () => {
  const { auto } = await getSettings();
  const queue = SITES.filter((s) => auto.sites[s].enabled);
  if (!auto.enabled || !queue.length) return { ok: false, error: 'Turn on Auto-Scroll and at least one platform first.' };
  if ((await getRun())?.state === 'running') return { ok: false, error: 'A run is already in progress.' };
  const run = { state: 'running', startedAt: Date.now(), windowId: null, queue, current: null, results: {/* empty */} };
  await openNext(run);
  return { ok: true };
});

export const stopRun = (reason = 'stopped by user') => locked(async () => {
  const run = await getRun();
  if (run?.state !== 'running') return { ok: true };
  await endCurrent({ ...run, queue: [] }, reason).catch(() => {/* empty */}); // empty queue: openNext closes the window
  const after = await getRun();
  await setRun({ ...after, state: 'stopped', reason });
  return { ok: true };
});

/** Answers the content script of the run's current tab; any other tab gets { active: false }. */
export const hello = (tabId) => locked(async () => {
  const cur = (await getRun())?.current;
  return cur && cur.tabId === tabId ? { active: true, target: cur.target, speed: cur.speed, collected: cur.collected } : { active: false };
});

/** Called after the posts of the run's tab are stored; returns the running total of new unique posts. */
export const addCollected = (tabId, added) => locked(async () => {
  const run = await getRun();
  if (run?.current?.tabId !== tabId) return null;
  run.current.collected += added;
  await setRun(run);
  return run.current.collected;
});

export const finishSite = (tabId, reason, collected) => locked(async () => {
  const run = await getRun();
  if (run?.state !== 'running' || run.current?.tabId !== tabId) return;
  run.current.collected = Math.max(run.current.collected, collected ?? 0);
  await endCurrent(run, reason);
});

export const onTimeout = () => locked(async () => {
  const run = await getRun();
  if (run?.state === 'running' && run.current) await endCurrent(run, 'timed out');
});

export const onTabRemoved = (tabId, { isWindowClosing } = {/* empty */}) => {
  getRun().then((run) => {
    if (run?.state !== 'running' || run.current?.tabId !== tabId) return;
    return isWindowClosing ? stopRun('window closed') : finishSite(tabId, 'tab closed');
  });
};

/** Keeps the periodic alarm in step with the settings without resetting its phase on unrelated changes. */
export async function syncAlarms() {
  const { auto } = await getSettings();
  const want = auto.enabled && auto.everyHours > 0 ? auto.everyHours * 60 : 0;
  const have = await chrome.alarms.get(RUN_ALARM);
  if (!want) { if (have) await chrome.alarms.clear(RUN_ALARM); return; }
  if (have?.periodInMinutes !== want) await chrome.alarms.create(RUN_ALARM, { periodInMinutes: want });
}

/** Browser start: a leftover "running" state is from a dead session, then optionally schedule a run. */
export async function onBrowserStart() {
  const run = await getRun();
  if (run?.state === 'running') await setRun({ ...run, state: 'stopped', reason: 'browser restarted', current: null });
  const { auto } = await getSettings();
  if (auto.enabled && auto.onStartup) await chrome.alarms.create(STARTUP_ALARM, { delayInMinutes: 0.5 }); // let the browser settle
}
