import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pickQuestions,buildOptions,summarize,rng,ROUTES} from './placement.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const saek=read('../../content/saek/exam-bank.json').items,mcq=read('../../content/saek/exam-mcq.json');
const eop=read('../../official_questions.json'),eopBank=Array.isArray(eop)?eop:eop.questions;

test('ΣΑΕΚ: 40 questions, two from each of the 20 courses; same seed gives the same set',()=>{
 const ids=pickQuestions('saek',saek,{seed:'a'});
 assert.equal(ids.length,40);
 const per={};for(const id of ids){const c=saek.find(q=>q.id===id).courseId;per[c]=(per[c]||0)+1}
 assert.equal(Object.keys(per).length,20);assert.ok(Object.values(per).every(n=>n===2));
 assert.deepEqual(pickQuestions('saek',saek,{seed:'a'}),ids);
 assert.notDeepEqual(pickQuestions('saek',saek,{seed:'b'}),ids);
});
test('count stays between 20 and 50; ΕΟΠΠΕΠ is half Α and half Β',()=>{
 assert.equal(pickQuestions('saek',saek,{seed:'a',count:5}).length,20);
 assert.equal(pickQuestions('saek',saek,{seed:'a',count:99}).length,50);
 const ids=pickQuestions('eoppep',eopBank,{seed:'a'});
 assert.equal(ids.length,ROUTES.eoppep.count);
 const g=ids.map(id=>eopBank.find(q=>q.id===id).group);
 assert.equal(g.filter(x=>x==='A').length,10);
});
test('every ΣΑΕΚ question has four options with exactly one correct, in a stable order',()=>{
 for(const q of saek){const o=buildOptions(q,mcq,'s');assert.equal(o.length,4,q.id);assert.equal(o.filter(x=>x.right).length,1);assert.deepEqual(buildOptions(q,mcq,'s'),o)}
 assert.equal(buildOptions({id:'x',answer:'a'},mcq,'s'),null);
});
test('different answers give a different next step',()=>{
 const ids=pickQuestions('saek',saek,{seed:'a'});
 const allRight=Object.fromEntries(ids.map(id=>[id,{ok:true}]));
 const r0=summarize('saek',{ids,answers:allRight},saek);
 assert.equal(r0.pct,100);assert.equal(r0.next.href,'saek-exams.html');
 // wrong only in course 05 → next step is course 05
 const miss=Object.fromEntries(ids.map(id=>[id,{ok:saek.find(q=>q.id===id).courseId!=='05'}]));
 const r1=summarize('saek',{ids,answers:miss},saek);
 assert.match(r1.next.href,/^saek-course-05\.html#lesson-\d+$/);assert.match(r1.next.why,/0 από 2/);
 // wrong only in course 12 → different step
 const miss2=Object.fromEntries(ids.map(id=>[id,{ok:saek.find(q=>q.id===id).courseId!=='12'}]));
 const r2=summarize('saek',{ids,answers:miss2},saek);
 assert.match(r2.next.href,/^saek-course-12\.html/);assert.notEqual(r1.next.href,r2.next.href);
 assert.ok(r1.level&&r1.pct>r2.pct-5);
 // all wrong → starts from the lowest course
 const none=Object.fromEntries(ids.map(id=>[id,{ok:false}]));
 assert.match(summarize('saek',{ids,answers:none},saek).next.href,/^saek-course-01\.html/);
});
test('ΕΟΠΠΕΠ: weaker group decides the next step',()=>{
 const ids=pickQuestions('eoppep',eopBank,{seed:'a'});
 const grp=id=>eopBank.find(q=>q.id===id).group;
 const a=summarize('eoppep',{ids,answers:Object.fromEntries(ids.map(id=>[id,{ok:grp(id)==='B'}]))},eopBank);
 assert.match(a.next.why,/Ομάδας Α/);
 const b=summarize('eoppep',{ids,answers:Object.fromEntries(ids.map(id=>[id,{ok:grp(id)==='A'}]))},eopBank);
 assert.match(b.next.why,/Ομάδας Β/);assert.notEqual(a.next.href,b.next.href);
});
test('partial assessment still summarizes what was answered',()=>{
 const ids=pickQuestions('saek',saek,{seed:'a'});
 const r=summarize('saek',{ids,answers:{[ids[0]]:{ok:true},[ids[1]]:{ok:false}}},saek);
 assert.equal(r.total,2);assert.equal(r.pct,50);
 assert.ok(typeof rng('x')()==='number');
});
