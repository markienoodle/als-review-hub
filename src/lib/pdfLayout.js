// Turns pdf.js text content into "layout lines": each line keeps the x position of every
// character, so the parser can rebuild multi-column option rows (A. ... C. ...) and
// wrapped option text. Works with any pdf.js document object (browser or Node).

const Y_TOL = 2.5;

function lineFromItems(items) {
  items.sort((a, b) => a.x - b.x);
  let text = '';
  const cx = [];
  let prevEnd = null;
  let pendingSpace = false;
  for (const it of items) {
    let s = it.str;
    // whitespace-only items have unreliable widths in many PDFs: only remember that a space exists
    if (!s.trim()) { pendingSpace = true; continue; }
    if (prevEnd !== null) {
      const gap = it.x - prevEnd;
      const needBig = gap > 12;
      const endsSpace = /\s$/.test(text);
      const startsSpace = /^\s/.test(s);
      if (needBig) {
        // column gap: make sure there are at least 3 spaces
        while (!/\s{3}$/.test(text)) { text += ' '; cx.push(prevEnd); }
        s = s.replace(/^\s+/, '');
      } else if ((gap > 1.2 || pendingSpace) && !endsSpace && !startsSpace) {
        text += ' ';
        cx.push(prevEnd);
      }
    }
    const n = s.length;
    for (let i = 0; i < n; i++) { text += s[i]; cx.push(it.x + (it.w * i) / n); }
    prevEnd = it.x + it.w;
    pendingSpace = false;
  }
  return { text: text.replace(/\s+$/, ''), cx: cx.slice(0, text.replace(/\s+$/, '').length) };
}

export function pageToLines(textContent, page = 1) {
  const items = textContent.items
    .filter((i) => typeof i.str === 'string')
    .map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0 }));
  items.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const it of items) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - it.y) <= Y_TOL) last.items.push(it);
    else rows.push({ y: it.y, items: [it] });
  }
  const out = [];
  let prevY = null;
  for (const r of rows) {
    const l = lineFromItems(r.items);
    if (!l.text.trim()) continue;
    // a larger vertical gap means a paragraph break
    const gapY = prevY === null ? 0 : prevY - r.y;
    out.push({ ...l, x: l.cx[l.text.search(/\S/)] ?? 0, y: r.y, gapY, page });
    prevY = r.y;
  }
  return out;
}

export async function docToLines(pdfDoc) {
  const all = [];
  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const tc = await page.getTextContent();
    const lines = pageToLines(tc, p);
    if (lines.length) lines[0].gapY = 0; // a page break alone is not a paragraph break (indentation decides)
    all.push(...lines);
  }
  return all;
}

/** Plain pasted text → same line structure (x = 5 per leading/inner column). */
export function textToLines(text) {
  const lines = [];
  for (const raw of text.replace(/\r/g, '').replace(/\t/g, '    ').split('\n')) {
    const t = raw.replace(/\s+$/, '');
    if (!t.trim()) { lines.push({ text: '', cx: [], x: 0, gapY: 99, blank: true }); continue; }
    const cx = [];
    for (let i = 0; i < t.length; i++) cx.push(i * 5);
    lines.push({ text: t, cx, x: t.search(/\S/) * 5, gapY: 0 });
  }
  return lines;
}
