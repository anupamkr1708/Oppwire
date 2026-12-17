import { extractorForHost } from '../extractors/index.js';
import { trace } from '../lib/log.js';
import { SITES, getSettings, getStatus, getToken } from '../lib/settings.js';
import { createAutoScroller } from './autoscroll.js';
import { createOverlay } from './overlay.js';
import { createScanner } from './scanner.js';

const extractor = extractorForHost(location.hostname);
let scanner = null; // content-script-local only; the page can be reloaded at any time
let autoActive = false;
let scroller = null;
let overlay = null;
let autoTarget = 0;
let paired = 'checking…';
const counts = { sent: 0, stored: 0 };

const send = (posts) => {
  // Reloading the extension orphans this script: chrome.runtime calls then throw, so stop scanning.
  if (!chrome.runtime?.id) return scanner?.stop();
  trace('4 sending to service worker', { site: extractor.siteId, posts: posts.length });
  return chrome.runtime.sendMessage({ type: 'posts', posts })
    .then((r) => {
      trace('4 service worker replied', r);
      if (r?.ok) { counts.sent += posts.length; counts.stored += r.added ?? 0; }
      if (scroller && r?.collected != null) scroller.onCollected(r.collected);
    })
    .catch((e) => trace('4 FAILED: service worker did not answer', e?.message ?? e));
};

function ensureScanner() {
  scanner ??= createScanner({
    extractor, send,
    onState: (node, state, info) => overlay?.onState(node, state, info),
    log: (site, s) => trace(`2-3 scanned and parsed (${site})`, `seen=${s.seen} parsed=${s.parsed} failed=${s.failed}`),
  });
}

async function refreshPaired() {
  const [token, status] = await Promise.all([getToken(), getStatus()]);
  paired = !token ? 'not paired' : status.authFailed ? 'rejected, re-pair' : 'paired';
}

function syncOverlay(on) {
  if (on && !overlay) {
    overlay = createOverlay({
      site: extractor.siteId,
      getInfo: () => ({
        paired, sent: counts.sent, stored: counts.stored, stats: scanner?.stats() ?? { seen: 0, parsed: 0, failed: 0 },
        auto: scroller ? { state: scroller.status(), collected: scroller.collected(), target: autoTarget } : { state: 'off' },
      }),
    });
    scanner?.replay();
  } else if (!on && overlay) {
    overlay.destroy();
    overlay = null;
  }
}

async function sync() {
  const settings = await getSettings();
  const enabled = settings.sites[extractor.siteId];
  if ((enabled || autoActive || settings.overlay) && !scanner) ensureScanner();
  else if (!enabled && !autoActive && !settings.overlay && scanner) {
    scanner.stop();
    scanner = null;
  }
  syncOverlay(settings.overlay);
}

// Only the window the scheduler opened gets an auto-scroller; the scheduler answers for that tab id alone.
async function maybeAutoScroll() {
  const { autorun } = await chrome.storage.local.get('autorun');
  if (autorun?.state !== 'running') return;
  const job = await chrome.runtime.sendMessage({ type: 'auto-hello' }).catch(() => null);
  if (!job?.active) return;
  autoActive = true;
  autoTarget = job.target;
  ensureScanner();
  trace('auto-scroll started', { site: extractor.siteId, target: job.target, speed: job.speed });
  scroller = createAutoScroller({
    site: extractor.siteId, target: job.target, speed: job.speed,
    getSeen: () => scanner.stats().seen,
    finish: (reason, collected) => {
      trace('auto-scroll finished', { reason, collected });
      autoActive = false;
      scroller = null;
      chrome.runtime.sendMessage({ type: 'auto-done', reason, collected }).catch(() => {/* empty */});
      sync();
    },
  });
  scroller.onCollected(job.collected ?? 0); // posts found before this tab was recognised as the auto tab already counted
  scroller.start();
}

if (extractor && SITES.includes(extractor.siteId)) {
  trace('1 content script injected', { site: extractor.siteId, url: location.href });
  refreshPaired();
  sync().then(maybeAutoScroll);
  chrome.storage.onChanged.addListener((c) => { if (c.settings) sync(); if (c.token || c.status) refreshPaired(); });
}
