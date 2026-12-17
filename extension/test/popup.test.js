import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installChrome, loadHtml } from './helpers.js';

test('popup builds and renders the auto-scroll rows, including last-run results', async () => {
  const data = installChrome();
  data.autorun = { state: 'done', results: { x: { status: 'done', collected: 3 } } };
  chrome.runtime = { sendMessage: async () => ({/* empty */}) };
  const { window } = loadHtml('../popup/popup.html', 'chrome-extension://test/popup/popup.html');
  globalThis.document = window.document;
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.fetch = async () => { throw new Error('offline'); };
  globalThis.setInterval = () => 0;

  await import('../popup/popup.js');
  const status = () => window.document.getElementById('auto-status').textContent;
  for (let i = 0; i < 100 && !status(); i++) await new Promise((r) => setTimeout(r, 10));

  assert.equal(window.document.querySelectorAll('#auto-sites .auto-site').length, 4);
  assert.match(status(), /X3 collected, done/);
});
