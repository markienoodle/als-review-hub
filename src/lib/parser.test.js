// Regression test for the module parser against the sample PDF (when present) and plain text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parsePdfFile } from '../../scripts/parse-pdf.mjs';
import { parseModule } from './parser.js';
import { textToLines } from './pdfLayout.js';

const SAMPLE = process.env.SAMPLE_PDF || 'sample/Reading_Comprehension_Tests_for_ALS_Learners.pdf';

const KEY1 = 'BBCBBCBCBA';
const KEY2 = 'BBBCAACBCB';

test('sample PDF: 2 passages, 20 questions, correct answers and options', { skip: !fs.existsSync(SAMPLE) }, async () => {
  const m = await parsePdfFile(SAMPLE);
  assert.equal(m.warnings.length, 0, m.warnings.join('; '));
  assert.equal(m.passages.length, 2);
  assert.equal(m.passages[0].title, 'John Muir');
  assert.match(m.passages[1].title, /^Magellan/);
  [KEY1, KEY2].forEach((key, pi) => {
    const qs = m.passages[pi].questions;
    assert.equal(qs.length, 10);
    qs.forEach((q, i) => {
      assert.equal(q.type, 'mcq');
      assert.equal(q.answer, key[i], `passage ${pi + 1} item ${i + 1}`);
      assert.deepEqual(q.options.map((o) => o.key), ['A', 'B', 'C', 'D']);
      assert.ok(q.options.every((o) => o.text.length > 0));
      assert.ok(q.reveal.length > 10);
    });
  });
  // wrapped / mixed-column options
  assert.equal(m.passages[0].questions[3].options[1].text, 'an alarm clock that tipped the sleeper out of bed');
  assert.equal(m.passages[0].questions[8].options[1].text, 'Readers became aware of its beauty and dangers.');
  assert.equal(m.passages[1].questions[3].options[1].text, 'Deserting the voyage entirely'); // "B" without a dot
  assert.equal(m.passages[0].questions[7].options[3].text, 'accepted'); // lowercase "d."
  assert.equal(m.passages[1].questions[8].options[2].text, 'hard work and persistence');
  // passage text: note line removed, paragraphs kept, no paragraph split at page break
  assert.ok(!/This test flows/.test(m.passages[0].text));
  assert.equal(m.passages[0].text.split('\n\n').length, 7);
  assert.equal(m.passages[1].text.split('\n\n').length, 4);
});

test('plain text with essay section and model answer', () => {
  const txt = `Sample Module

Passage 1
The Farmer

   Farmers wake before sunrise. They plant and harvest crops all day.
   Their work feeds the whole community.

Multiple Choice: Choose the best answer.
1. When do farmers wake up?
   A. After noon                 B. Before sunrise
   C. At midnight                D. Never
Essay Writing: Write a short summary.
2. Summarize the passage in two sentences.

Answer Key: The Farmer
   1. Farmers wake (B) before sunrise.
   2. Model Answer: Farmers work from early morning planting and harvesting crops to feed the community.
`;
  const m = parseModule(textToLines(txt));
  assert.equal(m.warnings.length, 0, m.warnings.join('; '));
  const [q1, q2] = m.passages[0].questions;
  assert.equal(q1.answer, 'B');
  assert.deepEqual(q1.options.map((o) => o.text), ['After noon', 'Before sunrise', 'At midnight', 'Never']);
  assert.equal(q2.type, 'essay');
  assert.match(q2.modelAnswer, /^Farmers work from early morning/);
});
