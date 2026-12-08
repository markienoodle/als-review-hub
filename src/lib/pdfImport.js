// Browser-side file import for teachers: PDF (via pdf.js) or plain text.
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { docToLines, textToLines } from './pdfLayout.js';
import { parseModule } from './parser.js';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export async function parseFile(file) {
  const name = file.name || 'module';
  if (/\.pdf$/i.test(name) || file.type === 'application/pdf') {
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await pdfjs.getDocument({ data }).promise;
    const lines = await docToLines(doc);
    if (!lines.length) throw new Error('No text found in this PDF. Scanned (image-only) PDFs cannot be read — export a text-based PDF instead.');
    return parseModule(lines, { fileName: name });
  }
  if (/\.(txt|md)$/i.test(name) || file.type.startsWith('text/')) {
    return parseModule(textToLines(await file.text()), { fileName: name });
  }
  throw new Error('Please upload a PDF or a .txt file. (For Word files, use File → Save as PDF first.)');
}

export const parseText = (text, fileName = 'pasted-module') => parseModule(textToLines(text), { fileName });
