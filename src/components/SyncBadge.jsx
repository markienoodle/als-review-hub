import React, { useEffect, useState } from 'react';
import { linkFile, reconnect, unlinkFile, onSyncStatus, syncSupported, downloadBackup } from '../lib/fileSync.js';

export function useSyncStatus() {
  const [s, setS] = useState({ state: 'off' });
  useEffect(() => onSyncStatus(setS), []);
  return s;
}

/** Small header badge showing whether progress is being saved to the user's local file. */
export default function SyncBadge() {
  const s = useSyncStatus();
  const [busy, setBusy] = useState(false);

  async function act() {
    setBusy(true);
    try {
      if (s.state === 'unsupported') await downloadBackup();
      else if (s.state === 'needs-permission') await reconnect();
      else if (s.state === 'off' || s.state === 'error') await linkFile();
      else if (s.state === 'ready') location.hash = '/data';
    } catch (e) {
      if (e.name !== 'AbortError') alert(e.message);
    } finally {
      setBusy(false);
    }
  }

  const map = {
    ready: ['sync ok', `💾 Saved to ${s.name}`],
    'needs-permission': ['sync warn', '💾 Reconnect file'],
    off: ['sync', '💾 Link a file'],
    error: ['sync warn', '💾 Save problem'],
    unsupported: ['sync', '💾 Download backup'],
  };
  const [cls, label] = map[s.state] || map.off;
  return (
    <button className={cls} onClick={act} disabled={busy} title="Your progress is saved in this browser. Link a file to also push it to a file on your computer.">
      {label}
    </button>
  );
}

export { syncSupported, unlinkFile };
