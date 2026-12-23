import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeLabel, computeResult, eoppepProgress } from './overall-result.mjs';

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

test('rounding never moves a part across the pass mark',()=>{
  const grades = { a: 70, b: 70, c: 69, 'exam-1': 99, 'exam-2': 100, 'exam-final': 100 };
  const low = computeResult(data,grades);
  assert.equal(low.passing,false);
  assert.equal(low.total,null);
  assert.equal(gradeLabel(low.parts.courses.pct),'69,67%');
  assert.equal(gradeLabel(69.9999),'κάτω από 70%');
  assert.equal(computeResult(data,{...grades,c:70}).passing,true);
  assert.equal(computeResult(data,{...grades,c:100,'exam-2':39}).passing,false);
  for(const invalid of [-1,101,Infinity,'70',null]){
    assert.equal(computeResult(data,{...grades,c:invalid}).complete,false);
    assert.equal(computeResult(data,{...grades,c:70,'exam-final':invalid}).complete,false);
  }
});

test('coverage reserves 100% for completion and decimal noise does not fail a passing mean',()=>{
  const questions=Array.from({length:313},()=>({seen:1}));
  assert.equal(eoppepProgress(questions,314).pct,99);
  questions.push({seen:1});
  assert.equal(eoppepProgress(questions,314).pct,100);
  const grades = { a: 70, b: 70, c: 69.99999999999996, 'exam-1': 80, 'exam-2': 80, 'exam-final': 85 };
  assert.equal(computeResult(data,grades).passing,true);
});

test('unscored passes stay separate from percentages and do not invent marks', async () => {
 const {unscoredPasses} = await import('./overall-result.mjs');
 const log={'done.a':{ev:[[1,1]]},'done.b':{ev:[[2,0]]},'done.c':{ev:[[3,1]]},
  'done.exam-1':{ev:[[4,1]]},'done.exam-final':{ev:[[5,1]]},'done.unknown':{ev:[[6,1]]}};
 const scores={c:0,'exam-1':87};
 const snapshot=JSON.stringify([scores,log]);
 const missing=unscoredPasses(data,scores,log);
 assert.deepEqual(missing.map(x=>x.id),['a','c','exam-final']);
 assert.equal(missing[0].href,'global-standard.html#a');
 assert.equal(missing[2].href,'global-standard.html?view=exam&set=final');
 assert.deepEqual(unscoredPasses(data,{},null,2).map(x=>x.href),['global-standard.html?view=exam&set=2']);
 for(const v of [-1,1.5,6,NaN]) assert.deepEqual(unscoredPasses(data,{},null,v),[]);
 assert.deepEqual(unscoredPasses(data,{'exam-2':70},null,2),[]);
 assert.equal(computeResult(data,scores).total,null);
 assert.equal(JSON.stringify([scores,log]),snapshot);
});

test('print uses the same weighted grade and excludes text and IDs',async()=>{
 const {standardRecord}=await import('./overall-result.mjs');
 const scores={a:90,b:90,c:90,'exam-1':80,'exam-2':80,'exam-final':75};
 const rec=()=>standardRecord(data,{getItem:key=>key==='ekab.gs.scores.v1'?JSON.stringify(scores):'{"done.a":{"ev":[[1,1]],"note":"private"}}'});
 assert.equal(rec().result,'Τελικό αποτέλεσμα 81%');
 delete scores.a;
 assert.equal(rec().missing,1);
 assert.equal(rec().rows[0][1],'2 από 3');
 assert.doesNotMatch(JSON.stringify(rec()),/private|done.a|81%/);
 assert.equal(standardRecord(data,{getItem:()=>'{'}).rows[0][2],'—');
});
