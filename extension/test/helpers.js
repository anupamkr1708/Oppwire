import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import 'fake-indexeddb/auto';

export function loadFixture(site, file, url) {
  const html = readFileSync(new URL(`./fixtures/${site}/${file}`, import.meta.url), 'utf8');
  return new JSDOM(html, { url }).window.document;
}

export const loadHtml = (path, url) => new JSDOM(readFileSync(new URL(path, import.meta.url), 'utf8'), { url });

/** In-memory stand-in for chrome.storage.local with the subset the extension uses. */
export function installChrome() {
  const data = {/* empty */};
  const listeners = [];
  globalThis.chrome = {
    storage: {
      local: {
        async get(key) {
          if (typeof key === 'string') return key in data ? { [key]: structuredClone(data[key]) } : {/* empty */};
          return structuredClone(data);
        },
        async set(obj) { Object.assign(data, structuredClone(obj)); },
        async remove(key) { delete data[key]; },
      },
      onChanged: { addListener: (f) => listeners.push(f) },
    },
  };
  return data;
}

export async function resetIndexedDb() {
  await new Promise((res) => { const r = indexedDB.deleteDatabase('oppwire'); r.onsuccess = r.onerror = r.onblocked = () => res(); });
}

export const mkPost = (i, extra = {/* empty */}) => ({ source: 'x', native_id: String(i), text: `t${i}`, extractor_version: '1', ...extra });
export const jsonRes = (status, body = {/* empty */}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
