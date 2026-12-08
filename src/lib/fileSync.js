import { db, exportAll, getSetting, setSetting } from './db.js';

// Pushes the whole local database (accounts + exam progress + scores) to a JSON file on the
// user's computer using the File System Access API (Chrome / Edge / Opera on desktop).
// Where that API is missing (Firefox, Safari, most phones) use the manual download instead.

export const syncSupported = typeof window !== 'undefined' && 'showSaveFilePicker' in window;

let handle = null;
let timer = null;
let hooked = false;
let status = { state: syncSupported ? 'off' : 'unsupported', name: '', savedAt: null, error: null };
const listeners = new Set();

const emit = () => listeners.forEach((f) => f({ ...status }));
export function onSyncStatus(fn) {
  listeners.add(fn);
  fn({ ...status });
  return () => listeners.delete(fn);
}

const payload = async () => JSON.stringify({ app: 'empowering-als-review-hub', version: 2, savedAt: new Date().toISOString(), data: await exportAll() }, null, 1);

export async function writeNow() {
  if (!handle) return;
  try {
    const w = await handle.createWritable();
    await w.write(await payload());
    await w.close();
    status = { ...status, state: 'ready', savedAt: Date.now(), error: null };
  } catch (e) {
    status = { ...status, state: 'error', error: e.message };
  }
  emit();
}

export function scheduleWrite() {
  if (!handle || status.state === 'needs-permission' || status.state === 'off') return;
  clearTimeout(timer);
  timer = setTimeout(writeNow, 1200);
}

function installHooks() {
  if (hooked) return;
  hooked = true;
  for (const t of db.tables) {
    if (t.name === 'settings') continue;
    t.hook('creating', () => { scheduleWrite(); });
    t.hook('updating', () => { scheduleWrite(); });
    t.hook('deleting', () => { scheduleWrite(); });
  }
}

export async function initSync() {
  installHooks();
  if (!syncSupported) return emit();
  const h = await getSetting('syncHandle', null);
  if (h) {
    handle = h;
    let perm = 'prompt';
    try { perm = await h.queryPermission({ mode: 'readwrite' }); } catch { /* ignore */ }
    status = { ...status, name: h.name, state: perm === 'granted' ? 'ready' : 'needs-permission' };
  }
  emit();
}

export async function linkFile() {
  handle = await window.showSaveFilePicker({
    suggestedName: 'als-hub-data.json',
    types: [{ description: 'ALS Hub data file', accept: { 'application/json': ['.json'] } }],
  });
  await setSetting('syncHandle', handle);
  status = { ...status, name: handle.name, state: 'ready', error: null };
  await writeNow();
}

export async function reconnect() {
  if (!handle) return;
  const perm = await handle.requestPermission({ mode: 'readwrite' });
  if (perm === 'granted') { status = { ...status, state: 'ready' }; await writeNow(); }
}

export async function unlinkFile() {
  handle = null;
  await db.settings.delete('syncHandle');
  status = { ...status, state: 'off', name: '' };
  emit();
}

export async function downloadBackup(name = 'als-hub-data.json') {
  const url = URL.createObjectURL(new Blob([await payload()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Accepts the file written by this app (or a bare export) and returns the table map. */
export function parseBackup(text) {
  const j = JSON.parse(text);
  return j && j.data ? j.data : j;
}
