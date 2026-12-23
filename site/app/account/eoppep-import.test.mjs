import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyProgress} from './eoppep-import.mjs';

const id='EOP-A-001',bank=[{id}];
const row={seen:2,weak:0,lastBatch:'eoppep-1798012000000',streak:1,draft:'test',sosNotes:'keep',readerNotes:'note',
  reviewHistory:[{at:'2026-01-01T10:00:00Z',localDay:'2026-01-01',result:'correct'}]};
const read=(progress,v=19)=>legacyProgress({schema:'ekab-official-progress-v'+v,progress},bank);
test('old exports retain optional fields but ignore unrelated fields',()=>{
 for(let version=15;version<=19;version++){
  assert.deepEqual(read({[id]:{...row,extra:1}},version),{[id]:{...row,selfCorrect:0,selfAttempts:0}});
 }
});
test('incomplete and invalid files cannot erase or partly replace progress',()=>{
 for(const data of [{},null,[],{unknown:row},{[id]:row,unknown:row}])assert.equal(read(data),null);
 for(const bad of [{weak:null},{draft:2},{selfAttempts:-1},{seen:1.5},{reviewHistory:[{}]}]){
  assert.equal(read({[id]:{...row,...bad}}),null);
 }
 assert.equal(read({[id]:row},20),null);
});
