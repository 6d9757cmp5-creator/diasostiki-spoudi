import test from 'node:test';
import assert from 'node:assert/strict';
import { computeResult, eoppepProgress } from './overall-result.mjs';

const data = { levels: [
  { key: '1', lessons: [{ id: 'a', quiz: [1] }, { id: 'b', quiz: [1] }] },
  { key: '2', lessons: [{ id: 'c', quiz: [1] }] },
  { key: 'specialist', lessons: [{ id: 's', quiz: [1] }] },
] };

test('no result until every part exists and each part reaches 70%', () => {
  assert.equal(computeResult(data, {}).total, null);
  const all = { a: 100, b: 80, c: 90, 'exam-1': 80, 'exam-2': 90, 'exam-final': 75 };
  const r = computeResult(data, all);
  assert.equal(r.parts.courses.pct, 90);
  assert.equal(r.parts.levels.pct, 85);
  assert.equal(r.total, Math.round((90 * 25 + 85 * 35 + 75 * 40) / 100));
});

test('one strong part does not cover a weak one', () => {
  const r = computeResult(data, { a: 100, b: 100, c: 100, 'exam-1': 100, 'exam-2': 100, 'exam-final': 60 });
  assert.equal(r.complete, true);
  assert.equal(r.passing, false);
  assert.equal(r.total, null);
});

test('missing lessons keep the part incomplete', () => {
  const r = computeResult(data, { a: 100, 'exam-1': 100, 'exam-2': 100, 'exam-final': 100 });
  assert.equal(r.complete, false);
  assert.equal(r.parts.courses.have, 1);
  assert.equal(r.total, null);
});

test('ΕΟΠΠΕΠ progress counts worked questions and never exceeds the bank', () => {
  assert.deepEqual(eoppepProgress({ a: { seen: 2 }, b: { selfAttempts: 1 }, c: { seen: 0 } }, 314), { worked: 2, total: 314, pct: 1 });
  assert.equal(eoppepProgress({}, 314).worked, 0);
  assert.equal(eoppepProgress({ a: { seen: 1 } }, 0).pct, 0);
});
