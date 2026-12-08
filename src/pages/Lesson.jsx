import React, { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, logEvent } from '../lib/db.js';
import { LESSONS, QUESTIONS, SUBJECTS } from '../lib/content.js';
import { loadJourney } from '../lib/journey.js';
import { go, href } from '../lib/router.js';

export default function Lesson({ user, lessonId }) {
  const lesson = LESSONS.find((l) => l.id === lessonId);
  const qs = QUESTIONS.filter((q) => q.lessonId === lessonId);
  const subj = lesson && SUBJECTS.find((s) => s.id === lesson.subject);
  const attempts = useLiveQuery(() => db.attempts.where('learnerId').equals(user.id).filter((a) => a.lessonId === lessonId).toArray(), [user.id, lessonId], []);
  const done = useLiveQuery(() => db.progress.where('[learnerId+lessonId]').equals([user.id, lessonId]).first(), [user.id, lessonId], undefined);
  const j = useLiveQuery(() => (lesson ? loadJourney(lesson.subject, user.id) : null), [user.id, lessonId]);
  const [showGuide, setShowGuide] = React.useState(false);

  useEffect(() => { if (lesson) logEvent(user.id, 'lesson_view', lesson.subject, { lessonId }); }, [lessonId]);

  if (!lesson) return <div className="card empty"><p>Lesson not found.</p><a className="btn" href={href('home')}>Back</a></div>;
  if (j === undefined) return null; // wait for the lock check so locked content never flashes
  if (j && !j.contentUnlocked) {
    return <div className="card empty"><div className="big">🔒</div><h2>Locked</h2><p>Take the pretest for this subject first.</p><a className="btn" href={href('subject', lesson.subject)}>Go to the subject</a></div>;
  }

  // One attempt per question: the saved answer is shown and cannot be changed.
  const saved = (q) => attempts.find((a) => a.questionId === q.id);

  async function answer(q, i) {
    const exists = await db.attempts.where('learnerId').equals(user.id).filter((a) => a.questionId === q.id).first();
    if (exists) return;
    const correct = i === q.answer;
    await db.attempts.add({ learnerId: user.id, subject: q.subject, questionId: q.id, lessonId, choice: i, correct, at: Date.now() });
    await logEvent(user.id, 'practice', q.subject, { questionId: q.id, correct });
  }

  async function complete() {
    const ex = await db.progress.where('[learnerId+lessonId]').equals([user.id, lessonId]).first();
    if (!ex) await db.progress.add({ learnerId: user.id, lessonId, subject: lesson.subject, at: Date.now() });
    await logEvent(user.id, 'lesson_complete', lesson.subject, { lessonId });
    go('subject', lesson.subject);
  }

  function toggleGuide() {
    const next = !showGuide;
    setShowGuide(next);
    if (next) logEvent(user.id, 'guidance', lesson.subject, { lessonId });
  }

  const answered = qs.filter((q) => saved(q)).length;
  const right = qs.filter((q) => saved(q)?.correct).length;
  const allAnswered = answered === qs.length;

  return (
    <>
      <a className="btn ghost small" href={href('subject', lesson.subject)}>← {subj.name}</a>
      <div className="card" style={{ marginTop: '.8rem', borderTop: `6px solid ${subj.color}` }}>
        <span className="pill">{subj.name} · {lesson.level}</span>
        <h1 style={{ marginTop: '.5rem' }}>{lesson.title}</h1>
        <div className="passage">{lesson.body.map((p, i) => <p key={i}>{p}</p>)}</div>
        <div className="callout"><strong>Example.</strong> {lesson.example}</div>
        <button className="btn secondary" onClick={toggleGuide}>{showGuide ? 'Hide' : 'Show'} answer guidance</button>
        {showGuide && <div className="callout good"><strong>How to answer module tasks.</strong> {lesson.howToAnswer}</div>}
      </div>

      <div className="card">
        <h2>Practice</h2>
        <p className="muted">Each question can be answered <strong>once</strong>. Your answer is saved, and the explanation appears after you answer.</p>
        {qs.map((q, n) => {
          const a = saved(q);
          return (
            <div key={q.id} style={{ marginBottom: '1.4rem' }}>
              <p className="qtext">{n + 1}. {q.q}</p>
              {q.options.map((o, i) => {
                const cls = !a ? '' : i === q.answer ? 'correct' : i === a.choice ? 'wrong' : '';
                return (
                  <button key={i} className={`option ${cls}`} disabled={!!a} onClick={() => answer(q, i)}>
                    <span className="key">{String.fromCharCode(65 + i)}</span><span>{o}</span>
                    {a && i === a.choice && <span className="pill gray" style={{ marginLeft: 'auto' }}>your answer</span>}
                  </button>
                );
              })}
              {a && (
                <div className={`reveal ${a.correct ? 'good' : 'bad'}`}>
                  <h3>{a.correct ? '🎉 Correct!' : '❌ Not quite'}</h3>
                  {!a.correct && <p style={{ margin: '0 0 .3rem' }}>Your answer: <strong>{String.fromCharCode(65 + a.choice)}. {q.options[a.choice]}</strong></p>}
                  <p style={{ margin: 0 }}><strong>Correct answer: {String.fromCharCode(65 + q.answer)}. {q.options[q.answer]}</strong></p>
                  <p className="muted" style={{ margin: '.3rem 0 0' }}>{q.why}</p>
                </div>
              )}
            </div>
          );
        })}
        {allAnswered && qs.length > 0 && <div className="callout"><strong>You got {right} of {qs.length}.</strong> {right === qs.length ? 'Excellent work!' : 'Review the explanations above.'}</div>}
        {done ? <span className="pill good">✓ Lesson completed</span> : (
          <button className="btn" disabled={!allAnswered} onClick={complete}>Mark lesson as done</button>
        )}
        {!done && !allAnswered && <p className="muted" style={{ marginTop: '.5rem' }}>Answer all the practice questions to finish this lesson.</p>}
      </div>
    </>
  );
}
