// Content scripts cannot be ES modules; this classic script loads the module graph.
// The console is the only place a failed load can be reported from a content script, so the error stays.
// eslint-disable-next-line no-console
import(chrome.runtime.getURL('content/runner.js')).catch((e) => console.error('[oppwire] content runner failed to load', e));
