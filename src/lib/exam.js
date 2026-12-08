// Exam attempts: start/resume, autosave progress, grade, and score. Everything is stored in the
// local database (and mirrored to the linked data file by fileSync).
import { db } from './db.js';
import { gradeEssay } from './essay.js';

export const pointsOf = (q) => q.points ?? (q.type === 'essay' ? 5 : 1);
export const maxScore = (passage) => passage.questions.reduce((s, q) => s + pointsOf(q), 0);

export function totals(exam, passage) {
  let earned = 0;
  let answered = 0;
  for (const q of passage.questions) {
    const a = exam.answers?.[q.id];
    if (a && a.submitted) { answered++; earned += a.earned || 0; }
  }
  const max = maxScore(passage);
  return { earned, max, answered, count: passage.questions.length, percent: max ? Math.round((earned / max) * 1000) / 10 : 0 };
}

async function refresh(examId, passage, patch = {}) {
  const exam = await db.exams.get(examId);
  const t = totals({ ...exam, ...patch }, passage);
  const complete = t.answered === t.count;
  await db.exams.update(examId, {
    ...patch,
    score: t.earned,
    maxScore: t.max,
    percent: t.percent,
    answered: t.answered,
    status: complete ? 'submitted' : 'in-progress',
    submittedAt: complete ? exam.submittedAt || Date.now() : null,
    updatedAt: Date.now(),
  });
  return db.exams.get(examId);
}

/** Latest unfinished attempt for this passage, or a new one. */
export async function startOrResume(userId, moduleId, passageId, { forceNew = false } = {}) {
  const all = await db.exams.where('[userId+moduleId+passageId]').equals([userId, moduleId, passageId]).toArray();
  if (!forceNew) {
    const open = all.filter((e) => e.status === 'in-progress').sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (open) return open;
  }
  const id = await db.exams.add({
    userId, moduleId, passageId, attempt: all.length + 1, status: 'in-progress',
    answers: {}, drafts: {}, index: 0, score: 0, maxScore: 0, percent: 0, answered: 0,
    startedAt: Date.now(), updatedAt: Date.now(), submittedAt: null,
  });
  return db.exams.get(id);
}

/** Student confirms a multiple-choice answer: grade it and save. Returns the saved exam. */
export async function submitMcq(examId, passage, q, choice) {
  const exam = await db.exams.get(examId);
  if (exam.answers?.[q.id]?.submitted) return exam; // one attempt per question
  const correct = choice === q.answer;
  const answers = { ...exam.answers, [q.id]: { type: 'mcq', choice, correct, earned: correct ? pointsOf(q) : 0, submitted: true, at: Date.now() } };
  return refresh(examId, passage, { answers });
}

export async function saveDraft(examId, qid, text) {
  const exam = await db.exams.get(examId);
  await db.exams.update(examId, { drafts: { ...exam.drafts, [qid]: text }, updatedAt: Date.now() });
}

export async function submitEssay(examId, passage, q, text) {
  const exam = await db.exams.get(examId);
  if (exam.answers?.[q.id]?.submitted) return exam;
  const auto = gradeEssay(text, q.modelAnswer || '', passage.text, pointsOf(q));
  const answers = {
    ...exam.answers,
    [q.id]: { type: 'essay', text, auto, earned: auto.score, graded: 'auto', submitted: true, at: Date.now() },
  };
  return refresh(examId, passage, { answers, drafts: { ...exam.drafts, [q.id]: text } });
}

export async function setIndex(examId, index) {
  await db.exams.update(examId, { index, updatedAt: Date.now() });
}
