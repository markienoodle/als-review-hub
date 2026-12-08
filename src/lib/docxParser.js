// Parser for the "Module Format" Word template:
//
//   Title                      ← first line(s) before a question table
//   Reading material           ← the lines that follow
//   ┌ Question                | …                      ┐ one 2-column table per question
//   │ Choice A … Choice D     | …                      │
//   │ Correct answer          | (the answer's text)    │
//   │ Correct answer explanation | …                   │
//   └ Wrong answer explanation 1..3 | …                ┘ (one for each wrong choice, in order)
//
// A new Title + Reading material block after some tables starts the next passage.
// Essay / summary question: a table with "Question" and "Model answer" rows and no choices.
import JSZip from 'jszip';

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
const isPlaceholder = (v) => !clean(v) || /^x+$/i.test(clean(v));

function kids(node, name) {
  const out = [];
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.nodeName === name) out.push(c);
  return out;
}

function paraText(p) {
  let s = '';
  const walk = (n) => {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue;
      if (c.nodeName === 'w:t') s += c.textContent;
      else if (c.nodeName === 'w:tab') s += ' ';
      else if (c.nodeName === 'w:br' || c.nodeName === 'w:cr') s += '\n';
      else if (c.nodeName !== 'w:pPr' && c.nodeName !== 'w:rPr') walk(c);
    }
  };
  walk(p);
  return s;
}

function cellText(tc) {
  return kids(tc, 'w:p').map(paraText).join('\n').replace(/[ \t]+\n/g, '\n').trim();
}

function tableRows(tbl) {
  const rows = [];
  for (const tr of kids(tbl, 'w:tr')) {
    const cells = kids(tr, 'w:tc').map(cellText);
    if (cells.length >= 2) rows.push([cells[0], cells.slice(1).join('\n')]);
  }
  return rows;
}

const norm = (s) => clean(s).toLowerCase().replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/^[([]?[a-f][)\].:]\s+/, '').replace(/[\s.!?;:]+$/, '');

function parseQuestion(rows, pid, number, warn) {
  const f = { choices: {}, wrong: [] };
  for (const [labelRaw, value] of rows) {
    const label = clean(labelRaw).toLowerCase().replace(/[:：]$/, '');
    let m;
    if (label === 'question') f.question = clean(value);
    else if ((m = /^choice\s*([a-f])$/.exec(label))) f.choices[m[1].toUpperCase()] = clean(value);
    else if (label === 'correct answer') f.correct = clean(value);
    else if (/^correct answer explanation$/.test(label)) f.correctExplain = value.trim();
    else if ((m = /^wrong answer explanation\s*(\d+)$/.exec(label))) f.wrong[Number(m[1]) - 1] = value.trim();
    else if (/^(model|sample)\s+(answer|summary)$/.test(label)) f.model = value.trim();
    else if (label === 'points') f.points = Number(value) || undefined;
  }
  const id = `${pid}-q${number}`;
  const where = `${pid.replace('p', 'Passage ')}, question ${number}`;
  if (!f.question) { warn(`${where}: the Question row is empty.`); }

  const letters = Object.keys(f.choices).filter((k) => f.choices[k]).sort();
  if (!letters.length && f.model !== undefined) {
    return { id, number, type: 'essay', prompt: f.question || '', modelAnswer: f.model, points: f.points ?? 5 };
  }
  const options = letters.map((k) => ({ key: k, text: f.choices[k] }));
  if (options.length < 2) warn(`${where}: needs at least two choices.`);

  let answer = '';
  if (f.correct) {
    const hit = options.filter((o) => norm(o.text) === norm(f.correct));
    if (hit.length === 1) answer = hit[0].key;
    else {
      const m = /^(?:choice\s*)?\(?([a-f])\)?[.:]?$/i.exec(clean(f.correct));
      if (m && options.some((o) => o.key === m[1].toUpperCase())) answer = m[1].toUpperCase();
      else if (hit.length > 1) warn(`${where}: the correct answer matches more than one choice — pick it in the review step.`);
      else warn(`${where}: the Correct answer text "${f.correct.slice(0, 40)}" does not match any choice — pick it in the review step.`);
    }
  } else warn(`${where}: no Correct answer given.`);

  const wrongOpts = options.filter((o) => o.key !== answer);
  wrongOpts.forEach((o, i) => { if (!isPlaceholder(f.wrong[i])) o.explain = f.wrong[i]; });

  return {
    id, number, type: 'mcq', prompt: f.question || '', options, answer,
    reveal: isPlaceholder(f.correctExplain) ? '' : f.correctExplain, points: f.points ?? 1,
  };
}

export function parseDocxDom(doc, { fileName = '' } = {}) {
  const warnings = [];
  const body = doc.getElementsByTagName('w:body')[0];
  if (!body) throw new Error('This file has no readable content.');

  const passages = [];
  let pending = [];
  let current = null;

  const startPassage = () => {
    const lines = pending.map((l) => l.replace(/^\s*(title|reading material)\s*[:：]\s*/i, ''));
    const n = passages.length + 1;
    let title = `Passage ${n}`;
    let text = '';
    if (lines.length >= 2) { title = clean(lines[0]) || title; text = lines.slice(1).join('\n\n'); }
    else if (lines.length === 1) { text = lines[0]; }
    current = { id: `p${n}`, title, text, questions: [] };
    passages.push(current);
    pending = [];
  };

  for (let n = body.firstChild; n; n = n.nextSibling) {
    if (n.nodeType !== 1) continue;
    if (n.nodeName === 'w:p') {
      const t = paraText(n).trim();
      if (!t || /^module format$/i.test(t)) continue;
      // a paragraph after questions begins the next passage
      if (current && current.questions.length && !pending.length) { /* new block */ }
      pending.push(t);
    } else if (n.nodeName === 'w:tbl') {
      const rows = tableRows(n);
      if (!rows.length) continue;
      if (pending.length || !current) startPassage();
      const q = parseQuestion(rows, current.id, current.questions.length + 1, (w) => warnings.push(w));
      current.questions.push(q);
    }
  }
  if (pending.length) warnings.push('Some text after the last question table was ignored (no questions follow it).');

  passages.forEach((p) => {
    if (!p.questions.length) warnings.push(`${p.title}: no question tables found.`);
    if (!p.text) warnings.push(`${p.title}: no reading material found.`);
  });
  if (!passages.length) warnings.push('No question tables were found. Make sure each question uses the table from the Module Format file.');

  const title = passages[0]?.title && !/^passage \d+$/i.test(passages[0].title) ? passages[0].title : clean(fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')) || 'Untitled module';
  return { title, intro: '', passages, warnings };
}

export async function parseDocx(arrayBuffer, { fileName = '', DOMParserCtor = globalThis.DOMParser } = {}) {
  let zip;
  try { zip = await JSZip.loadAsync(arrayBuffer); } catch { throw new Error('This file could not be opened. Please upload a Word (.docx) file.'); }
  const f = zip.file('word/document.xml');
  if (!f) throw new Error('This does not look like a Word (.docx) file.');
  const xml = await f.async('string');
  const doc = new DOMParserCtor().parseFromString(xml, 'text/xml');
  return parseDocxDom(doc, { fileName });
}
