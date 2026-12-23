import test from 'node:test';
import assert from 'node:assert/strict';
import { readLog, practiceCsv, totals } from './practice-log.mjs';

test('practice export omits private notes, unrelated fields and impossible days',()=>{
  const entry={date:'2024-02-29',skill:'ΗΚΓ',minutes:30,note:'private',id:9876};
  const rows=[entry,{...entry,date:'2025-02-29'},{...entry,date:'2026-04-31'},{...entry,skill:'private'},{...entry,minutes:1.2}];
  const saved=readLog({getItem:()=>JSON.stringify(rows)});
  assert.deepEqual(saved,[entry]);
  assert.equal(totals(saved).all,30);
  const csv=practiceCsv(rows);
  assert.match(csv,/2024-02-29,ΗΚΓ,30,Δική μου καταγραφή/);
  assert.doesNotMatch(csv,/private|9876|2025|2026/);
});
