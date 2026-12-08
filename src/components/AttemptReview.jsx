import React from 'react';
import { pointsOf } from '../lib/exam.js';

export function ScoreRing({ percent }) {
  const color = percent >= 75 ? 'var(--good)' : percent >= 50 ? '#d97706' : 'var(--bad)';
  return (
    <div className="score-ring" style={{ '--p': percent, '--c': color }} role="img" aria-label={`${percent} percent`}>
      <div>{Math.round(percent)}%</div>
    </div>
  );
}

export function EssayFeedback({ a, q, hide = false }) {
  if (hide) {
    return <div className="callout"><strong>Your summary (saved)</strong><p style={{ whiteSpace: 'pre-wrap', margin: '.3rem 0 0' }}>{a.text}</p></div>;
  }
  const b = a.auto?.breakdown;
  return (
    <>
      <div className="callout"><strong>Your summary</strong><p style={{ whiteSpace: 'pre-wrap', margin: '.3rem 0 0' }}>{a.text}</p></div>
      {a.auto && (
        <div className="reveal info">
          <h3>Score: {a.earned} / {pointsOf(q)} <span className="pill gray">auto-estimate</span></h3>
          {b && <p className="muted">Key ideas {Math.round(b.ideas * 100)}% · Length {Math.round(b.length * 100)}% · Own words {Math.round(b.ownWords * 100)}%</p>}
          <ul style={{ margin: '0 0 .4rem 1.1rem', padding: 0 }}>{a.auto.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
      )}
      {q.modelAnswer && (
        <div className="reveal good">
          <h3>✅ A good summary looks like this</h3>
          <div className="model">{q.modelAnswer}</div>
          <p className="muted" style={{ marginTop: '.5rem' }}>Compare it with yours: does yours have the same main idea and key details, in your own words?</p>
        </div>
      )}
    </>
  );
}

/** Shown only AFTER the student has answered. Explains the student's choice and the right answer. */
export function McqReveal({ q, a }) {
  const correctOpt = q.options.find((o) => o.key === q.answer);
  const chosen = q.options.find((o) => o.key === a.choice);
  return (
    <div className={`reveal ${a.correct ? 'good' : 'bad'}`}>
      <h3>{a.correct ? '🎉 Correct!' : '❌ Not quite'}</h3>
      {!a.correct && chosen && (
        <p><strong>Your answer: {chosen.key}. {chosen.text}</strong>{chosen.explain && <><br /><span>{chosen.explain}</span></>}</p>
      )}
      <p style={{ margin: 0 }}><strong>Correct answer: {q.answer}. {correctOpt?.text}</strong></p>
      {q.reveal && <p className="muted" style={{ margin: '.4rem 0 0' }}>{q.reveal}</p>}
    </div>
  );
}

/** Read-only look at a finished/partial attempt. hide = pretest (answers are not revealed). */
export default function AttemptReview({ exam, passage, hide = false }) {
  return (
    <>
      {passage.questions.map((q, i) => {
        const a = exam.answers?.[q.id];
        return (
          <div className="card" key={q.id}>
            <div className="row between">
              <span className="pill">{q.type === 'essay' ? 'Essay' : 'Multiple choice'} · {i + 1}</span>
              <span className={`pill ${!a ? 'gray' : hide ? 'gray' : a.earned >= pointsOf(q) ? 'good' : a.earned > 0 ? 'warn' : 'bad'}`}>
                {!a ? 'not answered' : hide ? 'answered' : `${a.earned} / ${pointsOf(q)}`}
              </span>
            </div>
            <p className="qtext" style={{ marginTop: '.6rem' }}>{q.prompt}</p>
            {!a?.submitted && <p className="muted">No answer submitted.</p>}
            {q.type === 'mcq' && a?.submitted && (
              <>
                {q.options.map((o) => {
                  let cls = '';
                  if (hide) cls = o.key === a.choice ? 'picked' : '';
                  else cls = o.key === q.answer ? 'correct' : o.key === a.choice ? 'wrong' : '';
                  return (
                    <div key={o.key} className={`option ${cls}`} style={{ cursor: 'default', minHeight: 44 }}>
                      <span className="key">{o.key}</span><span>{o.text}</span>
                      {o.key === a.choice && <span className="pill gray" style={{ marginLeft: 'auto' }}>your answer</span>}
                    </div>
                  );
                })}
                {!hide && <McqReveal q={q} a={a} />}
              </>
            )}
            {q.type === 'essay' && a?.submitted && <EssayFeedback a={a} q={q} hide={hide} />}
          </div>
        );
      })}
    </>
  );
}
