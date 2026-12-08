// Usage: node scripts/parse-pdf.mjs file.pdf   → prints parsed module JSON (also used by tests)
import fs from 'node:fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { docToLines } from '../src/lib/pdfLayout.js';
import { parseModule } from '../src/lib/parser.js';

export async function parsePdfFile(path) {
  const data = new Uint8Array(fs.readFileSync(path));
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true, verbosity: 0 }).promise;
  const lines = await docToLines(doc);
  return parseModule(lines, { fileName: path.split('/').pop() });
}

if (process.argv[1]?.endsWith('parse-pdf.mjs') && process.argv[2]) {
  const r = await parsePdfFile(process.argv[2]);
  console.log(JSON.stringify(r, null, 1));
}
