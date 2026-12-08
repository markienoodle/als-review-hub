import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, exportAll, importAll, wipeAll } from '../lib/db.js';
import { SURVEY_ITEMS, THEMES, SUBJECTS } from '../lib/content.js';
import {
  mean, sd, slovin, cronbachAlpha, interpretAlpha, pairedTTest, efficiency, pearson,
  likertLabel, fmt, fmtP,
} from '../lib/stats.js';

const DAY = 86400000;

function download(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const toCsv = (rows) => rows.map((r) => r.map(csvEsc).join(',')).join('\n');

// ------------------------------------------------------------------ Dashboard
const TABS = ['Overview', 'Sampling', 'Pre/Post Tests', 'Usage Logs', 'Perception Survey', 'Qualitative', 'Pilot Reliability'];

export default function Dashboard() {
  const [tab, setTab] = useState('Overview');
  return (
    <>
      <div className="tabs">{TABS.map((t) => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === 'Overview' && <Overview />}
      {tab === 'Sampling' && <Sampling />}
      {tab === 'Pre/Post Tests' && <PrePost />}
      {tab === 'Usage Logs' && <Usage />}
      {tab === 'Perception Survey' && <SurveyResults />}
      {tab === 'Qualitative' && <Qualitative />}
      {tab === 'Pilot Reliability' && <Pilot />}
    </>
  );
}

function useAll() {
  return useLiveQuery(async () => ({
    learners: await db.users.where('role').equals('student').toArray(),
    logs: await db.usageLogs.toArray(),
    attempts: await db.attempts.toArray(),
    progress: await db.progress.toArray(),
    assessments: await db.assessments.toArray(),
    surveys: await db.surveys.toArray(),
    qualitative: await db.qualitative.toArray(),
  }), [], null);
}

function Stat({ n, label }) {
  return <div className="card stat"><div className="n">{n}</div><div className="muted">{label}</div></div>;
}

function Overview() {
  const d = useAll();
  if (!d) return null;
  const paired = pairedFromAssessments(d.assessments);
  return (
    <>
      <div className="card">
        <h1>Study overview</h1>
        <p className="muted">One-group pretest–posttest design. Pre/post tests are delivered on an external survey/quiz platform (per the methodology); enter or import the scores here.</p>
      </div>
      <div className="grid cols-4">
        <Stat n={d.learners.length} label="Participants" />
        <Stat n={paired.length} label="With pre & post scores" />
        <Stat n={d.logs.length} label="Usage events logged" />
        <Stat n={d.surveys.length} label="Survey responses" />
      </div>
      <div className="card">
        <h2>Research flow in this app</h2>
        <ol>
          <li><strong>Sampling</strong> — compute the Slovin sample size and draw a simple random sample (snowball as backup).</li>
          <li><strong>Pre-test</strong> on the external platform → record scores under <em>Pre/Post Tests</em>.</li>
          <li><strong>Orientation</strong>, then 4–8 weeks of Hub use; the Hub logs engagement automatically.</li>
          <li><strong>Post-test</strong> (external) → record scores; run the paired samples t-test and efficiency.</li>
          <li><strong>Perception survey</strong> (Likert) and focus-group themes → mean/SD and thematic analysis.</li>
        </ol>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Sampling
function Sampling() {
  const [N, setN] = useState(500);
  const [e, setE] = useState(0.05);
  const [registry, setRegistry] = useState('');
  const [picked, setPicked] = useState([]);
  const n = slovin(Number(N), Number(e));

  function draw() {
    const list = registry.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    setPicked(a.slice(0, Math.min(n, a.length)));
  }

  return (
    <>
      <div className="card">
        <h2>Slovin's Formula</h2>
        <p className="muted">n = N / (1 + N·e²). Used for the minimum sample size at 95% confidence (e = 0.05).</p>
        <div className="grid cols-2">
          <div><label htmlFor="N">Population size (N): enrolled ALS learners</label><input id="N" type="number" min="1" value={N} onChange={(x) => setN(x.target.value)} /></div>
          <div><label htmlFor="e">Margin of error (e)</label><input id="e" type="number" step="0.01" min="0.01" max="0.5" value={e} onChange={(x) => setE(x.target.value)} /></div>
        </div>
        <p style={{ marginTop: '.8rem' }}>Required sample size: <strong style={{ fontSize: '1.4rem' }}>{n}</strong></p>
      </div>
      <div className="card">
        <h2>Simple random sampling from the enrollment registry</h2>
        <p className="muted">Paste one learner ID (or initials/code, no full names needed) per line, then draw n at random. If the registry is too small, use snowball sampling as the backup method.</p>
        <textarea rows="6" value={registry} onChange={(x) => setRegistry(x.target.value)} />
        <div className="row" style={{ marginTop: '.6rem' }}>
          <button className="btn" onClick={draw} disabled={!registry.trim()}>Draw random sample</button>
          {picked.length > 0 && <button className="btn ghost" onClick={() => download('random-sample.csv', toCsv([['ID'], ...picked.map((p) => [p])]))}>Download CSV</button>}
        </div>
        {picked.length > 0 && <p style={{ marginTop: '.6rem' }}><strong>{picked.length} selected:</strong> {picked.join(', ')}</p>}
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Pre/Post
function pairedFromAssessments(assessments, subject = 'all') {
  const by = {};
  for (const a of assessments) {
    if (subject !== 'all' && a.subject !== subject) continue;
    const slot = ((by[a.learnerId] ||= {})[a.phase] ||= { scores: [], dates: [] });
    slot.scores.push(a.score);
    slot.dates.push(a.date);
  }
  return Object.entries(by)
    .filter(([, v]) => v.pre && v.post)
    .map(([id, v]) => ({
      learnerId: Number(id), pre: mean(v.pre.scores), post: mean(v.post.scores),
      days: Math.max(1, Math.round((Math.max(...v.post.dates) - Math.min(...v.pre.dates)) / DAY)),
    }));
}

function PrePost() {
  const d = useAll();
  const [form, setForm] = useState({ learnerId: '', phase: 'pre', score: '', date: new Date().toISOString().slice(0, 10) });
  const [csv, setCsv] = useState('');
  const [msg, setMsg] = useState('');
  const [subj, setSubj] = useState('all');
  if (!d) return null;

  const pairs = pairedFromAssessments(d.assessments, subj);
  const t = pairedTTest(pairs.map((p) => p.pre), pairs.map((p) => p.post));
  const learnerById = Object.fromEntries(d.learners.map((l) => [l.id, l]));
  const eff = pairs.map((p) => ({ ...p, eff: efficiency(p.pre, p.post, p.days, 'week') }));

  // usage per learner (feature analysis)
  const usage = (id) => ({
    lessons: d.logs.filter((l) => l.learnerId === id && l.type === 'lesson_view').length,
    practice: d.logs.filter((l) => l.learnerId === id && l.type === 'practice').length,
    guidance: d.logs.filter((l) => l.learnerId === id && l.type === 'guidance').length,
    completed: d.progress.filter((p) => p.learnerId === id).length,
  });
  const featureCorr = [
    ['Lesson explanations (views)', 'lessons'],
    ['Practice exercises (attempts)', 'practice'],
    ['Answer guidance (opens)', 'guidance'],
    ['Amount of content done (lessons completed)', 'completed'],
  ].map(([label, k]) => ({
    label,
    r: pearson(eff.map((x) => usage(x.learnerId)[k]), eff.map((x) => x.eff)),
  }));

  function groupBy(field) {
    const g = {};
    for (const x of eff) {
      const key = learnerById[x.learnerId]?.[field] ?? 'unknown';
      (g[key] ||= []).push(x);
    }
    return Object.entries(g).map(([k, arr]) => ({
      k, n: arr.length, gain: mean(arr.map((a) => a.post - a.pre)), eff: mean(arr.map((a) => a.eff)),
    }));
  }

  async function add(e) {
    e.preventDefault();
    const score = Number(form.score);
    if (!form.learnerId || Number.isNaN(score) || score < 0 || score > 100) return setMsg('Choose a learner and enter a score from 0 to 100.');
    await db.assessments.add({ learnerId: Number(form.learnerId), phase: form.phase, subject: 'overall', score, date: new Date(form.date).getTime() });
    setMsg('Saved.');
    setForm((f) => ({ ...f, score: '' }));
  }

  async function importCsv() {
    // format: code,phase,score,date(YYYY-MM-DD)
    const byCode = Object.fromEntries(d.learners.map((l) => [l.username, l.id]));
    let ok = 0, bad = 0;
    for (const line of csv.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      const [code, phase, score, date] = line.split(',').map((s) => s.trim());
      const id = byCode[code?.toLowerCase()];
      const sc = Number(score);
      const ts = new Date(date).getTime();
      if (!id || !['pre', 'post'].includes(phase) || Number.isNaN(sc) || Number.isNaN(ts)) { bad++; continue; }
      await db.assessments.add({ learnerId: id, phase, subject: 'overall', score: sc, date: ts });
      ok++;
    }
    setMsg(`Imported ${ok} rows, skipped ${bad}.`);
    setCsv('');
  }

  return (
    <>
      <div className="card">
        <h2>Record an outside pre-test / post-test score (optional)</h2>
        <p className="muted">Scores from tests taken in the Hub are recorded automatically. Use this only for tests taken elsewhere.</p>
        <form onSubmit={add}>
          <div className="grid cols-4">
            <div><label htmlFor="pl">Learner</label>
              <select id="pl" value={form.learnerId} onChange={(e) => setForm({ ...form, learnerId: e.target.value })}>
                <option value="">Select…</option>
                {d.learners.map((l) => <option key={l.id} value={l.id}>{l.displayName} (@{l.username})</option>)}
              </select></div>
            <div><label htmlFor="ph">Phase</label>
              <select id="ph" value={form.phase} onChange={(e) => setForm({ ...form, phase: e.target.value })}>
                <option value="pre">Pre-test</option><option value="post">Post-test</option>
              </select></div>
            <div><label htmlFor="sc">Score (%)</label><input id="sc" type="number" min="0" max="100" step="0.1" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} /></div>
            <div><label htmlFor="dt">Date taken</label><input id="dt" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          </div>
          <button className="btn" style={{ marginTop: '.8rem' }}>Save score</button>
          {msg && <span className="muted" style={{ marginLeft: '.8rem' }}>{msg}</span>}
        </form>
        <details style={{ marginTop: '1rem' }}>
          <summary>Bulk import from CSV (username,phase,score,date)</summary>
          <textarea rows="4" placeholder="juan.cruz,pre,45,2027-02-01" value={csv} onChange={(e) => setCsv(e.target.value)} />
          <button type="button" className="btn secondary" style={{ marginTop: '.5rem' }} onClick={importCsv}>Import</button>
        </details>
      </div>

      <div className="card">
        <h2>Paired samples t-test</h2>
        <p className="muted">Pretest and posttest scores taken inside the Hub are used automatically. Choose a subject, or all subjects averaged per learner.</p>
        <label htmlFor="subj">Subject</label>
        <select id="subj" value={subj} onChange={(e) => setSubj(e.target.value)} style={{ maxWidth: 260 }}>
          <option value="all">All subjects (average per learner)</option>
          {SUBJECTS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        {!t ? <p className="muted">Need at least 2 learners with both a pre-test and a post-test score.</p> : (
          <div className="table-wrap"><table>
            <tbody>
              <tr><th>n (pairs)</th><td>{t.n}</td><th>df</th><td>{t.df}</td></tr>
              <tr><th>Mean pre-test</th><td>{fmt(t.meanPre)} (SD {fmt(t.sdPre)})</td><th>Mean post-test</th><td>{fmt(t.meanPost)} (SD {fmt(t.sdPost)})</td></tr>
              <tr><th>Mean gain</th><td>{fmt(t.meanDiff)}</td><th>SD of gains</th><td>{fmt(t.sdDiff)}</td></tr>
              <tr><th>t-value</th><td>{fmt(t.t, 3)}</td><th>p-value (two-tailed)</th><td>{fmtP(t.p)}</td></tr>
              <tr><th>Cohen's d</th><td>{fmt(t.cohensD)}</td><th>Decision (α = .05)</th><td><span className={`pill ${t.significant ? 'good' : 'warn'}`}>{t.significant ? 'Significant gain' : 'Not significant'}</span></td></tr>
            </tbody>
          </table></div>
        )}
      </div>

      <div className="card">
        <h2>Efficiency (dependent variable)</h2>
        <p className="muted">Efficiency = change in quantified proficiency ÷ change in time (percentage points per week).</p>
        {eff.length === 0 ? <p className="muted">No complete pairs yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Learner</th><th>Pre</th><th>Post</th><th>Gain</th><th>Weeks</th><th>Efficiency</th></tr></thead>
            <tbody>
              {eff.map((x) => (
                <tr key={x.learnerId}><td>{learnerById[x.learnerId]?.code}</td><td>{x.pre}</td><td>{x.post}</td><td>{fmt(x.post - x.pre, 1)}</td><td>{fmt(x.days / 7, 1)}</td><td>{fmt(x.eff)}</td></tr>
              ))}
              <tr><th colSpan="5">Mean efficiency</th><th>{fmt(mean(eff.map((x) => x.eff)))}</th></tr>
            </tbody>
          </table></div>
        )}
      </div>

      {eff.length >= 3 && (
        <>
          <div className="card">
            <h2>Which Hub features best describe efficiency?</h2>
            <p className="muted">Pearson r between each feature's usage and learner efficiency (exploratory; small samples are unstable).</p>
            <div className="table-wrap"><table>
              <thead><tr><th>Feature / usage</th><th>r with efficiency</th></tr></thead>
              <tbody>{featureCorr.map((f) => <tr key={f.label}><td>{f.label}</td><td>{fmt(f.r)}</td></tr>)}</tbody>
            </table></div>
          </div>
          <div className="card">
            <h2>Moderator variables</h2>
            <p className="muted">Effects on use of the Hub (prior academic history, socio-economic background) and on post-test results (device used).</p>
            {[['prior', 'Prior academic history'], ['ses', 'Socio-economic background'], ['device', 'Device used']].map(([f, label]) => (
              <div key={f} style={{ marginBottom: '1rem' }}>
                <h3>{label}</h3>
                <div className="table-wrap"><table>
                  <thead><tr><th>Group</th><th>n</th><th>Mean gain</th><th>Mean efficiency</th></tr></thead>
                  <tbody>{groupBy(f).map((g) => <tr key={g.k}><td>{g.k}</td><td>{g.n}</td><td>{fmt(g.gain)}</td><td>{fmt(g.eff)}</td></tr>)}</tbody>
                </table></div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Usage logs
function Usage() {
  const d = useAll();
  if (!d) return null;
  const rows = d.learners.map((l) => {
    const logs = d.logs.filter((x) => x.learnerId === l.id);
    const days = new Set(logs.map((x) => new Date(x.at).toDateString()));
    const att = d.attempts.filter((a) => a.learnerId === l.id);
    return {
      code: l.username, device: l.device,
      sessions: logs.filter((x) => x.type === 'session_start').length,
      lessons: logs.filter((x) => x.type === 'lesson_view').length,
      practice: att.length,
      acc: att.length ? (att.filter((a) => a.correct).length / att.length) * 100 : NaN,
      guidance: logs.filter((x) => x.type === 'guidance').length,
      active: days.size,
      completed: d.progress.filter((p) => p.learnerId === l.id).length,
    };
  });
  const byDevice = {};
  for (const r of rows) (byDevice[r.device] ||= []).push(r);
  return (
    <>
      <div className="card">
        <h2>Engagement per learner</h2>
        <p className="muted">Usage logs monitor engagement over the 4–8 week trial.</p>
        <div className="table-wrap"><table>
          <thead><tr><th>Code</th><th>Device</th><th>Sessions</th><th>Active days</th><th>Lesson views</th><th>Lessons done</th><th>Practice</th><th>Accuracy %</th><th>Guidance opens</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.code}><td>{r.code}</td><td>{r.device}</td><td>{r.sessions}</td><td>{r.active}</td><td>{r.lessons}</td><td>{r.completed}</td><td>{r.practice}</td><td>{fmt(r.acc, 0)}</td><td>{r.guidance}</td></tr>)}</tbody>
        </table></div>
      </div>
      <div className="card">
        <h2>Cross-device usage</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Device</th><th>Learners</th><th>Mean lesson views</th><th>Mean practice accuracy %</th></tr></thead>
          <tbody>{Object.entries(byDevice).map(([k, a]) => <tr key={k}><td>{k}</td><td>{a.length}</td><td>{fmt(mean(a.map((x) => x.lessons)))}</td><td>{fmt(mean(a.map((x) => x.acc).filter((x) => !Number.isNaN(x))), 0)}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Survey results
function SurveyResults() {
  const d = useAll();
  if (!d) return null;
  const items = SURVEY_ITEMS.map((i) => {
    const v = d.surveys.map((s) => s.answers[i.id]).filter((x) => x != null);
    return { ...i, m: mean(v), s: sd(v), n: v.length };
  });
  const parts = [...new Set(items.map((i) => i.part))];
  const matrix = d.surveys.map((s) => SURVEY_ITEMS.map((i) => s.answers[i.id]));
  const alpha = cronbachAlpha(matrix);
  return (
    <>
      <div className="card">
        <h2>Likert-scale results (1–5)</h2>
        <p className="muted">Mean and standard deviation per item, as specified for the perception survey. Responses: {d.surveys.length}.</p>
        {parts.map((p) => {
          const its = items.filter((i) => i.part === p);
          const pm = mean(its.filter((i) => !Number.isNaN(i.m)).map((i) => i.m));
          return (
            <div key={p} style={{ marginBottom: '1.2rem' }}>
              <h3>{p} — mean {fmt(pm)} <span className="pill">{likertLabel(pm)}</span></h3>
              <div className="table-wrap"><table>
                <thead><tr><th>Item</th><th>Mean</th><th>SD</th><th>Interpretation</th></tr></thead>
                <tbody>{its.map((i) => <tr key={i.id}><td>{i.text}</td><td>{fmt(i.m)}</td><td>{fmt(i.s)}</td><td>{likertLabel(i.m)}</td></tr>)}</tbody>
              </table></div>
            </div>
          );
        })}
      </div>
      <div className="card">
        <h2>Internal consistency of the survey</h2>
        <p>Cronbach's α = <strong>{fmt(alpha, 3)}</strong> <span className="pill">{interpretAlpha(alpha)}</span></p>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Qualitative
function Qualitative() {
  const d = useAll();
  const [text, setText] = useState('');
  const [theme, setTheme] = useState(THEMES[0]);
  const [source, setSource] = useState('focus-group');
  if (!d) return null;
  const counts = THEMES.map((t) => [t, d.qualitative.filter((q) => q.theme === t).length]);
  return (
    <>
      <div className="card">
        <h2>Add focus-group / interview note</h2>
        <p className="muted">Thematic analysis: tag each response with a theme. Do not record names.</p>
        <label htmlFor="src">Source</label>
        <select id="src" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="focus-group">Focus group discussion</option>
          <option value="interview">Semi-structured interview</option>
          <option value="open-ended">Open-ended response</option>
        </select>
        <label htmlFor="th">Theme</label>
        <select id="th" value={theme} onChange={(e) => setTheme(e.target.value)}>{THEMES.map((t) => <option key={t}>{t}</option>)}</select>
        <label htmlFor="tx">Response / quote</label>
        <textarea id="tx" rows="3" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" style={{ marginTop: '.6rem' }} disabled={!text.trim()} onClick={async () => {
          await db.qualitative.add({ learnerId: null, theme, source, text: text.trim(), at: Date.now() });
          setText('');
        }}>Add</button>
      </div>
      <div className="card">
        <h2>Theme frequency</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Theme</th><th>Responses</th></tr></thead>
          <tbody>{counts.map(([t, n]) => <tr key={t}><td>{t}</td><td>{n}</td></tr>)}</tbody>
        </table></div>
      </div>
      <div className="card">
        <h2>All responses</h2>
        {d.qualitative.length === 0 && <p className="muted">Nothing yet.</p>}
        {[...d.qualitative].reverse().map((q) => (
          <p key={q.id}><span className="pill">{q.theme}</span> <span className="muted">{q.source}</span><br />{q.text}</p>
        ))}
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Pilot
function Pilot() {
  const rows = useLiveQuery(() => db.pilot.toArray(), [], []);
  const [name, setName] = useState('Pre/Post test items');
  const [raw, setRaw] = useState('');
  const [result, setResult] = useState(null);

  function parse(text) {
    return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[,\t ]+/).map(Number));
  }
  function run() {
    const m = parse(raw);
    const k = m[0]?.length;
    if (!k || m.some((r) => r.length !== k || r.some(Number.isNaN))) return setResult({ err: 'Each row must have the same number of numeric items.' });
    setResult({ alpha: cronbachAlpha(m), n: m.length, k });
  }
  return (
    <>
      <div className="card">
        <h2>Cronbach's alpha (pilot test)</h2>
        <p className="muted">
          Pilot the pre/post test and questionnaire with ALS learners who are not in the main sample. Paste one row per respondent, one column per item
          (correct = 1 / incorrect = 0 for tests, or Likert 1–5).
        </p>
        <label htmlFor="pn">Instrument name</label>
        <input id="pn" value={name} onChange={(e) => setName(e.target.value)} />
        <label htmlFor="pr">Data</label>
        <textarea id="pr" rows="7" placeholder={'1,0,1,1,0\n1,1,1,0,0\n0,0,1,0,0'} value={raw} onChange={(e) => setRaw(e.target.value)} />
        <div className="row" style={{ marginTop: '.6rem' }}>
          <button className="btn" onClick={run}>Compute α</button>
          {result && !result.err && (
            <button className="btn ghost" onClick={() => db.pilot.add({ instrument: name, alpha: result.alpha, n: result.n, k: result.k, at: Date.now() })}>Save result</button>
          )}
        </div>
        {result?.err && <p style={{ color: 'var(--bad)' }}>{result.err}</p>}
        {result && !result.err && (
          <p style={{ marginTop: '.6rem' }}>α = <strong>{fmt(result.alpha, 3)}</strong> <span className="pill">{interpretAlpha(result.alpha)}</span> <span className="muted">({result.n} respondents, {result.k} items)</span></p>
        )}
      </div>
      <div className="card">
        <h2>Saved pilot results</h2>
        {rows.length === 0 ? <p className="muted">None yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Instrument</th><th>n</th><th>Items</th><th>α</th><th>Interpretation</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td>{r.instrument}</td><td>{r.n}</td><td>{r.k}</td><td>{fmt(r.alpha, 3)}</td><td>{interpretAlpha(r.alpha)}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Data
export function DataTab() {
  const [msg, setMsg] = useState('');
  async function csvExport(table, name) {
    const rows = await db[table].toArray();
    if (!rows.length) return setMsg(`${name}: no rows.`);
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    download(`${name}.csv`, toCsv([cols, ...rows.map((r) => cols.map((c) => (typeof r[c] === 'object' ? JSON.stringify(r[c]) : r[c])))]), 'text/csv');
  }
  return (
    <>
      <div className="card">
        <h2>Export</h2>
        <p className="muted">All data lives only in this browser's local database (IndexedDB). Export regularly as a backup. Exports contain anonymous codes only.</p>
        <div className="row">
          <button className="btn" onClick={async () => download('als-hub-backup.json', JSON.stringify(await exportAll(), null, 2), 'application/json')}>Full backup (JSON)</button>
          {['learners', 'usageLogs', 'attempts', 'assessments', 'surveys', 'qualitative'].map((t) => (
            <button key={t} className="btn secondary" onClick={() => csvExport(t, t)}>{t}.csv</button>
          ))}
        </div>
        {msg && <p className="muted">{msg}</p>}
      </div>
      <div className="card">
        <h2>Restore from backup</h2>
        <input type="file" accept="application/json" onChange={async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          try { await importAll(JSON.parse(await f.text())); setMsg('Backup restored.'); } catch { setMsg('That file could not be read.'); }
        }} />
      </div>
      <div className="card">
        <h2>Delete all data</h2>
        <p className="muted">Permanently removes every record from this device (e.g., a participant withdraws, or the study ends).</p>
        <button className="btn danger" onClick={async () => { if (confirm('Delete ALL data on this device? This cannot be undone.')) { await wipeAll(); localStorage.removeItem('als-hub-session'); location.reload(); } }}>Delete everything</button>
      </div>
    </>
  );
}
