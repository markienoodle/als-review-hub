import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db.js';
import { draftSummary, DEFAULT_ESSAY_PROMPT } from '../lib/essay.js';
import { SUBJECTS } from '../lib/content.js';
import { KINDS, kindOf } from '../lib/journey.js';
import { go, href } from '../lib/router.js';

const uid = () => Math.random().toString(36).slice(2, 8);
const subjName = (id) => SUBJECTS.find((s) => s.id === id)?.name || id;

// ---------------------------------------------------------------- Resources list
export function Resources() {
  const mods = useLiveQuery(() => db.modules.orderBy('createdAt').reverse().toArray(), [], []);
  const exams = useLiveQuery(() => db.exams.toArray(), [], []);
  return (
    <>
      <div className="hero">
        <h1>📚 Resources</h1>
        <p>Add reading modules, practice tests, pretests and posttests. Write them in the Word format, upload the file, and the Hub builds the questions.</p>
        <a className="btn" href={href('upload')}>＋ Add a module</a>
      </div>
      {mods.length === 0 && <div className="card empty"><div className="big">📄</div><p><strong>No modules yet.</strong></p><p>Download the Word format, fill it in, and upload it to create your first test.</p><a className="btn" href={href('upload')}>Add a module</a></div>}
      {mods.map((m) => {
        const n = exams.filter((e) => e.moduleId === m.id).length;
        const k = KINDS.find((x) => x.id === kindOf(m));
        return (
          <div className="card" key={m.id}>
            <div className="list-item">
              <div className="main">
                <h2>{m.title}</h2>
                <p className="muted" style={{ margin: '0 0 .3rem' }}>
                  {subjName(m.subject)} · {m.passages.length} passage{m.passages.length > 1 ? 's' : ''} · {m.passages.reduce((s, p) => s + p.questions.length, 0)} questions · {n} student attempt{n === 1 ? '' : 's'}
                </p>
                <span className="pill">{k.icon} {k.label}</span>{' '}
                <span className={`pill ${m.published ? 'good' : 'warn'}`}>{m.published ? 'Published' : 'Draft (hidden from students)'}</span>
              </div>
              <div className="row">
                <button className="btn secondary" onClick={() => db.modules.update(m.id, { published: m.published ? 0 : 1 })}>{m.published ? 'Unpublish' : 'Publish'}</button>
                <a className="btn" href={href('upload', m.id)}>Edit</a>
                <button className="btn ghost" onClick={() => { if (confirm(`Delete "${m.title}" and all student attempts for it?`)) { db.modules.delete(m.id); db.exams.where('moduleId').equals(m.id).delete(); db.assessments.filter((a) => a.moduleId === m.id).delete(); } }}>Delete</button>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------- Upload / edit
export function Upload({ moduleId }) {
  const existing = useLiveQuery(async () => (moduleId ? db.modules.get(Number(moduleId)) : null), [moduleId], undefined);
  const [draft, setDraft] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [paste, setPaste] = useState('');

  if (moduleId && existing === undefined) return null;
  const mod = draft || (moduleId ? existing : null);

  async function onFile(e) {
    const f = e.target.files[0];
    if (!f) return;
    setBusy(true); setErr('');
    try {
      let r;
      if (/\.docx$/i.test(f.name)) {
        const { parseDocx } = await import('../lib/docxParser.js');
        r = await parseDocx(await f.arrayBuffer(), { fileName: f.name });
      } else if (/\.pdf$/i.test(f.name) || /\.txt$/i.test(f.name)) {
        const { parseFile } = await import('../lib/pdfImport.js');
        r = await parseFile(f);
      } else throw new Error('Please upload a Word (.docx) file made from the Module Format.');
      setDraft({ title: r.title, intro: r.intro, subject: 'english', kind: 'practice', passages: r.passages, published: 0, source: f.name });
      setWarnings(r.warnings);
    } catch (x) { setErr(x.message); } finally { setBusy(false); e.target.value = ''; }
  }
  async function onPaste() {
    const { parseText } = await import('../lib/pdfImport.js');
    const r = parseText(paste);
    setDraft({ title: r.title, intro: r.intro, subject: 'english', kind: 'practice', passages: r.passages, published: 0, source: 'pasted text' });
    setWarnings(r.warnings);
  }

  if (!mod) {
    return (
      <>
        <a className="btn ghost small" href={href('resources')}>← Resources</a>
        <div className="card" style={{ marginTop: '.8rem' }}>
          <h1>Add a module</h1>
          <div className="callout">
            <strong>Step 1.</strong> Download the format and fill it in. <strong>Step 2.</strong> Upload it here. <strong>Step 3.</strong> Check the result, choose the subject and type, then publish.
            <div className="row" style={{ marginTop: '.6rem' }}>
              <a className="btn secondary small" href="Module_Format.docx" download>⬇️ Module Format (.docx)</a>
              <a className="btn secondary small" href="Sample_Module.docx" download>⬇️ Filled-in sample (.docx)</a>
            </div>
          </div>
          <label htmlFor="file">Upload your Word file</label>
          <input id="file" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={onFile} />
          {busy && <p className="muted">Reading the file…</p>}
          {err && <div className="callout bad" role="alert">{err}</div>}
        </div>

        <div className="card">
          <h2>How the format is read</h2>
          <ul style={{ paddingLeft: '1.2rem' }}>
            <li><strong>Title</strong> on the first line, then the <strong>Reading material</strong> (as many paragraphs as you need).</li>
            <li>Then <strong>one table per question</strong> with the rows: <em>Question, Choice A–D, Correct answer</em> (write the answer’s text), <em>Correct answer explanation</em>, and <em>Wrong answer explanation 1–3</em>.</li>
            <li>The wrong-answer explanations go to the wrong choices <strong>in order</strong>: 1 = the first wrong choice, 2 = the second, 3 = the third. Leave <code>x</code> to skip.</li>
            <li>To add more questions for the same reading, add more tables. To add another reading, type a new Title and Reading material, then its tables.</li>
            <li><strong>Essay / summary question:</strong> a table with just <em>Question</em> and <em>Model answer</em> rows.</li>
            <li>Students see the explanations only <strong>after</strong> they answer.</li>
          </ul>
        </div>

        <details className="card">
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Other ways to add (PDF or pasted text)</summary>
          <p className="muted">PDFs laid out like the sample reading test (Passage → numbered questions → Answer Key) are also supported.</p>
          <input type="file" accept="application/pdf,.pdf,.txt" onChange={onFile} />
          <label htmlFor="paste">…or paste the text</label>
          <textarea id="paste" rows="8" value={paste} onChange={(e) => setPaste(e.target.value)} />
          <button className="btn" style={{ marginTop: '.6rem' }} disabled={!paste.trim()} onClick={onPaste}>Read text</button>
        </details>
      </>
    );
  }
  return <Editor mod={mod} isNew={!moduleId} warnings={warnings} />;
}

function Editor({ mod: initial, isNew, warnings }) {
  const [m, setM] = useState(() => JSON.parse(JSON.stringify(initial)));
  const touch = (fn) => setM((p) => { const c = JSON.parse(JSON.stringify(p)); fn(c); return c; });

  const problems = [];
  if (!m.title.trim()) problems.push('The module needs a title');
  if (!m.passages.length) problems.push('The module has no passages');
  m.passages.forEach((p) => {
    if (!p.questions.length) problems.push(`${p.title}: no questions`);
    p.questions.forEach((q) => {
      if (!q.prompt.trim()) problems.push(`${p.title}: question ${q.number} is empty`);
      if (q.type === 'mcq' && (!q.answer || !q.options.some((o) => o.key === q.answer))) problems.push(`${p.title}: question ${q.number} has no correct answer selected`);
      if (q.type === 'mcq' && q.options.length < 2) problems.push(`${p.title}: question ${q.number} needs at least 2 choices`);
    });
  });

  async function save(publish) {
    const rec = { ...m, published: publish ? 1 : m.published ? 1 : 0, updatedAt: Date.now() };
    if (isNew && !rec.id) { delete rec.id; rec.createdAt = Date.now(); rec.id = await db.modules.add(rec); }
    else await db.modules.put(rec);
    go('resources');
  }

  return (
    <>
      <a className="btn ghost small" href={href('resources')}>← Resources</a>
      <div className="card" style={{ marginTop: '.8rem' }}>
        <h1>{isNew ? 'Check your module' : 'Edit module'}</h1>
        {warnings?.length > 0 && <div className="callout warn"><strong>Please check:</strong><ul style={{ margin: '.3rem 0 0 1.1rem' }}>{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
        {!warnings?.length && isNew && <div className="callout good">✅ Read with no problems: {m.passages.length} passage{m.passages.length > 1 ? 's' : ''}, {m.passages.reduce((s, p) => s + p.questions.length, 0)} questions.</div>}
        <label htmlFor="mt">Module title</label>
        <input id="mt" value={m.title} onChange={(e) => touch((c) => { c.title = e.target.value; })} />
        <div className="grid cols-2">
          <div>
            <label htmlFor="ms">Subject</label>
            <select id="ms" value={m.subject} onChange={(e) => touch((c) => { c.subject = e.target.value; })}>
              {SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="mk">Type</label>
            <select id="mk" value={kindOf(m)} onChange={(e) => touch((c) => { c.kind = e.target.value; })}>
              {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </div>
        </div>
        <p className="muted" style={{ marginTop: '.4rem' }}>
          {kindOf(m) === 'pretest' && 'Students take this before starting the subject. Answers are not revealed.'}
          {kindOf(m) === 'posttest' && 'Unlocks after students finish the subject’s lessons and practice. Answers are not revealed while testing.'}
          {kindOf(m) === 'practice' && 'Answers and explanations appear right after the student answers each question.'}
        </p>
        <label htmlFor="mi">Instructions (optional)</label>
        <textarea id="mi" rows="2" value={m.intro || ''} onChange={(e) => touch((c) => { c.intro = e.target.value; })} />
      </div>

      {m.passages.map((p, pi) => (
        <div className="card" key={p.id}>
          <div className="row between">
            <h2 style={{ margin: 0 }}>Reading {pi + 1}</h2>
            <button className="btn ghost small" onClick={() => { if (confirm('Remove this reading and its questions?')) touch((c) => { c.passages.splice(pi, 1); }); }}>Remove</button>
          </div>
          <label htmlFor={`pt${pi}`}>Title</label>
          <input id={`pt${pi}`} value={p.title} onChange={(e) => touch((c) => { c.passages[pi].title = e.target.value; })} />
          <label htmlFor={`px${pi}`}>Reading material <span className="field-hint">(blank line = new paragraph)</span></label>
          <textarea id={`px${pi}`} rows="7" value={p.text} onChange={(e) => touch((c) => { c.passages[pi].text = e.target.value; })} />

          <div className="section-title"><h3>Questions ({p.questions.length})</h3></div>
          {p.questions.map((q, qi) => (
            <div className="qcard" key={q.id}>
              <div className="row between">
                <span className="pill">{q.type === 'essay' ? 'Essay / summary' : 'Multiple choice'} · #{qi + 1}</span>
                <button className="btn ghost small" onClick={() => touch((c) => { c.passages[pi].questions.splice(qi, 1); })}>Remove</button>
              </div>
              <label htmlFor={`q${pi}-${qi}`}>Question</label>
              <textarea id={`q${pi}-${qi}`} rows="2" value={q.prompt} onChange={(e) => touch((c) => { c.passages[pi].questions[qi].prompt = e.target.value; })} />
              {q.type === 'mcq' ? (
                <>
                  <label>Choices — tick the correct one, and add an explanation for each wrong one</label>
                  {q.options.map((o, oi) => (
                    <div key={oi} style={{ marginBottom: '.6rem' }}>
                      <div className="opt-edit">
                        <input type="radio" name={`ans-${pi}-${qi}`} checked={q.answer === o.key} onChange={() => touch((c) => { c.passages[pi].questions[qi].answer = o.key; })} aria-label={`Choice ${o.key} is correct`} />
                        <span className="k">{o.key}</span>
                        <input value={o.text} onChange={(e) => touch((c) => { c.passages[pi].questions[qi].options[oi].text = e.target.value; })} aria-label={`Choice ${o.key} text`} />
                      </div>
                      {q.answer !== o.key && (
                        <input style={{ marginLeft: '2.6rem', width: 'calc(100% - 2.6rem)', minHeight: 40, fontSize: '.9rem' }} placeholder="Why this choice is wrong (shown if a student picks it)" value={o.explain || ''}
                          onChange={(e) => touch((c) => { c.passages[pi].questions[qi].options[oi].explain = e.target.value; })} aria-label={`Why choice ${o.key} is wrong`} />
                      )}
                    </div>
                  ))}
                  <label htmlFor={`r${pi}-${qi}`}>Why the correct answer is right</label>
                  <textarea id={`r${pi}-${qi}`} rows="2" value={q.reveal || ''} onChange={(e) => touch((c) => { c.passages[pi].questions[qi].reveal = e.target.value; })} />
                </>
              ) : (
                <>
                  <label htmlFor={`m${pi}-${qi}`}>Model summary (shown after the student submits)</label>
                  <textarea id={`m${pi}-${qi}`} rows="4" value={q.modelAnswer || ''} onChange={(e) => touch((c) => { c.passages[pi].questions[qi].modelAnswer = e.target.value; })} />
                  <div className="row">
                    <button className="btn secondary small" onClick={() => touch((c) => { c.passages[pi].questions[qi].modelAnswer = draftSummary(c.passages[pi].text, 3); })}>✨ Suggest a draft from the reading</button>
                    <div style={{ width: 120 }}><label htmlFor={`pts${pi}-${qi}`} style={{ margin: 0 }}>Points</label><input id={`pts${pi}-${qi}`} type="number" min="1" max="20" value={q.points ?? 5} onChange={(e) => touch((c) => { c.passages[pi].questions[qi].points = Number(e.target.value) || 1; })} /></div>
                  </div>
                </>
              )}
            </div>
          ))}
          <button className="btn secondary" onClick={() => touch((c) => {
            const qs = c.passages[pi].questions;
            qs.push({ id: `${p.id}-e${uid()}`, number: qs.length + 1, type: 'essay', prompt: DEFAULT_ESSAY_PROMPT, modelAnswer: draftSummary(p.text, 3), points: 5 });
          })}>＋ Add summary-writing (essay) question</button>
        </div>
      ))}

      {problems.length > 0 && <div className="callout warn"><strong>Fix before publishing:</strong><ul style={{ margin: '.3rem 0 0 1.1rem' }}>{problems.slice(0, 8).map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
      <div className="row">
        <button className="btn" onClick={() => save(false)} disabled={!m.title.trim()}>💾 Save {initial.published ? '' : 'as draft'}</button>
        <button className="btn good" disabled={problems.length > 0} onClick={() => save(true)}>🚀 Save &amp; publish to students</button>
      </div>
    </>
  );
}
