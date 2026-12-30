import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { theoryBank } from './theory-bank.mjs';

const rows = JSON.parse(readFileSync(new URL('../../official_questions.json', import.meta.url), 'utf8'));
test('calendar accepts the full published bank independently of order', () => {
  assert.equal(theoryBank(rows), rows);
  const reversed = rows.slice().reverse();
  assert.equal(theoryBank({questions:reversed}), reversed);
});
test('a missing or misidentified question cannot become a partial plan', () => {
  for (const data of [null, {}, [], rows.slice(1), [...rows, rows[0]]]) assert.equal(theoryBank(data), null);
  for (const first of [null, rows[1], {...rows[0], group:'B'}, {...rows[0], number:0},
    {id:'EOP-A-106', group:'A', number:106}, {...rows[0],id:'other'}]) {
    assert.equal(theoryBank([first, ...rows.slice(1)]), null);
  }
});
