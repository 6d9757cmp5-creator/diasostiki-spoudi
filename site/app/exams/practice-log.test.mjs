import test from 'node:test';
import assert from 'node:assert/strict';
import { readLog, inspectLog, eraseLog, practiceCsv, totals } from './practice-log.mjs';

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

const key = 'ekab.practicelog.v1';
const row = {date:'2024-02-29',skill:'ΗΚΓ',minutes:30};
function device(raw) {
  const values = new Map([[key,raw],['ekab.assignment.v1','keep']]);
  return {
    getItem:k=>values.get(k) ?? null,
    setItem:(k,v)=>values.set(k,v),
    removeItem:k=>values.delete(k)
  };
}

test('distinguish an empty log from blocked, unreadable and partially usable storage',()=>{
  assert.equal(inspectLog(device(null)).state,'ok');
  assert.equal(inspectLog({getItem(){throw Error()}}).state,'unavailable');
  for(const raw of ['{','null','false','', '{}']){
    const store=device(raw), view=inspectLog(store);
    assert.equal(view.state,'damaged');
    assert.deepEqual(view.rows,[]);
    assert.equal(store.getItem(key),raw);
  }
  const store=device(JSON.stringify([row,null,...[true,[12],{},'3.5'].map(minutes=>({...row,minutes}))]));
  const view=inspectLog(store);
  assert.equal(view.state,'damaged');
  assert.deepEqual(view.rows,[row]);
  assert.equal(practiceCsv(view.rows).trim().split('\n').length,2);
});

test('erase only the exact practice snapshot, leaving other data intact',()=>{
  for (const raw of [JSON.stringify([row]),'{',JSON.stringify([row,null])]){
    const store=device(raw), view=inspectLog(store);
    assert.equal(eraseLog(view,store),'removed');
    assert.equal(store.getItem(key),null);
    assert.equal(store.getItem('ekab.assignment.v1'),'keep');
  }
});

test('a change during confirmation or a storage error prevents deletion',()=>{
  const store=device(JSON.stringify([row]));
  const view=inspectLog(store);
  const updated=JSON.stringify([row,row]);
  store.setItem(key,updated);
  assert.equal(eraseLog(view,store),'changed');
  assert.equal(store.getItem(key),updated);
  const latest=inspectLog(store);
  store.removeItem=()=>{throw Error()};
  assert.equal(eraseLog(latest,store),'failed');
  assert.equal(store.getItem(key),updated);
});
