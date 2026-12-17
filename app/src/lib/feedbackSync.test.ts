import assert from 'node:assert/strict';
import { test } from 'node:test';
import { feedbackSync, pastFeedback, type Outbox } from './feedbackSync.ts';

const box = () => { let v: Outbox = {/* empty */}; return { load: () => v, save: (n: Outbox) => { v = n; } }; };
const fail = (status?: number) => async () => { throw Object.assign(new Error('no'), { status }); };

test('merges patches for one post and sends once', async () => {
  const b = box(), sent: unknown[] = [];
  const s = feedbackSync(b, async (id, p) => { sent.push([id, p]); });
  s.add('a', { saved: true }); s.add('a', { done: true });
  assert.equal(await s.flush(), true);
  assert.deepEqual(sent, [['a', { saved: true, done: true }]]);
  assert.deepEqual(b.load(), {/* empty */});
});

test('keeps the patch while the backend is down', async () => {
  const b = box(), s = feedbackSync(b, fail());
  s.add('a', { dismissed: true });
  assert.equal(await s.flush(), false);
  assert.deepEqual(b.load(), { a: { dismissed: true } });
});

test('drops a post the backend does not have and carries on', async () => {
  const b = box(), sent: string[] = [];
  const s = feedbackSync(b, async (id) => { if (id === 'gone') await fail(404)(); sent.push(id); });
  s.add('gone', { saved: true }); s.add('b', { saved: true });
  await s.flush();
  assert.deepEqual(sent, ['b']);
  assert.deepEqual(b.load(), {/* empty */});
});

test('a change made while sending is not lost', async () => {
  const b = box(), sent: unknown[] = [];
  const s = feedbackSync(b, async (_, p) => { sent.push(p); if (sent.length === 1) s.add('a', { dismissed: false }); });
  s.add('a', { dismissed: true });
  await s.flush(); await s.flush();
  assert.deepEqual(sent, [{ dismissed: true }, { dismissed: false }]);
  assert.deepEqual(b.load(), {/* empty */});
});

test('past clicks are queued once: only what was saved, done or dismissed', () => {
  assert.deepEqual(pastFeedback({ a: { saved: true, seen: true }, b: { seen: true, notes: 'x' }, c: { dismissed: false, done: true } }), [['a', { saved: true }], ['c', { done: true }]]);
});
