import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chapterReview,reviewDestination,scheduleReviews} from './review.mjs';
import {pickFive,HISTORY_KEY} from '../../services/study-plan/pentalepto.mjs?v=3';

const bank=JSON.parse(readFileSync(new URL('../../content/saek/exam-bank.json',import.meta.url),'utf8')).items;
const topics=bank.map(q=>({...q,section:'saek'}));
const exam={type:'saek',endedAt:300,topics:topics.slice(0,6)};
const ids=exam.topics.map(q=>q.id);
test('all chapter references agree with the question id, and unrelated links cannot become destinations',()=>{
 assert.equal(topics.length,247);
 for(const t of topics)assert.equal(chapterReview(t).href,t.href.replace('#','?review=answer#'));
 for(const change of [{section:'eoppep'},{href:'javascript:void(0)'},{href:topics[1].href},{id:'other'}])
  assert.equal(chapterReview({...topics[0],...change}),null);
});
test('only new mistakes become due after two days, with no text or duplicate entries',()=>{
 const old={[ids[5]]:{at:340,ok:true}};
 let writes=0,history=old;
 const storage={getItem:()=>JSON.stringify(history),setItem(key,value){assert.equal(key,HISTORY_KEY);writes++;history=JSON.parse(value)}};
 const results=Object.fromEntries(['incorrect','partial','correct','uncertain','incorrect','partial'].map((verdict,i)=>[ids[i],{ok:i!==4,verdict,studentAnswer:'private'}]));
 scheduleReviews(exam,results,storage,350);
 assert.deepEqual(history,{...old,[ids[0]]:{ok:false,at:350},[ids[1]]:{ok:false,at:350}});
 const due=now=>pickFive(topics,new Set(),history,{now}).map(q=>q.id);
 assert.deepEqual(due(350+2*864e5-1),[]);
 assert.deepEqual(due(350+2*864e5),ids.slice(0,2));
 scheduleReviews({...exam,results},results,storage,400);
 scheduleReviews({...exam,type:'eoppep'},results,storage,400);
 assert.equal(writes,1);
});
test('unreadable history is never overwritten',()=>{
 for(const data of ['null','[]','{']){
  let writes=0;
  scheduleReviews(exam,{[ids[0]]:{ok:true,verdict:'partial'}},{getItem:()=>data,setItem(){writes++}},350);
  assert.equal(writes,0);
 }
});

test('all EOPPEP questions lead to the reader without starting another exam',()=>{
 const questions=JSON.parse(readFileSync(new URL('../../official_questions.json',import.meta.url),'utf8'));
 assert.equal(questions.length,314);
 for(const q of questions){
  const link=reviewDestination({section:'eoppep',id:q.id});
  assert.equal(link.href,'theory.html?section=study&question='+q.id);
 }
 for(const id of ['EOP-A-000','EOP-A-106','EOP-B-210','EOP-A-001&mode=exam'])
  assert.equal(reviewDestination({section:'eoppep',id}),null);
});
