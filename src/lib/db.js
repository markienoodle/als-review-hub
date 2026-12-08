import Dexie from 'dexie';

// Local-only database (IndexedDB in the browser). No server, no network.
export const db = new Dexie('EmpoweringALSReviewHub');

db.version(1).stores({
  learners: '++id, code, createdAt, consent',
  usageLogs: '++id, learnerId, type, subject, at',
  attempts: '++id, learnerId, subject, questionId, at',
  progress: '++id, [learnerId+lessonId], learnerId, lessonId, subject',
  assessments: '++id, learnerId, phase, subject',
  surveys: '++id, learnerId, at',
  qualitative: '++id, learnerId, theme, at',
  pilot: '++id, instrument, at',
  settings: 'key',
});

// v2: accounts (student/uploader), uploaded modules, and saved exam progress/scores
db.version(2).stores({
  learners: null, // replaced by users
  users: '++id, &username, role, createdAt',
  modules: '++id, subject, published, createdAt',
  exams: '++id, [userId+moduleId], [userId+moduleId+passageId], userId, moduleId, status, updatedAt',
});

export async function getSetting(key, fallback) {
  const row = await db.settings.get(key);
  return row ? row.value : fallback;
}

export const setSetting = (key, value) => db.settings.put({ key, value });

export async function logEvent(learnerId, type, subject = null, meta = {}) {
  if (!learnerId) return;
  await db.usageLogs.add({ learnerId, type, subject, meta, at: Date.now() });
}

const LOCAL_ONLY_SETTINGS = new Set(['syncHandle']);

export async function exportAll() {
  const out = {};
  for (const t of db.tables) {
    let rows = await t.toArray();
    if (t.name === 'settings') rows = rows.filter((r) => !LOCAL_ONLY_SETTINGS.has(r.key));
    out[t.name] = rows;
  }
  return out;
}

export async function importAll(data) {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      if (!data[t.name]) continue;
      if (t.name === 'settings') {
        const keep = (await t.toArray()).filter((r) => LOCAL_ONLY_SETTINGS.has(r.key));
        await t.clear();
        await t.bulkPut([...data[t.name], ...keep]);
      } else {
        await t.clear();
        await t.bulkPut(data[t.name]);
      }
    }
  });
}

export async function wipeAll() {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) if (t.name !== 'settings') await t.clear();
  });
}
