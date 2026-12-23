import test from 'node:test';
import assert from 'node:assert/strict';
import { recordAttempt, storeAttempt } from './history.mjs';
import { simulationRecords } from '../../app/progress/certificate.mjs';

const day = 86400000;
const start = Date.UTC(2025, 0, 1);
const now = start + 300 * day;

test('first written successes still qualify after both tracks exceed 50 later failures', () => {
  const first = [{ type:'saek', date:start, grade:10 }, { type:'eoppep', date:start+1, grade:11 }];
  const expected = simulationRecords(first, () => '1', now);
  assert.equal(expected.length, 2);
  let rows = first;
  for (let n = 1; n <= 120; n++) {
    for (const type of ['saek','eoppep']) {
      rows = recordAttempt(rows, { type, date:start + n*day, grade:n === 4 ? 18 : 8 }, now);
    }
  }
  assert.equal(rows.length, 102);
  assert.deepEqual(simulationRecords(rows, () => '1', now), expected);
  assert.ok(rows.includes(first[0]) && rows.includes(first[1]));
});

test('correcting a practical score leaves later written entries and their order intact', () => {
  const exam = { type:'saek', date:start, grade:14 };
  const last = { type:'eoppep', date:start+1, grade:15 };
  const original = { type:'practical', date:start, passed:false, covered:1, total:5 };
  const corrected = { ...original, passed:true, covered:5 };
  const rows = recordAttempt([exam,original,last], corrected, now);
  assert.deepEqual(rows, [exam,corrected,last]);
  assert.deepEqual(recordAttempt(rows, corrected, now), rows);
});

test('practical attempts cannot evict other routes', () => {
  const other = { type:'eoppep', date:start, grade:9 };
  let rows = [other];
  for (let n = 1; n <= 81; n++) rows = recordAttempt(rows, { type:'practical', date:start+n, passed:true }, now);
  assert.equal(rows.length, 51);
  assert.equal(rows[0], other);
});

test('unavailable storage and malformed history never report success', () => {
  assert.equal(storeAttempt({ type:'saek', date:start, grade:12 }, { getItem() { throw Error('blocked'); } }), false);
  assert.throws(() => recordAttempt({}, { type:'saek', date:start, grade:12 }));
});

test('SAEK retains the first success for each semester and the full simulation',()=>{
  const first=['Α','Β','Γ','Δ','all',undefined].map((semester,i)=>({type:'saek',semester,date:start+i,grade:10}));
  let rows=first;
  for(let i=1;i<=55;i++)rows=recordAttempt(rows,{type:'saek',semester:'Β',date:start+i*day,grade:14},now);
  assert.ok(first.every(row=>rows.includes(row)));
  assert.equal(rows.length,56);
});

test('practical study needs 18 explicit ticks and a complete self-assessment',()=>{
 const pass={type:'practical',date:start,passed:true,covered:6,total:6};
 const tasks=Object.fromEntries(Array.from({length:18},(_,i)=>['P'+String(i+1).padStart(2,'0'),true]));
 const records=rows=>simulationRecords(rows,()=>JSON.stringify(tasks),now);
 for (const bad of [{total:5,covered:5},{covered:5},{passed:false},{date:now+1},{total:'6'}]) {
  assert.equal(records([{...pass,...bad}])[0].earned,false);
  assert.equal(records([{...pass,...bad}])[0].href,'exam-sim.html?type=practical');
 }
 assert.equal(records([pass])[0].earned,true);
 tasks.P18='false';
 assert.equal(records([pass])[0].earned,false);
 let rows=[pass];
 for(let n=1;n<80;n++)rows=recordAttempt(rows,{...pass,date:start+n,passed:false,covered:4},now);
 assert.equal(rows.length,51);
 assert.equal(rows[0].date,start);
 rows=recordAttempt(rows,{...pass,passed:false,covered:3},now);
 assert.deepEqual(records(rows),[]);
});
