import test from 'node:test';
import assert from 'node:assert/strict';
import {STORAGE,seed,CONFLICT,PENDING_OFFLINE,DEVICE_A} from './test-user.mjs';
import {captureEdits,mergeEntry,mergeEntries,visibleEntries} from '../sync-model.js';
class Mem{constructor(){this.m=new Map()}get length(){return this.m.size}key(i){return [...this.m.keys()][i]??null}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
globalThis.localStorage=new Mem();
globalThis.window=globalThis;globalThis.document={documentElement:{dataset:{}}};
globalThis.dispatchEvent=()=>true;globalThis.Event=class{constructor(t){this.type=t}};
const {readLocalValues,applyValues}=await import('../sync-local.js');
test('the test user reads out as finished chapters, last position, time, theme and answers',()=>{
 seed(localStorage);
 const v=readLocalValues();
 assert.equal(v['r:05:3'],'1');assert.equal(v['r:05:4'],'1');
 assert.equal(v['c:06'],'1');assert.equal(v['r:06:1'],undefined,'a half-finished chapter is not marked as read');
 const place=localStorage.getItem('ekab.place.v1');
 assert.ok(place);
 localStorage.removeItem('ekab.place.v1');
 assert.deepEqual(readLocalValues(),v,'reading layout and scroll stay local');
 localStorage.setItem('ekab.place.v1',place);
 assert.equal(v['l:testdoc-1'],7);assert.equal(v.theme,'dark');
 assert.ok(Object.keys(v).some(k=>k.startsWith('t:')));
 assert.ok(Object.keys(v).some(k=>k.startsWith('q:EOP-A-001')));
});
test('writing the values back to a fresh device restores the same progress (no loss)',()=>{
 seed(localStorage);const before=readLocalValues();
 const fresh=new Mem();globalThis.localStorage=fresh;
 applyValues(before);
 const after=readLocalValues();
 for(const k of Object.keys(before)){assert.deepEqual(after[k],before[k],k)}
 assert.equal(JSON.parse(fresh.getItem('ekab-eoppep-official-v15'))['EOP-A-001'].seen,3);
});
test('the synthetic learner keeps a paragraph note and seminar progress across devices',()=>{
 const first=new Mem();globalThis.localStorage=first;seed(first);
 const before=readLocalValues();
 const noteKey=Object.keys(before).find(k=>k.startsWith('n:'));
 assert.ok(noteKey,'a personal paragraph note must be included in the sync snapshot');
 assert.equal(before[noteKey].section,'saek');
 assert.equal(before[noteKey].href,'saek-course-06.html#lesson-1');
 assert.deepEqual(before['s:bls']?.studied,[0]);
 const second=new Mem();globalThis.localStorage=second;applyValues(before);
 assert.deepEqual(readLocalValues()[noteKey],before[noteKey]);
 assert.deepEqual(readLocalValues()['s:bls'],before['s:bls']);
});
test('two devices that studied apart: the merge keeps the larger counter and both clocks',()=>{
 const m=mergeEntry(CONFLICT.key,CONFLICT.a,CONFLICT.b);
 assert.equal(m.v,2400);assert.ok(m.clock[Object.keys(CONFLICT.a.clock)[0]]>=3&&m.clock[Object.keys(CONFLICT.b.clock)[0]]>=2);
});
test('a pending offline chapter write survives capture and reconciliation',()=>{
 const {key,value,at}=PENDING_OFFLINE;
 const local=captureEdits({}, {}, {[key]:value}, DEVICE_A, at);
 const merged=mergeEntries({},local);
 assert.equal(visibleEntries(merged)[key],value);
});
