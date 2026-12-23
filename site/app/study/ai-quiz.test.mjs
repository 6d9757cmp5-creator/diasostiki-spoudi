import test from 'node:test';
import assert from 'node:assert/strict';
import { completeQuiz, oneAttempt, quizError } from './ai-quiz.mjs';

const valid=()=>({questions:Array.from({length:3},(_,n)=>({
 question:'Δείγμα '+n, explanation:'Αιτιολόγηση', options:['ένα','δύο','τρία','τέσσερα'], correctIndex:n
}))});

test('accept complete quizzes and reject malformed or ambiguous choices',()=>{
 assert.ok(completeQuiz(valid()));
 for(const change of [{options:['α','β','γ',' α ']},{options:['α','β','γ',' ']},{options:null},
  {question:''},{correctIndex:4},{correctIndex:-1},{correctIndex:1.5},{explanation:'  '}]){
  const data=valid();
  Object.assign(data.questions[1],change);
  assert.equal(completeQuiz(data),false);
 }
 for(const data of [null,{}, {questions:[]},{questions:[null,null,null]}])assert.equal(completeQuiz(data),false);
});

test('only local guidance can appear in the generation error',()=>{
 for(const error of [null,new Error('Failed to fetch secret-snippet'),{message:'Unexpected token at line 55'}]){
  assert.equal(quizError(error),'Οι ερωτήσεις δεν δημιουργήθηκαν. Δοκίμασε ξανά αργότερα.');
 }
 assert.match(quizError(Error('timeout')),/όριό/);
 assert.match(quizError(Error('offline')),/σύνδεση/);
 assert.match(quizError({code:401}),/Συνδέσου/);
});

test('late sign-in after the deadline cannot submit text or cancel a later attempt',async()=>{
 const panel=new AbortController();
 let release;
 const delayed=new Promise(resolve=>{release=resolve;});
 const submitted=[];
 const first=oneAttempt(async signal=>{
  await delayed;
  if(!signal.aborted)submitted.push('old');
 },panel.signal,10);
 await assert.rejects(first,/timeout/);
 await oneAttempt(async signal=>{if(!signal.aborted)submitted.push('new');},panel.signal);
 release();
 await delayed;
 assert.deepEqual(submitted,['new']);
});

test('closing a panel cancels work and blocks new attempts',async()=>{
 const panel=new AbortController();
 let current,attempts=0;
 const operation=signal=>{attempts++;current=signal;return new Promise(()=>{});};
 const pending=oneAttempt(operation,panel.signal);
 panel.abort();
 await assert.rejects(pending,/closed/);
 assert.equal(current.aborted,true);
 await assert.rejects(oneAttempt(operation,panel.signal),/closed/);
 assert.equal(attempts,1);
});
