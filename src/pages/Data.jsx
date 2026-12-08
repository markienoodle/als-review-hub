import React from 'react';
import { useSyncStatus } from '../components/SyncBadge.jsx';
import { linkFile, reconnect, unlinkFile, syncSupported, downloadBackup, writeNow } from '../lib/fileSync.js';
import { DataTab } from './Researcher.jsx';

export default function DataPage() {
  const s = useSyncStatus();
  const act = (fn) => async () => { try { await fn(); } catch (e) { if (e.name !== 'AbortError') alert(e.message); } };
  return (
    <>
      <div className="hero"><h1>💾 Data &amp; saving</h1><p>All accounts, exam progress and scores are saved in this browser. You can also push them to a file on your computer.</p></div>
      <div className="card">
        <h2>Save to a file on this computer</h2>
        {!syncSupported ? (
          <>
            <div className="callout warn">This browser cannot save to a file automatically. Use <strong>Chrome</strong> or <strong>Edge</strong> on a computer for automatic saving, or download a backup manually.</div>
            <button className="btn" onClick={downloadBackup}>⬇️ Download backup now</button>
          </>
        ) : (
          <>
            <p>
              Status: {s.state === 'ready' && <span className="pill good">Saving to {s.name}{s.savedAt ? ` · last saved ${new Date(s.savedAt).toLocaleTimeString()}` : ''}</span>}
              {s.state === 'needs-permission' && <span className="pill warn">Permission needed for {s.name}</span>}
              {s.state === 'off' && <span className="pill gray">Not linked</span>}
              {s.state === 'error' && <span className="pill bad">Problem: {s.error}</span>}
            </p>
            <p className="muted">Every time something changes (a login, an answer, a score) the file is updated automatically after a moment.</p>
            <div className="row">
              {(s.state === 'off' || s.state === 'error') && <button className="btn" onClick={act(linkFile)}>📁 Choose a file to save to</button>}
              {s.state === 'needs-permission' && <button className="btn" onClick={act(reconnect)}>Allow saving again</button>}
              {s.state === 'ready' && <button className="btn secondary" onClick={act(writeNow)}>Save now</button>}
              {(s.state === 'ready' || s.state === 'needs-permission') && <button className="btn ghost" onClick={act(unlinkFile)}>Stop saving to this file</button>}
              <button className="btn ghost" onClick={downloadBackup}>⬇️ Download a copy</button>
            </div>
          </>
        )}
      </div>
      <DataTab />
    </>
  );
}
