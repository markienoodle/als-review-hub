// Per-subject learning journey:  Pretest  →  Lessons + practice  →  Posttest
//  • A subject's lessons/practice unlock once its pretest is done (only if a pretest has been published).
//  • The posttest unlocks once every lesson and practice passage of the subject is finished.
//  • Finished pre/post tests are written to `assessments`, which feeds the research statistics.
import { db } from './db.js';
import { LESSONS } from './content.js';

export const KINDS = [
  { id: 'practice', label: 'Practice module', icon: '📖' },
  { id: 'pretest', label: 'Pretest', icon: '🧭' },
  { id: 'posttest', label: 'Posttest', icon: '🏁' },
];
export const kindOf = (m) => m.kind || 'practice';
export const isAssessment = (m) => ['pretest', 'posttest'].includes(kindOf(m));

export function moduleStats(m, exams) {
  const mine = exams.filter((e) => e.moduleId === m.id);
  const finished = m.passages.filter((p) => mine.some((e) => e.passageId === p.id && e.status === 'submitted'));
  let earned = 0;
  let max = 0;
  for (const p of m.passages) {
    const e = mine.find((x) => x.passageId === p.id && x.status === 'submitted');
    if (e) { earned += e.score; max += e.maxScore; }
  }
  const started = mine.some((e) => e.answered > 0);
  return {
    total: m.passages.length, finished: finished.length, done: finished.length === m.passages.length && m.passages.length > 0,
    started, percent: max ? Math.round((earned / max) * 1000) / 10 : null,
  };
}

export function subjectJourney(subjectId, mods, exams, progress, userId) {
  const mine = exams.filter((e) => e.userId === userId);
  const pub = mods.filter((m) => m.published && m.subject === subjectId);
  const pre = pub.filter((m) => kindOf(m) === 'pretest');
  const post = pub.filter((m) => kindOf(m) === 'posttest');
  const practice = pub.filter((m) => kindOf(m) === 'practice');

  const stat = (m) => ({ m, ...moduleStats(m, mine) });
  const preS = pre.map(stat);
  const postS = post.map(stat);
  const practiceS = practice.map(stat);

  const preRequired = pre.length > 0;
  const preDone = preRequired && preS.every((s) => s.done);
  const contentUnlocked = !preRequired || preDone;

  const lessons = LESSONS.filter((l) => l.subject === subjectId);
  const doneLessons = lessons.filter((l) => progress.some((p) => p.learnerId === userId && p.lessonId === l.id));
  const passageTotal = practiceS.reduce((s, x) => s + x.total, 0);
  const passageDone = practiceS.reduce((s, x) => s + x.finished, 0);
  const contentTotal = lessons.length + passageTotal;
  const contentDone = doneLessons.length + passageDone;
  const contentComplete = contentTotal > 0 && contentDone === contentTotal;

  const postExists = post.length > 0;
  const postUnlocked = postExists && contentUnlocked && contentComplete;
  const postDone = postExists && postS.every((s) => s.done);
  const avg = (arr) => {
    const v = arr.map((s) => s.percent).filter((x) => x !== null);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  };
  return {
    subjectId, pre: preS, post: postS, practice: practiceS, lessons, doneLessons,
    preRequired, preDone, contentUnlocked, contentTotal, contentDone, contentComplete,
    postExists, postUnlocked, postDone, prePercent: avg(preS), postPercent: avg(postS),
  };
}

export async function loadJourney(subjectId, userId) {
  const [mods, exams, progress] = await Promise.all([
    db.modules.toArray(), db.exams.where('userId').equals(userId).toArray(), db.progress.where('learnerId').equals(userId).toArray(),
  ]);
  return subjectJourney(subjectId, mods, exams, progress, userId);
}

/** May this student open this module right now? */
export function canOpen(m, j) {
  const k = kindOf(m);
  if (k === 'pretest') return { ok: true };
  if (!j.contentUnlocked) return { ok: false, why: 'Take the pretest for this subject first.' };
  if (k === 'posttest' && !j.postUnlocked) return { ok: false, why: 'Finish all lessons and practice for this subject to unlock the posttest.' };
  return { ok: true };
}

/** When every passage of a pre/post module is submitted, store the result for the research statistics. */
export async function syncAssessment(userId, mod) {
  if (!isAssessment(mod)) return;
  const exams = await db.exams.where('userId').equals(userId).toArray();
  const s = moduleStats(mod, exams);
  if (!s.done) return;
  const phase = kindOf(mod) === 'pretest' ? 'pre' : 'post';
  const rows = await db.assessments.where('learnerId').equals(userId).filter((a) => a.moduleId === mod.id).toArray();
  const rec = { learnerId: userId, phase, subject: mod.subject, moduleId: mod.id, score: s.percent, date: Date.now(), source: 'in-app' };
  if (rows.length) await db.assessments.update(rows[0].id, rec);
  else await db.assessments.add(rec);
}
