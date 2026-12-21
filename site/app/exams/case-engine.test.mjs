import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkCase, choose, startState } from './case-engine.mjs';

const data = JSON.parse(readFileSync(new URL('../../content/cases/cases.json', import.meta.url), 'utf8'));

test('every case is well formed and has a safe ending', () => {
  for (const kase of data.cases) assert.deepEqual(checkCase(kase), [], kase.id);
});

test('the right path ends safe, a critical choice ends the case, a slip stays and is counted', () => {
  const kase = data.cases[0];
  let s = startState(kase);
  s = choose(kase, s, 1); // dangerous shortcut: only feedback
  assert.equal(s.node, kase.start); assert.equal(s.slips, 1); assert.ok(s.feedback);
  const critical = choose(kase, startState(kase), 2);
  assert.equal(critical.end, 'critical'); assert.ok(critical.why);
  s = startState(kase);
  for (let guard = 0; guard < 20 && !s.end; guard++) {
    const node = kase.nodes[s.node];
    s = choose(kase, s, node.choices.findIndex((c) => c.next || c.end === 'safe'));
  }
  assert.equal(s.end, 'safe');
});
