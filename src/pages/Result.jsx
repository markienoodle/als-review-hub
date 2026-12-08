import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db.js';
import { href } from '../lib/router.js';
import AttemptReview, { ScoreRing } from '../components/AttemptReview.jsx';
import { kindOf } from '../lib/journey.js';

const praise = (p) => (p >= 90 ? 'Excellent work! 🌟' : p >= 75 ? 'Great job! 👏' : p >= 50 ? 'Good effort — keep practicing!' : 'Keep going — every lesson makes you stronger! 💪');

/** admin = the module uploader looking at any student's attempt (read-only). */
export default function Result({ user, examId, admin = false }) {
  const exam = useLiveQuery(() => db.exams.get(Number(examId)), [examId]);
  const mod = useLiveQuery(async () => (exam ? db.modules.get(exam.moduleId) : undefined), [exam?.moduleId]);
  const student = useLiveQuery(async () => (exam && admin ? db.users.get(exam.userId) : undefined), [exam?.userId, admin]);
  if (exam === undefined || (exam && mod === undefined)) return null;
  if (!exam || !mod) return <div className="card empty"><p>Result not found.</p></div>;
  if (!admin && exam.userId !== user.id) return <div className="card empty"><p>This result belongs to another account.</p></div>;
  const passage = mod.passages.find((p) => p.id === exam.passageId);
  const done = exam.status === 'submitted';
  const pre = kindOf(mod) === 'pretest';
  const hide = pre && !admin; // pretest answers are not revealed to students
  const mcq = passage.questions.filter((q) => q.type === 'mcq');
  const mcqRight = mcq.filter((q) => exam.answers?.[q.id]?.correct).length;

  return (
    <>
      <a className="btn ghost small" href={admin ? href('students') : href('tests', mod.id)}>← Back</a>
      <div className="card" style={{ marginTop: '.8rem', textAlign: 'center' }}>
        <p className="muted" style={{ margin: 0 }}>{mod.title}{admin && student ? ` · ${student.displayName} (@${student.username})` : ''}</p>
        <h1>{passage.title}</h1>
        <ScoreRing percent={exam.percent} />
        <h2>{exam.score} / {exam.maxScore} points</h2>
        {!done && <p><span className="pill warn">Not finished — {exam.answered}/{passage.questions.length} answered</span></p>}
        <p>{done ? praise(exam.percent) : 'Continue the test to finish it.'}</p>
        {mcq.length > 0 && <p className="muted">Multiple choice: {mcqRight} of {mcq.length} correct</p>}
        {!admin && (
          <div className="row" style={{ justifyContent: 'center' }}>
            {!done && <a className="btn" href={href('exam', mod.id, passage.id)}>Continue</a>}
            <a className="btn secondary" href={href('subject', mod.subject)}>Back to subject</a>
          </div>
        )}
      </div>
      <div className="section-title"><h2>{hide ? 'Your answers' : 'Review your answers'}</h2></div>
      {hide && <div className="callout">Pretest answers are kept private so the posttest can measure how much you improved. You will see the full answers after the posttest.</div>}
      <AttemptReview exam={exam} passage={passage} hide={hide} />
    </>
  );
}
