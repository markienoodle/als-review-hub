import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeEssay, draftSummary, wordCount } from './essay.js';

const PASSAGE = `Farmers wake before sunrise. They plant, water, and harvest crops all day. Farming is hard work, but it feeds our whole community. Many farmers also repair tools and care for animals. In the evening they rest.`;
const MODEL = 'Farmers work hard from early morning, planting and harvesting crops to feed the community.';

test('essay: good paraphrase scores high', () => {
  const r = gradeEssay('Farmers work very hard planting and harvesting crops every day, and their work feeds the community.', MODEL, PASSAGE, 5);
  assert.ok(r.score >= 4, `score ${r.score}`);
  assert.equal(r.max, 5);
});

test('essay: empty / too short scores 0', () => {
  assert.equal(gradeEssay('', MODEL, PASSAGE, 5).score, 0);
  assert.equal(gradeEssay('Farmers work.', MODEL, PASSAGE, 5).score, 0);
});

test('essay: off-topic scores low', () => {
  const r = gradeEssay('I like to play basketball with my friends after school every single afternoon.', MODEL, PASSAGE, 5);
  assert.ok(r.score <= 2, `score ${r.score}`);
});

test('essay: copying the passage is penalised', () => {
  const copied = gradeEssay(PASSAGE, MODEL, PASSAGE, 5);
  const own = gradeEssay('Farmers work hard planting and harvesting crops all day to feed the community.', MODEL, PASSAGE, 5);
  assert.ok(copied.breakdown.ownWords < 0.2);
  assert.ok(own.score > copied.score);
});

test('draft summary picks sentences in order', () => {
  const s = draftSummary(PASSAGE, 2);
  assert.ok(wordCount(s) > 5);
  assert.ok(PASSAGE.includes(s.split('. ')[0].slice(0, 20)));
});
