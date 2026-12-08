import test from 'node:test';
import assert from 'node:assert/strict';
import { slovin, cronbachAlpha, pairedTTest, tTwoTailedP, efficiency, mean, sd, pearson } from './stats.js';

const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('Slovin', () => {
  assert.equal(slovin(1000, 0.05), 286);
  assert.equal(slovin(500, 0.05), 223);
});

test('mean / sd', () => {
  close(mean([1, 2, 3, 4]), 2.5);
  close(sd([2, 4, 4, 4, 5, 5, 7, 9]), 2.13809, 1e-4);
});

test('t distribution p-values', () => {
  close(tTwoTailedP(2.228, 10), 0.05, 1e-3);
  close(tTwoTailedP(2.776, 4), 0.05, 1e-3);
  close(tTwoTailedP(0, 5), 1, 1e-9);
});

test('paired t-test', () => {
  const pre = [10, 12, 9, 15, 11];
  const post = [14, 15, 12, 18, 13];
  const r = pairedTTest(pre, post);
  close(r.meanDiff, 3);
  assert.equal(r.df, 4);
  close(r.t, 3 / (Math.sqrt(0.5) / Math.sqrt(5)), 1e-9);
  assert.ok(r.p < 0.001);
});

test('Cronbach alpha', () => {
  // textbook example: perfectly consistent items -> alpha 1
  close(cronbachAlpha([[1, 1, 1], [2, 2, 2], [3, 3, 3], [4, 4, 4]]), 1, 1e-9);
  const a = cronbachAlpha([[3, 4, 3], [2, 2, 3], [5, 4, 5], [1, 2, 1], [4, 4, 4]]);
  assert.ok(a > 0.8 && a <= 1);
});

test('efficiency', () => {
  close(efficiency(40, 70, 28, 'week'), 7.5);
});

test('pearson', () => {
  close(pearson([1, 2, 3, 4], [2, 4, 6, 8]), 1, 1e-9);
});
