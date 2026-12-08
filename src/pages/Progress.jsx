import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db.js';
import { SUBJECTS } from '../lib/content.js';
import { href } from '../lib/router.js';
import { subjectJourney, kindOf } from '../lib/journey.js';

export default function Progress({ user }) {
  const d = useLiveQuery(async () => ({
    mods: await db.modules.toArray(),
    exams: await db.exams.where('userId').equals(user.id).toArray(),
    progress: await db.progress.where('learnerId').equals(user.id).toArray(),
    attempts: await db.attempts.where('learnerId').equals(user.id).toArray(),
  }), [user.id]);
  if (!d) return null;
  const modOf = (id) => d.mods.find((m) => m.id === id);
  const history = [...d.exams].sort((a, b) => b.updatedAt - a.updatedAt);
  const fmt = (v) => (v === null || v === undefined ? '—' : `${v}%`);
  return (
    <>
      <div className="hero"><h1>📊 My progress</h1><p>Your scores are saved automatically.</p></div>
      <div className="grid cols-2">
        {SUBJECTS.map((s) => {
          const j = subjectJourney(s.id, d.mods, d.exams, d.progress, user.id);
          const a = d.attempts.filter((x) => x.subject === s.id);
          const ok = a.filter((x) => x.correct).length;
          const gain = j.prePercent !== null && j.postPercent !== null ? Math.round((j.postPercent - j.prePercent) * 10) / 10 : null;
          return (
            <a className="tile" key={s.id} href={href('subject', s.id)} style={{ '--c': s.color }}>
              <h2>{s.icon} {s.name}</h2>
              <table>
                <tbody>
                  <tr><td>Pretest</td><td><strong>{fmt(j.prePercent)}</strong></td></tr>
                  <tr><td>Posttest</td><td><strong>{fmt(j.postPercent)}</strong></td></tr>
                  <tr><td>Improvement</td><td><strong>{gain === null ? '—' : `${gain >= 0 ? '+' : ''}${gain}`}</strong></td></tr>
                  <tr><td>Lessons &amp; practice</td><td>{j.contentDone}/{j.contentTotal}</td></tr>
                  <tr><td>Lesson quiz accuracy</td><td>{a.length ? `${Math.round((ok / a.length) * 100)}% (${ok}/${a.length})` : '—'}</td></tr>
                </tbody>
              </table>
            </a>
          );
        })}
      </div>
      <div className="section-title"><h2>My tests</h2></div>
      {history.length === 0 ? <div className="card empty"><p>No tests taken yet.</p></div> : (
        <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>Test</th><th>Type</th><th>Score</th><th>Status</th><th /></tr></thead>
          <tbody>
            {history.map((e) => {
              const m = modOf(e.moduleId);
              const p = m?.passages.find((x) => x.id === e.passageId);
              const pre = m && kindOf(m) === 'pretest';
              return (
                <tr key={e.id}>
                  <td>{m?.title}{p && p.title !== m.title ? ` — ${p.title}` : ''}</td>
                  <td>{m ? kindOf(m) : ''}</td>
                  <td>{e.status === 'submitted' ? `${e.score}/${e.maxScore} (${e.percent}%)` : '—'}</td>
                  <td><span className={`pill ${e.status === 'submitted' ? 'good' : 'warn'}`}>{e.status === 'submitted' ? 'finished' : `${e.answered}/${p?.questions.length} answered`}</span></td>
                  <td><a className="btn secondary small" href={e.status === 'submitted' ? href('result', e.id) : href('exam', e.moduleId, e.passageId)}>{e.status === 'submitted' ? (pre ? 'Score' : 'Review') : 'Continue'}</a></td>
                </tr>
              );
            })}
          </tbody>
        </table></div></div>
      )}
    </>
  );
}
