// Parses reading-comprehension modules (passages + multiple-choice items + answer key,
// optionally essay prompts with model answers) into a structured questionnaire.
//
// Input: "layout lines" from pdfLayout.js. Output: { title, intro, passages[], warnings[] }.

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const RE_PASSAGE = /^\s*Passage\s+(\d+)\b\s*[:.\-–—]?\s*(.*)$/i;
const RE_SECTION = /^\s*(Multiple[\s-]*Choice|Essay(?:\s+Writing)?|Short\s+Answer|Summary\s+Writing)\s*[:.\-–—]/i;
const RE_KEY = /^\s*Answer\s+Key\b\s*[:.\-–—]?\s*(.*)$/i;
const RE_QNUM = /^\s*(\d{1,3})\.\s+(\S.*)$/;
const RE_PAGE_NO = /^\s*(?:page\s+)?\d+\s*(?:of\s*\d+)?\s*$/i;
const RE_NOTE = /\bitems?\s+\d+\s*[-–]\s*\d+/i; // e.g. "This test flows from basic recall (items 1-4) ..."

const clean = (s) => s.replace(/\s+/g, ' ').trim();

function indexOfChar(line, idx) {
  return line.cx[idx] ?? idx * 5;
}

/** Find option markers (A. / b) / "B Text") in one line. Returns [{letter, start, textStart, x}] */
function findMarkers(line, used, allowFirstOnly) {
  const t = line.text;
  const found = [];
  const re = /(^|\s{2,}|^\s+)([A-Fa-f])(?:([.)])|(?=\s+[A-Z]))(\s*)/g;
  let m;
  while ((m = re.exec(t))) {
    const letter = m[2].toUpperCase();
    const hasDot = !!m[3];
    const start = m.index + m[1].length;
    const textStart = m.index + m[0].length;
    found.push({ letter, hasDot, start, textStart, x: indexOfChar(line, start) });
  }
  // keep only letters in order of expectation & unused
  const out = [];
  const seen = new Set(used);
  for (const f of found) {
    if (seen.has(f.letter)) continue;
    const expectedFirst = used.length === 0 && out.length === 0;
    if (expectedFirst && f.letter !== 'A') continue;
    if (!f.hasDot && used.length === 0 && out.length === 0) continue; // first marker must look like "A."
    seen.add(f.letter);
    out.push(f);
  }
  return allowFirstOnly ? out.slice(0, 1) : out;
}

function parseOptions(blockLines) {
  // blockLines: lines after the question number line (including remainder of stem)
  const stem = [];
  const options = []; // {letter, x, text}
  let started = false;
  for (const ln of blockLines) {
    const used = options.map((o) => o.letter);
    const marks = findMarkers(ln, used, false);
    if (!started) {
      if (marks.length && marks[0].letter === 'A') started = true;
      else { stem.push(ln.text.trim()); continue; }
    }
    if (marks.length) {
      // text before first marker on the line is a continuation (rare) — attach to nearest option
      for (let i = 0; i < marks.length; i++) {
        const mk = marks[i];
        const end = i + 1 < marks.length ? marks[i + 1].start : ln.text.length;
        options.push({ letter: mk.letter, x: mk.x, text: clean(ln.text.slice(mk.textStart, end)) });
      }
    } else if (options.length) {
      // continuation line of a wrapped option: use its x to pick the column
      const cx = ln.x;
      let best = null;
      for (let i = options.length - 1; i >= 0; i--) {
        if (options[i].x <= cx + 2) {
          if (best === null || options[i].x > options[best].x) best = i;
        }
      }
      if (best === null) best = options.length - 1;
      options[best].text = clean(`${options[best].text} ${ln.text}`);
    }
  }
  options.sort((a, b) => a.letter.localeCompare(b.letter));
  return { stem: clean(stem.join(' ')), options };
}

/** Split lines into numbered blocks, requiring sequential numbers to avoid false splits. */
function splitNumbered(lines, startAt = 1) {
  const blocks = [];
  let expected = null;
  let cur = null;
  for (const ln of lines) {
    const m = RE_QNUM.exec(ln.text);
    if (m) {
      const n = Number(m[1]);
      if (expected === null || n === expected) {
        cur = { number: n, first: m[2], lines: [] };
        blocks.push(cur);
        expected = n + 1;
        continue;
      }
    }
    if (cur) cur.lines.push(ln);
  }
  return blocks;
}

function joinParagraphs(lines) {
  const xs = lines.filter((l) => l.text.trim()).map((l) => l.x ?? 0);
  if (!xs.length) return '';
  const base = Math.min(...xs);
  const paras = [];
  let cur = [];
  const flush = () => { if (cur.length) { paras.push(clean(cur.join(' '))); cur = []; } };
  lines.forEach((l, i) => {
    if (!l.text.trim()) { flush(); return; }
    const indented = (l.x ?? 0) - base > 15;
    const bigGap = (l.gapY ?? 0) > 22 && i > 0;
    if ((indented || bigGap) && cur.length) flush();
    cur.push(l.text.trim());
  });
  flush();
  return paras.filter((p) => !RE_NOTE.test(p)).join('\n\n');
}

function sectionTypeOf(label) {
  return /essay|summary/i.test(label) ? 'essay' : /short/i.test(label) ? 'essay' : 'mcq';
}

