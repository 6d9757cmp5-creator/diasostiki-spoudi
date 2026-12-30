import test from 'node:test';
import assert from 'node:assert/strict';
import {attempt,validAttempt,PREFIX,clearAttempts} from './standard-attempt.mjs';
const questions=[{id:'one'},{id:'two'}];
const now=Date.now();
const row={context:'state',ids:['one','two'],at:now,previous:0,results:[false]};
test('rejects expired, future, completed, reordered or malformed attempts and a different user',()=>{
 assert.ok(validAttempt(row,questions,'state',now));
 for(const changes of [{at:now+1},{at:now-43200000},{context:'other'},{ids:['two','one']},{results:[true,true]},{results:[1]},{previous:-1}]){
  assert.equal(validAttempt({...row,...changes},questions,'state',now),false);
 }
});
test('attempts are scoped by set and only drafts are erased',()=>{
 globalThis.sessionStorage={getItem(k){return this[k]},setItem(k,v){this[k]=v},removeItem(k){delete this[k]},other:'keep'};
 globalThis.localStorage={getItem:()=>null};
 try{
  const a=attempt('exam-1',questions);
  assert.ok(a.save([false],0,{value:'test'}));
  assert.equal(attempt('lesson',questions).saved,null);
  assert.equal(attempt('exam-1',questions).saved.answer.value,'test');
  const labKeys=['ekab.cases.session.v1','ekab.study.reading.v1','ekab.skills.draft.v1.airway','ekab.lab.draft.v1.handover','ekab.lab.draft.v1.vitals','ekab.pharma.reader.v1','ekab.video.position.v1.10-07','ekab.return-to-lesson.v1','ekab.seminar.active.erc2025-1.ils','ekab.practice.seminar.v1'];
  for(const key of labKeys)sessionStorage.setItem(key,'draft');
  sessionStorage.setItem('ekab.labs.v1','keep');
  clearAttempts();
  for(const key of labKeys)assert.equal(sessionStorage[key],undefined);
  assert.equal(sessionStorage['ekab.labs.v1'],'keep');
  assert.equal(sessionStorage[PREFIX+'exam-1'],undefined);
  assert.equal(sessionStorage.other,'keep');
 }finally{delete globalThis.sessionStorage;delete globalThis.localStorage}
});
