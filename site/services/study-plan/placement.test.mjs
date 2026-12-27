import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STORAGE_KEY,CONTEXT_KEY,assessmentSession,readAssessments,assessmentLink,activeRoutes,withoutAssessment,
 pickQuestions,buildOptions,summarize,rng,ROUTES,questionReference,refreshQuestions} from './placement.mjs';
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



function local(){
 const values=new Map();
 return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
}
function attempt(route='saek',seed='x'){
 const ids=pickQuestions(route,route==='saek'?saek:eopBank,{seed});
 return {v:1,route,seed,ids,answers:{[ids[0]]:{ok:false}}};
}

test('a saved v1 attempt survives starting the other route and keeps its question order',()=>{
 const storage=local(),first=attempt();
 storage.setItem(STORAGE_KEY,JSON.stringify(first));
 const eop=assessmentSession(storage,'eoppep');
 assert.equal(eop.run,undefined);
 assert.ok(eop.save(attempt('eoppep')));
 const runs=readAssessments(storage.getItem(STORAGE_KEY));
 assert.deepEqual(runs.saek,first);
 assert.equal(assessmentLink(runs,'saek').href,'placement.html?route=saek');
 assert.deepEqual(activeRoutes(runs),['eoppep','saek']);
});

test('two tabs on different routes keep both answers without nesting records',()=>{
 const storage=local(),s=assessmentSession(storage,'saek'),e=assessmentSession(storage,'eoppep');
 const a=attempt(),b=attempt('eoppep');
 for(let i=1;i<20;i++){
  a.answers[a.ids[i]]={ok:true};b.answers[b.ids[i]]={ok:false};
  assert.ok(s.save(a));assert.ok(e.save(b));
 }
 const raw=storage.getItem(STORAGE_KEY);
 assert.equal(JSON.parse(raw).alternate.alternate,undefined);
 const runs=readAssessments(raw);
 assert.deepEqual(runs,{saek:a,eoppep:b});
 assert.deepEqual(activeRoutes(runs),['saek']);
 assert.match(assessmentLink(runs,'eoppep').text,/Αποτέλεσμα/);
});

test('a stale tab cannot replace another answer or write after reset or change of learner',()=>{
 const storage=local(),a=attempt(),s=assessmentSession(storage,'saek');
 const stale=assessmentSession(storage,'saek');
 assert.ok(s.save(a));assert.equal(stale.save(attempt('saek','other')),false);
 storage.removeItem(STORAGE_KEY);assert.equal(s.save(a),false);
 const next=assessmentSession(storage,'saek');assert.ok(next.save(a));
 storage.setItem(CONTEXT_KEY,'different');
 assert.equal(next.save(a),false);
 assert.equal(assessmentSession(storage,'saek').run,undefined);
});

test('selective reset removes only the chosen assessment in either order',()=>{
 for(const route of ['saek','eoppep']){
  const storage=local();
  for(const name of ['saek','eoppep'])assessmentSession(storage,name).save(attempt(name));
  const other=route==='saek'?'eoppep':'saek';
  const reset=withoutAssessment(storage.getItem(STORAGE_KEY),route,null);
  assert.deepEqual(readAssessments(reset),{[other]:attempt(other)});
  assert.equal(withoutAssessment(reset,route,null),reset);
  assert.equal(withoutAssessment(reset,other,null),null);
 }
});

test('an invalid route or a duplicated question cannot be selected as a saved run',()=>{
 const bad=attempt();bad.ids[4]=bad.ids[0];
 assert.deepEqual(readAssessments(JSON.stringify(bad)),{});
 assert.deepEqual(readAssessments('not-json'),{});
 assert.deepEqual(readAssessments(JSON.stringify({...attempt(),route:'constructor'})),{});
 assert.deepEqual(readAssessments(JSON.stringify({...bad,alternate:attempt('eoppep')})),{eoppep:attempt('eoppep')});
});

test('only completed source checks with a URL and location can enter either assessment',()=>{
 for(const [route,bank] of [['saek',saek],['eoppep',eopBank]]){
  const available=new Set(bank.filter(questionReference).map(q=>q.id));
  const seen=new Set();
  for(let i=0;i<180;i++){
   const ids=pickQuestions(route,bank,{seed:'set-'+i});
   assert.equal(ids.length,ROUTES[route].count);
   assert.equal(new Set(ids).size,ids.length);
   for(const id of ids){assert(available.has(id));seen.add(id)}
  }
  for(const q of bank.filter(q=>q.sourceCheck?.startsWith('pending-')))assert(!seen.has(q.id));
 }
 assert.equal(questionReference({...saek[0],sourceSection:''}),null);
 assert.equal(questionReference({...saek[0],source:''}),null);
 assert.equal(questionReference({...saek[0],sourceCheck:'pending-2026-01-01'}),null);
});
test('resume preserves past answers and replaces only unanswered pending questions in the same subject',()=>{
 for(const [route,bank] of [['saek',saek],['eoppep',eopBank]]){
  const run=attempt(route),byId=new Map(bank.map(q=>[q.id,q]));
  const topic=q=>route==='saek'?q.courseId:q.group;
  const old=run.ids[2],subject=topic(byId.get(old));
  const changed=bank.map(q=>[old,run.ids[0]].includes(q.id)?{...q,sourceCheck:'pending-2026-01-01'}:q);
  const updated=refreshQuestions(run,changed);
  assert.notEqual(updated[2],old);assert.equal(topic(byId.get(updated[2])),subject);
  assert.equal(new Set(updated).size,run.ids.length);
  assert.deepEqual(updated.filter((_,i)=>i!==2),run.ids.filter((_,i)=>i!==2));
  assert.deepEqual(refreshQuestions(run,changed),updated);
  assert.equal(refreshQuestions(run,changed.filter(q=>run.ids.includes(q.id))),null);
  assert.equal(refreshQuestions(run,bank.filter(q=>q.id!==old)),null);
 }
});
