import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db.js';
import { href } from '../lib/router.js';
import { loadJourney, canOpen, kindOf, KINDS } from '../lib/journey.js';

export function ModulePage({ user, moduleId }) {
  const data = useLiveQuery(async () => {
    const m = await db.modules.get(Number(moduleId));
    if (!m) return { m: null };
    return { m, j: await loadJourney(m.subject, user.id), exams: await db.exams.where('[userId+moduleId]').equals([user.id, m.id]).toArray() };
  }, [moduleId, user.id]);
  if (data === undefined) return null;
  const { m, j, exams } = data;
  if (!m || !m.published) return <div className="card empty"><p>Test not found.</p><a className="btn" href={href('home')}>Back</a></div>;
  const gate = canOpen(m, j);
  const k = KINDS.find((x) => x.id === kindOf(m));
  return (
    <>
      <a className="btn ghost small" href={href('subject', m.subject)}>← Back to subject</a>
      <div className="card" style={{ marginTop: '.8rem' }}>
        <span className="pill">{k.icon} {k.label}</span>
        <h1 style={{ marginTop: '.4rem' }}>{m.title}</h1>
        {m.intro && <p className="muted">{m.intro}</p>}
        {!gate.ok && <div className="callout warn">🔒 {gate.why}</div>}
      </div>
      {m.passages.map((p) => {
        const mine = exams.filter((e) => e.passageId === p.id);
        const e = mine[0];
        const finished = e?.status === 'submitted';
        const pre = kindOf(m) === 'pretest';
        return (
          <div className="card" key={p.id}>
            <div className="list-item">
              <div className="main">
                <h2>{p.title}</h2>
                <p className="muted" style={{ margin: 0 }}>{p.questions.length} questions{p.questions.some((q) => q.type === 'essay') ? ' · includes summary writing' : ''}</p>
                {finished && <p style={{ margin: '.3rem 0 0' }}>Score: <strong>{e.score}/{e.maxScore} ({e.percent}%)</strong></p>}
                {e && !finished && <p style={{ margin: '.3rem 0 0' }}><span className="pill warn">Saved progress: {e.answered}/{p.questions.length} answered</span></p>}
              </div>
              <div className="row">
                {gate.ok && !finished && <a className="btn" href={href('exam', m.id, p.id)}>{e?.answered ? 'Continue' : 'Start'}</a>}
                {finished && <a className="btn secondary" href={href('result', e.id)}>{pre ? 'See score' : 'Review my answers'}</a>}
                {!gate.ok && <button className="btn" disabled>🔒 Locked</button>}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
