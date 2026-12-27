import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {validQuiz,queueChapter,readQuiz} from './lesson-quiz.mjs';
import {projected, transition, initial, elapsed} from './classroom-state.mjs';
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
 globalThis.sessionStorage={'ekab.lesson.quiz.v1.saek-course-10.html':'a','ekab.lesson.quiz.v1.saek-course-10.html#lesson-7':'b',keep:'ok',removeItem(k){delete this[k]}};
 try{
  clearAttempts();
  assert.equal(sessionStorage['ekab.lesson.quiz.v1.saek-course-10.html'],undefined);
  assert.equal(sessionStorage['ekab.lesson.quiz.v1.saek-course-10.html#lesson-7'],undefined);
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

test('chapter attempts survive another chapter and respect account and expiry',()=>{
 const key='course';
 const data=new Map();
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const get=id=>readQuiz(storage,key,id,'test',200).saved;
 const seven={...row,lesson:'lesson-7'};
 const eight={...row,lesson:'lesson-8'};
 data.set(key,JSON.stringify(seven));
 assert.equal(get('lesson-8'),null);
 data.set(key,JSON.stringify(eight));
 assert.deepEqual(get('lesson-7'),seven);
 assert.deepEqual(get(''),eight);
 data.set(key,'invalid');
 assert.deepEqual(get('lesson-7'),seven);
 for(const change of [{context:'other'},{at:201},{at:200-12*36e5},{lesson:'lesson-8'}]){
  data.set(key+'#lesson-7',JSON.stringify({...seven,...change}));
  assert.equal(get('lesson-7'),null);
 }
});

// D4. Classroom mode does not read or record a personal attempt.
const item = {
  prompt:'Ποια επιλογή ταιριάζει;', choices:['Α','Β'], answer:'Β', explanation:'Δοκιμή λύσης',
  privateNote:'private', answered:true, learner:'student', progress:5
};
const start = transition(transition(initial(),'ready',500),'start',1000);

test('the projected view receives only the public prompt and clock by default',()=>{
  assert.deepEqual(projected(start,item,3500),{prompt:item.prompt,seconds:2});
  const options=transition(start,'choices',2000);
  assert.deepEqual(projected(options,item,3500),{prompt:item.prompt,seconds:2,choices:['Α','Β']});
  assert.equal(transition(options,'reveal',3000).mode,'solution');
  assert.deepEqual(projected(transition(options,'reveal',3000),item,9000),
    {prompt:item.prompt,seconds:2,answer:'Β',explanation:'Δοκιμή λύσης'});
});

test('pause clears the screen, freezes the clock and never reveals again on resume',()=>{
  for(const previous of [start,transition(start,'choices',1100),transition(start,'reveal',2500)]) {
    const paused=transition(previous,'pause',3000);
    assert.deepEqual(projected(paused,item,5000),{});
    const held=elapsed(previous,3000);
    assert.equal(elapsed(paused,5000),held);
    const active=transition(paused,'start',6000);
    assert.deepEqual(projected(active,item,7000),{prompt:item.prompt,seconds:Math.floor(held/1000)+1});
  }
});

test('a new question always needs an explicit start and has a fresh clock',()=>{
  const ready=transition(transition(start,'reveal',1500),'change',2500);
  assert.deepEqual(projected(ready,item,3700),{});
  assert.equal(elapsed(ready,3800),0);
  assert.equal(transition(ready,'reveal',3800).mode,'ready');
  assert.equal(transition(initial(),'change',2000).mode,'disconnected');
});

test('disconnect, timeout and exit remove the solution immediately',()=>{
  for(const action of ['disconnect','timeout','exit']) {
    const state=transition(transition(start,'reveal',2000),action,3000);
    assert.deepEqual(projected(state,item,4000),{});
    assert.deepEqual(projected(transition(state,'reveal',5000),item,6000),{});
    if(action!=='timeout')assert.deepEqual(projected(transition(state,'start',6000),item,7000),{});
  }
});
