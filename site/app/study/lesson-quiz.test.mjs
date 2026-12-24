import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {validQuiz,queueChapter} from './lesson-quiz.mjs';
import {clearAttempts} from './standard-attempt.mjs';
const groups=[{count:3,rev:20},{count:2,rev:35}];
const row={at:100,context:'test',panel:'dialog',scroll:800,y:90,answers:[{rev:20,open:true,index:2},{rev:35,open:false,index:-1}]};
test('ungraded checkpoints expire and reject changed questions or choices',()=>{
 assert.ok(validQuiz(row,'test',200,groups));
 assert.equal(validQuiz(row,'other',200,groups),false);
 assert.equal(validQuiz(row,'test',100+12*36e5,groups),false);
 assert.equal(validQuiz(row,'test',200,groups.slice().reverse()),false);
 for(const change of [{at:201},{answers:[]},{scroll:-1},{answers:[{rev:20,open:true,index:3},row.answers[1]]}]){
  assert.equal(validQuiz({...row,...change},'test',200,groups),false);
 }
});
test('account changes clear quiz choices and leave unrelated tab data alone',()=>{
 globalThis.sessionStorage={'ekab.lesson.quiz.v1.saek-course-10.html':'a',keep:'ok',removeItem(k){delete this[k]}};
 try{
  clearAttempts();
  assert.equal(sessionStorage['ekab.lesson.quiz.v1.saek-course-10.html'],undefined);
  assert.equal(sessionStorage.keep,'ok');
 }finally{delete globalThis.sessionStorage}
});

import {pickFive,reviewQuestion} from '../../services/study-plan/pentalepto.mjs';
test('an ungraded miss schedules the chapter scenario after two days without delaying an existing retry',()=>{
 const id='saek-10-7',q={id,question:'first'},reviews={[id]:{question:'second'}};
 const original={other:{at:50,ok:false},[id]:{at:80,ok:true}};
 const h=queueChapter(original,id,100);
 assert.deepEqual(h.other,original.other);
 assert.equal(original[id].ok,true);
 assert.equal(queueChapter(h,id,200),null);
 assert.equal(queueChapter({[id]:{at:100,ok:false,retry:true}},id,200),null);
 assert.equal(queueChapter(original,id,70),null);
 assert.equal(queueChapter([],id,90),null);
 assert.deepEqual(pickFive([q],new Set([id]),h,{now:100+2*864e5-1}),[]);
 assert.deepEqual(pickFive([q],new Set(),h,{now:100+2*864e5}),[q]);
 assert.equal(reviewQuestion(q,reviews,h).question,'second');
});

test('every SAEK self-check marks only wrong options for a chapter with a review scenario',()=>{
 const root=new URL('../../',import.meta.url);
 const reviews=JSON.parse(readFileSync(new URL('content/saek/review-questions.json',root),'utf8'));
 let chapters=0,misses=0;
 for(let n=1;n<=20;n++){
  const course=String(n).padStart(2,'0');
  const html=readFileSync(new URL('pages/source/saek/saek-course-'+course+'.html',root),'utf8');
  for(const [,id,section] of html.matchAll(/id="lesson-(\d+)"([\s\S]*?)(?=id="lesson-\d+"|$)/g)){
   chapters++;
   assert.ok(reviews['saek-'+course+'-'+id]?.question);
   const reasons=[...section.matchAll(/<p class="ls-reason"( data-retry)? aria-live="polite"><strong>([^<]+)<\/strong>/g)];
   assert.equal(reasons.filter(m=>!m[1]).length,6);
   for(const [,retry,feedback] of reasons){
    assert.equal(feedback,retry?'Σκέψου ξανά.':'Σωστά.');
    if(retry)misses++;
   }
  }
 }
 assert.equal(chapters,247);
 assert.equal(misses,1488);
});
