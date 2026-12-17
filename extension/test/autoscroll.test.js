import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { SPEED_PROFILES, createAutoScroller, detectBlock } from '../content/autoscroll.js';

const page = (html = '', url = 'https://x.com/home') => {
  const { window } = new JSDOM(`<body>${html}</body>`, { url, pretendToBeVisual: true });
  return window;
};

function harness({ html, url, site = 'x', target = 5, seenPerStep = 1, ...o } = {/* empty */}) {
  const w = page(html, url);
  const calls = { scroll: [], finish: null };
  const listeners = [];
  let seen = 0; let steps = 0;
  const win = Object.assign(Object.create(w), {
    location: w.location, innerHeight: 1000,
    addEventListener: (_n, f) => listeners.push(f), removeEventListener: () => {/* empty */},
    scrollBy: (a) => { calls.scroll.push(a.top); steps++; seen += seenPerStep; },
  });
  const sc = createAutoScroller({
    site, target, win, doc: w.document, getSeen: () => seen, sleep: () => new Promise((r) => setImmediate(r)), rand: () => 0.5,
    finish: (reason, collected) => { calls.finish = { reason, collected }; }, ...o,
  });
  return { sc, w, calls, steps: () => steps, emit: (e) => listeners.forEach((f) => f(e)) };
}
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };

test('scrolls in human-sized steps (under one viewport) and stops once the target is reached', async () => {
  const h = harness({ target: 3 });
  h.sc.start();
  await settle();
  h.sc.onCollected(3);
  await settle(); await settle();
  assert.equal(h.calls.finish.reason, 'target reached');
  assert.equal(h.calls.finish.collected, 3);
  assert.ok(h.calls.scroll.every((px) => px > 0 && px < 1000));
});

test('stops when no new content arrives for several steps', async () => {
  const h = harness({ seenPerStep: 0, maxStalls: 3 });
  h.sc.start();
  for (let i = 0; i < 10; i++) await settle();
  assert.match(h.calls.finish.reason, /end of feed/);
});

test('stops at the step limit even if content keeps coming', async () => {
  const h = harness({ maxSteps: 4 });
  h.sc.start();
  for (let i = 0; i < 12; i++) await settle();
  assert.match(h.calls.finish.reason, /step limit/);
  assert.equal(h.steps(), 4);
});

test('stops, and never scrolls, on a login wall or a captcha', async () => {
  const login = harness({ url: 'https://www.linkedin.com/authwall?x=1', site: 'linkedin' });
  login.sc.start(); await settle();
  assert.equal(login.calls.finish.reason, 'logged out');
  assert.equal(login.steps(), 0);
  const captcha = harness({ html: '<iframe src="https://www.google.com/recaptcha/api2/anchor"></iframe>' });
  captcha.sc.start(); await settle();
  assert.match(captcha.calls.finish.reason, /captcha/);
});

test('pauses while a trusted user event is recent, ignores synthetic ones', async () => {
  let t = 0;
  const h = harness({ now: () => t, userIdleMs: 15_000 });
  h.emit({ isTrusted: false }); // a script-made event is ignored
  h.emit({ isTrusted: true });
  h.sc.start();
  for (let i = 0; i < 3; i++) await settle();
  assert.equal(h.steps(), 0, 'paused right after the person interacted');
  t = 20_000; // idle long enough
  for (let i = 0; i < 3; i++) await settle();
  assert.ok(h.steps() > 0, 'resumed');
});

test('a hidden page is waited on, not counted as the end of the feed', async () => {
  const h = harness({ seenPerStep: 0 });
  Object.defineProperty(h.w.document, 'hidden', { value: true });
  h.sc.start();
  for (let i = 0; i < 12; i++) await settle();
  assert.equal(h.calls.finish, null);
  assert.equal(h.steps(), 0);
  h.sc.stop('test over');
});

test('detectBlock is quiet on a normal feed and speed profiles stay under one viewport', () => {
  assert.equal(detectBlock('x', page().location, page().document), null);
  for (const p of Object.values(SPEED_PROFILES)) assert.ok(p.step[1] < 1);
});
