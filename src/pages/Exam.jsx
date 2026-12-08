import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, logEvent } from '../lib/db.js';
import { startOrResume, submitMcq, submitEssay, saveDraft, setIndex, pointsOf } from '../lib/exam.js';
import { SUMMARY_GUIDELINES, wordCount } from '../lib/essay.js';
import { McqReveal, EssayFeedback } from '../components/AttemptReview.jsx';
import { loadJourney, canOpen, isAssessment, syncAssessment, kindOf } from '../lib/journey.js';
import { go, href } from '../lib/router.js';

export default function Exam({ user, moduleId, passageId }) {
  const data = useLiveQuery(async () => {
    const mod = await db.modules.get(Number(moduleId));
    if (!mod) return { mod: null };
    return { mod, j: await loadJourney(mod.subject, user.id) };
  }, [moduleId, user.id]);
  const [examId, setExamId] = useState(null);
  const exam = useLiveQuery(() => (examId ? db.exams.get(examId) : undefined), [examId]);
  const [idx, setIdx] = useState(0);
  const [pick, setPick] = useState(null);
  const [draft, setDraft] = useState('');
  const [showGuide, setShowGuide] = useState(true);
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);
  const started = useRef(false);

  const mod = data?.mod;
  const passage = mod?.passages.find((p) => p.id === passageId);
  const gate = mod && data.j ? canOpen(mod, data.j) : { ok: true };

  useEffect(() => {
    if (!mod || !passage || !gate.ok || !mod.published || started.current) return;
    started.current = true;
    startOrResume(user.id, mod.id, passage.id).then((e) => {
      setExamId(e.id);
      setIdx(Math.min(e.index || 0, passage.questions.length - 1));
      logEvent(user.id, 'exam_start', mod.subject, { moduleId: mod.id, passageId });
    });
  }, [mod?.id, passage?.id, gate.ok]);

  const q = passage?.questions[idx];
  const ans = q && exam?.answers?.[q.id];

  useEffect(() => {
    if (!exam || !q) return;
    setPick(null);
    setDraft(exam.drafts?.[q.id] || '');
  }, [idx, examId, q?.id]);

  if (data === undefined) return null;
  if (!mod || !passage || !mod.published) {
    return <div className="card empty"><div className="big">🔍</div><p>This test is not available.</p><a className="btn" href={href('home')}>Back home</a></div>;
  }
  if (!gate.ok) {
    return <div className="card empty"><div className="big">🔒</div><h2>Locked</h2><p>{gate.why}</p><a className="btn" href={href('subject', mod.subject)}>Go to the subject</a></div>;
  }
  if (!exam || !q) return null;

  const assess = isAssessment(mod);
  const pre = kindOf(mod) === 'pretest';
  const allDone = exam.answered === passage.questions.length;

  const move = (i) => {
    const n = Math.max(0, Math.min(passage.questions.length - 1, i));
    setIdx(n);
    setIndex(exam.id, n);
  };

  function onDraft(v) {
    setDraft(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveDraft(exam.id, q.id, v), 600);
  }

  async function afterSubmit(e) {
    logEvent(user.id, 'practice', mod.subject, { questionId: q.id });
    if (e?.status === 'submitted') await syncAssessment(user.id, mod);
  }

  async function checkMcq() {
    if (!pick || busy) return;
    setBusy(true);
    try { await afterSubmit(await submitMcq(exam.id, passage, q, pick)); } finally { setBusy(false); }
  }

  async function submitEss() {
    if (busy) return;
    setBusy(true);
    clearTimeout(timer.current);
    try { await afterSubmit(await submitEssay(exam.id, passage, q, draft.trim())); } finally { setBusy(false); }
  }

  const wc = wordCount(draft);

  return (
    <>
      <div className="exam-top">
        <div className="row between">
          <a className="btn ghost small" href={href('tests', mod.id)}>← Save &amp; exit</a>
          <span className="muted">{assess ? (pre ? 'Pretest' : 'Posttest') : 'Practice'} · Question {idx + 1} of {passage.questions.length}</span>
        </div>
        <div className="bar" style={{ marginTop: '.5rem' }}><i style={{ width: `${(exam.answered / passage.questions.length) * 100}%` }} /></div>
        <div className="stepper" aria-label="Questions">
          {passage.questions.map((x, i) => {
            const a = exam.answers?.[x.id];
            let cls = i === idx ? 'cur' : '';
            if (a?.submitted && i !== idx) cls = assess || x.type === 'essay' ? 'done' : a.correct ? 'ok' : 'no';
            return <button key={x.id} className={`dot ${cls}`} onClick={() => move(i)} aria-label={`Go to question ${i + 1}`}>{i + 1}</button>;
          })}
        </div>
      </div>

      {assess && (
        <div className="callout warn" style={{ marginTop: 0 }}>
          <strong>{pre ? 'Pretest' : 'Posttest'}:</strong> you can answer each question <strong>once</strong>. Correct answers are not shown during the test. Do your best — it shows how much you have learned.
        </div>
      )}

      {passage.text && (
        <details className="passage-box" open>
          <summary>📖 {passage.title}</summary>
          <div className="passage">{passage.text.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}</div>
        </details>
      )}

      <div className="card">
        <span className="pill">{q.type === 'essay' ? `Essay · ${pointsOf(q)} points` : 'Multiple choice'}</span>
        <p className="qtext" style={{ marginTop: '.6rem' }}>{idx + 1}. {q.prompt}</p>

        {q.type === 'mcq' && (
          <>
            {q.options.map((o) => {
              let cls = '';
              if (ans?.submitted) {
                if (assess) cls = o.key === ans.choice ? 'picked' : '';
                else cls = o.key === q.answer ? 'correct' : o.key === ans.choice ? 'wrong' : '';
              } else if (pick === o.key) cls = 'picked';
              return (
                <button key={o.key} className={`option ${cls}`} disabled={!!ans?.submitted} onClick={() => setPick(o.key)} aria-pressed={pick === o.key}>
                  <span className="key">{o.key}</span><span>{o.text}</span>
                  {ans?.submitted && o.key === ans.choice && <span className="pill gray" style={{ marginLeft: 'auto' }}>your answer</span>}
                </button>
              );
            })}
            {!ans?.submitted && <button className="btn block" disabled={!pick || busy} onClick={checkMcq}>{assess ? 'Save my answer' : 'Check my answer'}</button>}
            {!ans?.submitted && <p className="muted" style={{ marginTop: '.5rem' }}>You can only answer once, so choose carefully.</p>}
            {ans?.submitted && (assess ? <div className="callout good">✓ Your answer is saved.</div> : <McqReveal q={q} a={ans} />)}
          </>
        )}

        {q.type === 'essay' && (
          <>
            {!ans?.submitted && (
              <>
                <div className="callout">
                  <div className="row between">
                    <strong>✏️ How to write a good summary</strong>
                    <button className="btn ghost small" onClick={() => setShowGuide(!showGuide)}>{showGuide ? 'Hide' : 'Show'}</button>
                  </div>
                  {showGuide && (
                    <div className="guide-grid">
                      {SUMMARY_GUIDELINES.map((g) => (
                        <div className="guide-step" key={g.title}><span className="gi">{g.icon}</span><div><strong>{g.title}</strong><br />{g.text}</div></div>
                      ))}
                    </div>
                  )}
                </div>
                <label htmlFor="essay">Your summary</label>
                <textarea id="essay" rows="7" value={draft} onChange={(e) => onDraft(e.target.value)} placeholder="Write your summary here…" />
                <div className="wc">{wc} words · draft saved automatically</div>
                <button className="btn block" disabled={wc < 5 || busy} onClick={submitEss} style={{ marginTop: '.5rem' }}>Submit my summary</button>
                <p className="muted">You can submit only once.</p>
              </>
            )}
            {ans?.submitted && <EssayFeedback a={ans} q={q} hide={assess} />}
          </>
        )}
      </div>

      <div className="row between">
        <button className="btn ghost" onClick={() => move(idx - 1)} disabled={idx === 0}>← Previous</button>
        {allDone ? (
          <button className="btn good" onClick={() => go('result', exam.id)}>See my results 🎉</button>
        ) : (
          <button className="btn" onClick={() => move(idx + 1)} disabled={idx === passage.questions.length - 1}>Next →</button>
        )}
      </div>
    </>
  );
}
