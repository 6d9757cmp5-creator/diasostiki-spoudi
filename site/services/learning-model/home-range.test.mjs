import test from 'node:test';
import assert from 'node:assert/strict';
import './model.js';
import { currentRange, homeBank } from './home-range.mjs';
const m = globalThis.EkabLearningModel;
const now = Date.UTC(2026, 11, 1);
const bank = Array.from({ length: 60 }, (_, i) => ({ id: 'key' + i, courseId: '03', chapter: 1, difficulty: 1 }));
function sample(count) {
  const history = Object.fromEntries(bank.slice(0, count).map(({ id }, i) => [id, { correct: i % 2, incorrect: 1 - i % 2, lastAt: now }]));
  return m.saekItems(bank, history, new Set(['03.1']));
}

test('home needs 20 distinct answered questions even after repeated practice', () => {
  const few = sample(19);
  few[0].n = 40;
  assert.equal(currentRange(m, few, now), null);
  const items = sample(20);
  const range = currentRange(m, items, now);
  assert.ok(range && range.lo >= 1 && range.hi <= 20);
  assert.deepEqual(range, m.gradeRange(m.forecast(items, m.ability(items, now), { n: 20, now })));
});

test('both cards share the bank and can retry a failed load', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return { ok: calls > 1, json: async () => ({ items: bank }) };
  });
  await assert.rejects(homeBank());
  const [a, b] = await Promise.all([homeBank(), homeBank()]);
  assert.equal(a, bank);
  assert.equal(a, b);
  assert.equal(calls, 2);
});
