import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db.js';
import { resetPassword } from '../lib/auth.js';
import { SUBJECTS } from '../lib/content.js';
import { href } from '../lib/router.js';
import { kindOf } from '../lib/journey.js';
import { mean, fmt } from '../lib/stats.js';

/** Uploader's read-only overview of every student's scores and saved progress. */
export default function Students() {
  const d = useLiveQuery(async () => ({
    users: await db.users.where('role').equals('student').toArray(),
    exams: await db.exams.toArray(),
    mods: await db.modules.toArray(),
    assessments: await db.assessments.toArray(),
  }), []);
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState('');
  if (!d) return null;
  const modOf = (id) => d.mods.find((m) => m.id === id);

  const pct = (uid, phase, sid) => {
    const v = d.assessments.filter((a) => a.learnerId === uid && a.phase === phase && (!sid || a.subject === sid)).map((a) => a.score);
    return v.length ? mean(v) : NaN;
  };

  return (
    <>
      <div className="hero"><h1>👥 Students</h1><p>See each student’s pretest, posttest and saved exam progress. Scores are graded automatically.</p></div>
      {msg && <div className="callout good">{msg}</div>}
      {d.users.length === 0 && <div className="card empty"><div className="big">🙋</div><p>No students have signed up yet. Students create their own account from the login page.</p></div>}
      {d.users.map((u) => {
        const mine = d.exams.filter((e) => e.userId === u.id).sort((a, b) => b.updatedAt - a.updatedAt);
        return (
          <div className="card" key={u.id}>
            <div className="list-item">
              <div className="main">
                <h2>{u.displayName} <span className="muted">@{u.username}</span></h2>
                <p className="muted" style={{ margin: 0 }}>
                  Pretest avg {fmt(pct(u.id, 'pre'), 1)}% · Posttest avg {fmt(pct(u.id, 'post'), 1)}% · {mine.length} exam attempt{mine.length === 1 ? '' : 's'} · last login {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : '—'}
                </p>
              </div>
              <div className="row">
                <button className="btn secondary small" onClick={() => setOpen(open === u.id ? null : u.id)}>{open === u.id ? 'Hide' : 'Details'}</button>
                <button className="btn ghost small" onClick={async () => {
                  const pw = prompt(`New password for @${u.username} (at least 4 characters):`);
                  if (pw) { try { await resetPassword(u.id, pw); setMsg(`Password for @${u.username} was changed.`); } catch (e) { alert(e.message); } }
                }}>Reset password</button>
              </div>
            </div>
            {open === u.id && (
              <div style={{ marginTop: '.8rem' }}>
                <div className="table-wrap"><table>
                  <thead><tr><th>Subject</th><th>Pretest</th><th>Posttest</th><th>Change</th></tr></thead>
                  <tbody>{SUBJECTS.map((s) => {
                    const a = pct(u.id, 'pre', s.id); const b = pct(u.id, 'post', s.id);
                    return <tr key={s.id}><td>{s.name}</td><td>{fmt(a, 1)}</td><td>{fmt(b, 1)}</td><td>{Number.isNaN(a) || Number.isNaN(b) ? '—' : fmt(b - a, 1)}</td></tr>;
                  })}</tbody>
                </table></div>
                <h3 style={{ marginTop: '1rem' }}>Exam attempts</h3>
                {mine.length === 0 ? <p className="muted">None yet.</p> : (
                  <div className="table-wrap"><table>
                    <thead><tr><th>Test</th><th>Type</th><th>Score</th><th>Progress</th><th /></tr></thead>
                    <tbody>{mine.map((e) => {
                      const m = modOf(e.moduleId);
                      const p = m?.passages.find((x) => x.id === e.passageId);
                      return (
                        <tr key={e.id}>
                          <td>{m?.title}{p && p.title !== m.title ? ` — ${p.title}` : ''}</td>
                          <td>{m ? kindOf(m) : '—'}</td>
                          <td>{e.status === 'submitted' ? `${e.score}/${e.maxScore} (${e.percent}%)` : `${e.score}/${e.maxScore || '…'}`}</td>
                          <td><span className={`pill ${e.status === 'submitted' ? 'good' : 'warn'}`}>{e.status === 'submitted' ? 'finished' : `${e.answered}/${p?.questions.length ?? '?'}`}</span></td>
                          <td><a className="btn secondary small" href={href('review', e.id)}>Open</a></td>
                        </tr>
                      );
                    })}</tbody>
                  </table></div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
