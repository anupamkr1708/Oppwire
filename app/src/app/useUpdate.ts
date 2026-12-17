import { invoke } from '@tauri-apps/api/core';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { useEffect, useState } from 'react';
import * as backend from '../data/backend';
import { installUpdate } from '../lib/update';

/** A newer release, offered once per start. Nothing is installed without a click. */
export function useUpdate() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    // Offline, `tauri dev` and builds without an update key all reject here: no banner.
    if (backend.inTauri()) check().then(setUpdate).catch(() => {/* empty */});
  }, []);
  const install = () => {
    if (!update || busy) return;
    setBusy(true);
    setError(null);
    installUpdate(update, {
      stop: () => invoke('stop_backend'),
      start: async () => { await invoke('start_backend'); await backend.connect(); },
    }).then(relaunch).catch((e) => { setError(String(e)); setBusy(false); });
  };
  return { version: update?.version ?? null, busy, error, install, later: () => setUpdate(null) };
}
