import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { parseDocx } from './docxParser.js';

const run = async (p) => parseDocx(fs.readFileSync(p), { fileName: p.split('/').pop(), DOMParserCtor: DOMParser });

test('template file from the user: 1 passage, 1 question, answer "plants" = C', async () => {
  const m = await run('sample/Module_Format_template.docx');
  assert.equal(m.passages.length, 1);
  const q = m.passages[0].questions[0];
  assert.equal(q.type, 'mcq');
  assert.match(q.prompt, /Choose the verb/);
  assert.deepEqual(q.options.map((o) => o.text), ['young', 'farmer', 'plants', 'rice']);
  assert.equal(q.answer, 'C');
  assert.match(q.reveal, /shows the action/);
  // "x" placeholders mean "no explanation"
  assert.ok(q.options.every((o) => !o.explain));
});

test('filled sample: per-choice wrong explanations map to the wrong choices in order; essay supported', async () => {
  const m = await run('sample/Sample_Module_Muir.docx');
  assert.equal(m.warnings.length, 0, m.warnings.join('; '));
  assert.equal(m.title, 'John Muir');
  const [p] = m.passages;
  assert.equal(p.text.split('\n\n').length, 3);
  assert.equal(p.questions.length, 3);
  const q1 = p.questions[0];
  assert.equal(q1.answer, 'B');
  assert.match(q1.options.find((o) => o.key === 'A').explain, /Wisconsin is where/);
  assert.match(q1.options.find((o) => o.key === 'C').explain, /California/);
  assert.match(q1.options.find((o) => o.key === 'D').explain, /San Francisco/);
  assert.equal(q1.options.find((o) => o.key === 'B').explain, undefined);
  assert.equal(p.questions[1].answer, 'C');
  assert.equal(p.questions[2].type, 'essay');
  assert.match(p.questions[2].modelAnswer, /born in Scotland/);
});
