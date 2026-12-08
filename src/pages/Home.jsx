import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db.js';
import { SUBJECTS } from '../lib/content.js';
import { href } from '../lib/router.js';
import { subjectJourney, KINDS } from '../lib/journey.js';

function useJourneyData(userId) {
  return useLiveQuery(async () => ({
    mods: await db.modules.toArray(),
    exams: await db.exams.where('userId').equals(userId).toArray(),
    progress: await db.progress.where('learnerId').equals(userId).toArray(),
  }), [userId]);
}

const stepIcon = (state) => (state === 'done' ? '✅' : state === 'locked' ? '🔒' : state === 'none' ? '➖' : '▶️');

export function Home({ user }) {
  const d = useJourneyData(user.id);
  if (!d) return null;
  return (
    <>
      <div className="hero">
        <h1>Hello, {user.displayName}! 👋</h1>
        <p>Pick a subject. For each subject: take the <strong>pretest</strong>, learn and practice, then take the <strong>posttest</strong>.</p>
      </div>
      <div className="grid cols-2">
        {SUBJECTS.map((s) => {
          const j = subjectJourney(s.id, d.mods, d.exams, d.progress, user.id);
          const pct = j.contentTotal ? (j.contentDone / j.contentTotal) * 100 : 0;
          const preState = !j.preRequired ? 'none' : j.preDone ? 'done' : 'todo';
          const learnState = !j.contentUnlocked ? 'locked' : j.contentComplete ? 'done' : 'todo';
          const postState = !j.postExists ? 'none' : j.postDone ? 'done' : j.postUnlocked ? 'todo' : 'locked';
          return (
            <a key={s.id} className="tile" href={href('subject', s.id)} style={{ '--c': s.color }}>
              <div className="icon" aria-hidden="true">{s.icon}</div>
              <h2>{s.name}</h2>
              <div className="bar" style={{ '--c': s.color, margin: '.4rem 0' }}><i style={{ width: `${pct}%` }} /></div>
              <p className="muted" style={{ margin: '0 0 .4rem' }}>{j.contentDone} of {j.contentTotal} lessons &amp; practice done</p>
              <p style={{ margin: 0, fontSize: '.9rem' }}>
                {stepIcon(preState)} Pretest &nbsp; {stepIcon(learnState)} Learn &nbsp; {stepIcon(postState)} Posttest
              </p>
            </a>
          );
        })}
      </div>
    </>
  );
}

function ModCard({ s, locked, userId }) {
  const k = KINDS.find((x) => x.id === (s.m.kind || 'practice'));
  return (
    <div className="list-item" style={{ padding: '.5rem 0', borderTop: '1px solid var(--line)' }}>
      <div className="main">
        <strong>{k.icon} {s.m.title}</strong>
        <div className="muted">{s.finished}/{s.total} passages finished{s.done && s.percent !== null ? ` · score ${s.percent}%` : ''}</div>
      </div>
      {locked ? <button className="btn" disabled>🔒 Locked</button> : <a className={`btn ${s.done ? 'secondary' : ''}`} href={href('tests', s.m.id)}>{s.done ? 'Review' : s.started ? 'Continue' : 'Start'}</a>}
    </div>
  );
}

export function SubjectPage({ user, subjectId }) {
  const d = useJourneyData(user.id);
  const s = SUBJECTS.find((x) => x.id === subjectId);
  if (!d || !s) return null;
  const j = subjectJourney(s.id, d.mods, d.exams, d.progress, user.id);
  const doneSet = new Set(j.doneLessons.map((l) => l.id));
  const lock = !j.contentUnlocked;

  return (
    <>
      <a className="btn ghost small" href={href('home')}>← All subjects</a>
      <div className="card" style={{ marginTop: '.8rem', borderTop: `6px solid ${s.color}` }}>
        <h1>{s.icon} {s.name}</h1>
        <div className="bar" style={{ '--c': s.color }}><i style={{ width: `${j.contentTotal ? (j.contentDone / j.contentTotal) * 100 : 0}%` }} /></div>
        <p className="muted" style={{ margin: '.4rem 0 0' }}>{j.contentDone} of {j.contentTotal} lessons &amp; practice finished</p>
      </div>

      <div className="card">
        <h2>1 · Pretest {j.preRequired && (j.preDone ? <span className="pill good">Done · {j.prePercent}%</span> : <span className="pill warn">Take this first</span>)}</h2>
        {!j.preRequired ? <p className="muted">No pretest has been published for this subject yet. You can start learning.</p> : (
          <>
            <p className="muted">A short test to see what you already know. Answers are not shown during or after the pretest.</p>
            {j.pre.map((x) => <ModCard key={x.m.id} s={x} userId={user.id} />)}
          </>
        )}
      </div>

      <div className="card">
        <h2>2 · Learn &amp; practice {lock && <span className="pill gray">🔒 Locked</span>}</h2>
        {lock && <div className="callout warn">Finish the pretest to unlock the lessons and practice.</div>}
        {j.lessons.map((l) => (
          <div key={l.id} className="list-item" style={{ padding: '.5rem 0', borderTop: '1px solid var(--line)' }}>
            <div className="main"><strong>📘 {l.title}</strong><div className="muted">{l.level} · {l.summary}</div></div>
            {lock ? <button className="btn" disabled>🔒 Locked</button> : <a className={`btn ${doneSet.has(l.id) ? 'secondary' : ''}`} href={href('lesson', l.id)}>{doneSet.has(l.id) ? '✓ Review' : 'Open'}</a>}
          </div>
        ))}
        {j.practice.map((x) => <ModCard key={x.m.id} s={x} locked={lock} userId={user.id} />)}
      </div>

      <div className="card">
        <h2>3 · Posttest {j.postExists && (j.postDone ? <span className="pill good">Done · {j.postPercent}%</span> : !j.postUnlocked && <span className="pill gray">🔒 Locked</span>)}</h2>
        {!j.postExists ? <p className="muted">No posttest has been published for this subject yet.</p> : (
          <>
            {!j.postUnlocked && !j.postDone && <div className="callout warn">Finish every lesson and practice above ({j.contentTotal - j.contentDone} left) to unlock the posttest.</div>}
            {j.post.map((x) => <ModCard key={x.m.id} s={x} locked={!j.postUnlocked} userId={user.id} />)}
            {j.postDone && j.preDone && (
              <div className="callout good"><strong>Your improvement:</strong> {j.prePercent}% → {j.postPercent}% ({j.postPercent - j.prePercent >= 0 ? '+' : ''}{Math.round((j.postPercent - j.prePercent) * 10) / 10} points)</div>
            )}
          </>
        )}
      </div>
    </>
  );
}