export function parseModule(rawLines, { fileName = '' } = {}) {
  const warnings = [];
  const lines = rawLines.filter((l) => !RE_PAGE_NO.test(l.text));

  const passIdx = [];
  lines.forEach((l, i) => { if (RE_PASSAGE.test(l.text) && (l.x ?? 0) < 120) passIdx.push(i); });

  const firstText = lines.find((l) => l.text.trim());
  const title = clean(firstText?.text || fileName.replace(/\.[^.]+$/, '') || 'Untitled module');
  const introEnd = passIdx.length ? passIdx[0] : 0;
  const intro = clean(lines.slice(1, introEnd).map((l) => l.text).join(' '));

  const blocks = [];
  if (passIdx.length) {
    passIdx.forEach((s, k) => blocks.push({ start: s, end: k + 1 < passIdx.length ? passIdx[k + 1] : lines.length }));
  } else {
    warnings.push('No "Passage N" headings were found — everything was placed in one set. Check the result below.');
    blocks.push({ start: -1, end: lines.length });
  }

  const passages = blocks.map((b, bi) => {
    const seg = lines.slice(b.start + 1, b.end);
    let pTitle = '';
    let startBody = 0;
    if (b.start >= 0) {
      const m = RE_PASSAGE.exec(lines[b.start].text);
      pTitle = clean(m[2] || '');
      if (!pTitle) {
        const k = seg.findIndex((l) => l.text.trim());
        if (k >= 0 && seg[k].text.trim().length < 120 && !/[.!?]$/.test(seg[k].text.trim())) {
          pTitle = clean(seg[k].text);
          startBody = k + 1;
        }
      }
    }
    const body = seg.slice(startBody);

    const keyAt = body.findIndex((l) => RE_KEY.test(l.text));
    const qLines = keyAt >= 0 ? body.slice(0, keyAt) : body;
    const kLines = keyAt >= 0 ? body.slice(keyAt + 1) : [];
    if (keyAt < 0) warnings.push(`Passage ${bi + 1}: no "Answer Key" section found.`);

    const secIdx = [];
    qLines.forEach((l, i) => { const m = RE_SECTION.exec(l.text); if (m) secIdx.push({ i, type: sectionTypeOf(m[1]) }); });
    const textEnd = secIdx.length ? secIdx[0].i : qLines.length;
    const passText = joinParagraphs(qLines.slice(0, textEnd));
    if (!passText) warnings.push(`Passage ${bi + 1}: passage text is empty.`);

    // questions
    const pid = `p${bi + 1}`;
    const questions = [];
    const sections = secIdx.length ? secIdx : [{ i: -1, type: 'mcq' }];
    let expectedNext = null;
    sections.forEach((sec, si) => {
      const from = sec.i + 1;
      const to = si + 1 < sections.length ? sections[si + 1].i : qLines.length;
      const sl = qLines.slice(from, to);
      const nums = splitNumbered(sl);
      for (const nb of nums) {
        const first = { text: nb.first, cx: [], x: 999 };
        // rebuild first line with real x info if available
        const baseLine = sl.find((l) => RE_QNUM.test(l.text) && Number(RE_QNUM.exec(l.text)[1]) === nb.number);
        const stemFirst = baseLine ? { ...baseLine, text: nb.first, cx: baseLine.cx.slice(baseLine.text.length - nb.first.length) } : first;
        const id = `${pid}-q${nb.number}`;
        if (sec.type === 'mcq') {
          const { stem, options } = parseOptions([stemFirst, ...nb.lines]);
          if (options.length < 2) warnings.push(`Passage ${bi + 1}, item ${nb.number}: could not find answer options.`);
          else if (options.length < 4) warnings.push(`Passage ${bi + 1}, item ${nb.number}: only ${options.length} options were found.`);
          questions.push({ id, number: nb.number, type: 'mcq', prompt: stem, options: options.map((o) => ({ key: o.letter, text: o.text })), answer: '', reveal: '', points: 1 });
        } else {
          questions.push({ id, number: nb.number, type: 'essay', prompt: clean([nb.first, ...nb.lines.map((l) => l.text)].join(' ')), modelAnswer: '', points: 5 });
        }
      }
    });
    expectedNext = questions.length;

    // answer key
    const keyBlocks = splitNumbered(kLines);
    for (const kb of keyBlocks) {
      const q = questions.find((x) => x.number === kb.number);
      const text = clean([kb.first, ...kb.lines.map((l) => l.text)].join(' '));
      if (!q) { warnings.push(`Passage ${bi + 1}: answer key item ${kb.number} has no matching question.`); continue; }
      if (q.type === 'mcq') {
        const m = /\(\s*([A-Fa-f])\s*\)/.exec(text) || /\b([A-D])[.)]\s/.exec(text);
        if (m) q.answer = m[1].toUpperCase();
        else warnings.push(`Passage ${bi + 1}, item ${kb.number}: answer letter not found in the key.`);
        q.reveal = text;
      } else {
        q.modelAnswer = text.replace(/^\s*(model\s+answer|sample\s+answer|answer)\s*[:.\-–—]\s*/i, '');
      }
    }
    questions.forEach((q) => {
      if (q.type === 'mcq' && !q.answer) warnings.push(`Passage ${bi + 1}, item ${q.number}: no correct answer set — choose it in the review step.`);
      if (q.type === 'mcq' && q.answer && !q.options.some((o) => o.key === q.answer)) warnings.push(`Passage ${bi + 1}, item ${q.number}: answer ${q.answer} is not one of the options.`);
    });

    return { id: pid, title: pTitle || `Passage ${bi + 1}`, text: passText, questions };
  });

  const total = passages.reduce((s, p) => s + p.questions.length, 0);
  if (!total) warnings.push('No questions were detected. Check that items are numbered like "1." and that the file is text-based (not a scanned image).');

  return { title, intro, passages, warnings };
}
