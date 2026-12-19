import test from 'node:test';
import assert from 'node:assert/strict';
import {STORAGE,seed,CONFLICT,PENDING_OFFLINE} from './test-user.mjs';
import {mergeEntry} from '../sync-model.js';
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
test('two devices that studied apart: the merge keeps the larger counter and both clocks',()=>{
 const m=mergeEntry(CONFLICT.key,CONFLICT.a,CONFLICT.b);
 assert.equal(m.v,2400);assert.ok(m.clock[Object.keys(CONFLICT.a.clock)[0]]>=3&&m.clock[Object.keys(CONFLICT.b.clock)[0]]>=2);
});
test('an offline pending write is described in the same key format the sync reads',()=>{
 assert.match(PENDING_OFFLINE.key,/^r:\d{2}:\d{1,2}$/);
 assert.equal(Object.keys(STORAGE).length>=10,true);
});
