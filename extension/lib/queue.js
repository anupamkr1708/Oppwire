import { done, req, withDb } from './idb.js';
import { trace } from './log.js';
import { authHeaders } from './pairing.js';
import { getSettings, getStatus, getToken, setStatus } from './settings.js';

export const SEEN_CAP = 20_000;
export const QUEUE_CAP = 10_000; // shortcut: oldest queued posts are dropped past this, raise if backends stay offline for weeks
export const BATCH = 200;
export const FLUSH_THRESHOLD = 50;
const BACKOFF_BASE_MS = 30_000;
const BACKOFF_MAX_MS = 15 * 60_000;

// The extractor version is part of the key: bumping it after a selector fix lets already-seen posts flow again.
export const seenKey = (p) => `${p.source}:${p.native_id}:${p.extractor_version}`;
// A player can load after the post was first scanned: finding it then has to get the post through once more.
const videoKey = (p) => (p.media?.some((m) => m.type === 'video') ? `${seenKey(p)}:video` : null);

export async function enqueue(posts, { now = Date.now, seenCap = SEEN_CAP, queueCap = QUEUE_CAP } = {/* empty */}) {
  return withDb(async (db) => {
    const tx = db.transaction(['queue', 'seen'], 'readwrite');
    const queue = tx.objectStore('queue');
    const seen = tx.objectStore('seen');
    let added = 0;
    for (const p of posts) {
      const video = videoKey(p);
      if (await req(seen.get(video ?? seenKey(p)))) continue;
      seen.put({ key: seenKey(p), ts: now() });
      if (video) seen.put({ key: video, ts: now() });
      queue.add(p);
      added++;
    }
    await trim(queue, queueCap, 0);
    await trim(seen.index('ts'), seenCap, Math.ceil(seenCap * 0.05)); // hysteresis: evict in chunks, not on every insert
    await done(tx);
    return added;
  });
}

async function trim(source, cap, slack) {
  const n = await req(source.count());
  if (n <= cap + slack) return;
  let excess = n - cap;
  await new Promise((resolve, reject) => {
    const c = source.openCursor();
    c.onerror = () => reject(c.error);
    c.onsuccess = () => {
      const cur = c.result;
      if (!cur || excess-- <= 0) return resolve();
      cur.delete();
      cur.continue();
    };
  });
}

export const queuedCount = () => withDb((db) => req(db.transaction('queue').objectStore('queue').count()));

async function peek(limit) {
  return withDb(async (db) => {
    const store = db.transaction('queue').objectStore('queue');
    const [keys, values] = await Promise.all([req(store.getAllKeys(null, limit)), req(store.getAll(null, limit))]);
    return keys.map((key, i) => ({ key, post: values[i] }));
  });
}

async function remove(keys) {
  return withDb(async (db) => {
    const tx = db.transaction('queue', 'readwrite');
    keys.forEach((k) => tx.objectStore('queue').delete(k));
    await done(tx);
  });
}

export const backoffDelay = (failures) => Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, failures - 1));

async function withLock(fn) {
  const locks = globalThis.navigator?.locks;
  if (!locks) return fn();
  return locks.request('oppwire-flush', { ifAvailable: true }, (lock) => (lock ? fn() : { sent: 0, reason: 'busy' }));
}

/**
 * Sends queued posts. Safe to call from alarm, enqueue threshold and the popup at once (Web Lock).
 * `force` skips the backoff window (used by the "flush now" button).
 */
export async function flush({ fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now, force = false } = {/* empty */}) {
  return withLock(async () => {
    const token = await getToken();
    if (!token) return { sent: 0, reason: 'unpaired' };
    const status = await getStatus();
    if (!force && status.backoffUntil > now()) return { sent: 0, reason: 'backoff' };
    const { port } = await getSettings();
    const base = `http://127.0.0.1:${port}`;
    const headers = await authHeaders();

    const fail = async (error, backend) => {
      const failures = status.failures + 1;
      await setStatus({ backend, failures, lastError: error, backoffUntil: now() + backoffDelay(failures) });
      return { sent, dropped, reason: error };
    };
    // Only flag the pairing that made the request: a re-pair that finished meanwhile must not be marked rejected.
    const rejected = async (lastError) => {
      if (await getToken() === token) await setStatus({ backend: 'ok', authFailed: true, lastError });
      return { sent, reason: 'auth' };
    };
    const post = (posts) => fetchImpl(`${base}/ingest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ posts }),
    });

    let sent = 0;
    let dropped = 0;
    try {
      for (;;) {
        const rows = await peek(BATCH);
        if (rows.length === 0) {
          const r = await fetchImpl(`${base}/ping`, { method: 'POST', headers }); // idle: heartbeat, so the app shows us online
          if (r.status === 401) return await rejected('pairing removed: re-pair');
          if (!r.ok) return await fail(`ping ${r.status}`, 'error');
          break;
        }
        const res = await post(rows.map((r) => r.post));
        trace('7 backend /ingest', { posts: rows.length, status: res.status });
        if (res.status === 401) return await rejected('token rejected: re-pair');
        if (res.status === 422 && rows.length > 1) {
          // One bad post would otherwise block the queue forever: isolate it.
          for (const row of rows) {
            const one = await post([row.post]);
            if (one.status === 401) return await rejected('token rejected: re-pair');
            if (one.status === 422) dropped++;
            else if (!one.ok) return await fail(`ingest ${one.status}`, 'error');
            else sent++;
            await remove([row.key]);
          }
          continue;
        }
        if (res.status === 422) { dropped++; await remove([rows[0].key]); continue; }
        if (!res.ok) return await fail(`ingest ${res.status}`, 'error');
        await remove(rows.map((r) => r.key));
        sent += rows.length;
      }
    } catch (e) {
      return await fail(e?.message ?? 'network error', 'down');
    }
    await setStatus({ backend: 'ok', failures: 0, backoffUntil: 0, lastError: null, authFailed: false, lastFlushAt: now() });
    return { sent, dropped, reason: 'ok' };
  });
}
