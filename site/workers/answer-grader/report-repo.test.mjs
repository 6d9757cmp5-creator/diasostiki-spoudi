import test from 'node:test';
import assert from 'node:assert/strict';
import {postToReports,REPORT_REPO} from './src/report-repo.mjs';
const approved={id:1482271400,private:true,full_name:REPORT_REPO};
const dummy='synthetic';
for (const [label,target] of [['public',{...approved,private:false}],['wrong ID',{...approved,id:1}],['wrong name',{...approved,full_name:'example/other'}],['unavailable',null]]) {
 test('blocks write: '+label,async()=>{
  const calls=[];
  await assert.rejects(postToReports(REPORT_REPO,'/issues',dummy,{},async(url,init)=>{calls.push(init.method);return {ok:Boolean(target),json:async()=>target}}));
  assert.deepEqual(calls,['GET']);
 });
}
test('rejects wrong repo and malformed write paths with no network',async()=>{
 const fetcher=()=>{throw Error('network must not be used')};
 for(const [name,path] of [['example/other','/issues'],[REPORT_REPO,'/issues/0/comments'],[REPORT_REPO,'/issues/9007199254740992/comments'],[REPORT_REPO,'/issues?x=1']])await assert.rejects(postToReports(name,path,dummy,{},fetcher),/Invalid/);
});
for (const path of ['/issues','/issues/12/comments']) {
 test('checks metadata before one write '+path,async()=>{
  const calls=[];
  const response={ok:true};
  const r=await postToReports(REPORT_REPO,path,dummy,{title:'Synthetic'},async(url,init)=>{calls.push({url,method:init.method,redirect:init.redirect});return init.method==='GET'?{ok:true,json:async()=>approved}:response});
  assert.equal(r,response);
  assert.deepEqual(calls,[{url:'https://api.github.com/repos/'+REPORT_REPO,method:'GET',redirect:'manual'},{url:'https://api.github.com/repos/'+REPORT_REPO+path,method:'POST',redirect:'manual'}]);
 });
}
test('never retries ambiguous failed write',async()=>{
 let posts=0;
 await assert.rejects(postToReports(REPORT_REPO,'/issues',dummy,{},async(url,init)=>{if(init.method==='GET')return {ok:true,json:async()=>approved};posts++;throw Error('network');}));
 assert.equal(posts,1);
});

test('redirect responses cannot cause a second request or a public write',async()=>{
 for(const status of [301,302,307,308]){
  const calls=[];
  await assert.rejects(postToReports(REPORT_REPO,'/issues',dummy,{},async(url,init)=>{calls.push(init.method);return {ok:false,status};}));
  assert.deepEqual(calls,['GET']);
  const writes=[];
  const r=await postToReports(REPORT_REPO,'/issues',dummy,{},async(url,init)=>{writes.push(init.method);return init.method==='GET'?{ok:true,json:async()=>approved}:{ok:false,status};});
  assert.equal(r.ok,false);
  assert.deepEqual(writes,['GET','POST']);
 }
});

async function mockReportReceiver(t){
 const worker=(await import('./src/index.js')).default;
 const writes=[];
 t.mock.method(globalThis,'fetch',async (url,init)=>{
  const repo='https://api.github.com/repos/'+REPORT_REPO;
  if(url===repo && init.method==='GET')return Response.json(approved);
  assert.equal(url,repo+'/issues');
  assert.equal(init.method,'POST');
  writes.push(JSON.parse(init.body));
  return Response.json({},{status:201});
 });
 const report=payload=>worker.fetch(new Request('https://mock.invalid/report',{
  method:'POST',headers:{Origin:'https://6d9757cmp5-creator.github.io','Content-Type':'application/json'},
  body:JSON.stringify(payload)
 }),{GITHUB_ISSUES_TOKEN:dummy});
 return {report,writes};
}

test('directory reports reach the private destination with only a shared notice ID',async t=>{
 const {report,writes}=await mockReportReceiver(t);
 const item={category:'content',page:'contacts.html',question:'L-tel-4'};
 for(const extra of [{page:'protocols.html'},{area:'sample'},{phone:'sample'},{lesson:1},{question:'L-tel-5'}]){
  assert.equal((await report({...item,...extra})).status,400);
 }
 assert.equal(writes.length,0);
 assert.equal((await report(item)).status,200);
 assert.equal(writes.length,1);
 assert.ok(writes[0].body.includes('contacts.html#L-tel-4'));
});

test('safety reports accept just the 65 page-specific positions without chapter or personal data',async t=>{
 const {report,writes}=await mockReportReceiver(t);
 const pairs=[['contacts.html','aed'],['algorithms.html','alg'],['profession-law.html','law'],['profession-law.html','act']];
 for(let i=1;i<=20;i++){
  const n=String(i).padStart(2,'0');
  pairs.push(['saek-course-'+n+'.html',n]);
 }
 pairs.push(
  ['farmaka.html','colors'],['farmaka.html','cards'],['farmaka.html','clinical'],
  ['global-standard.html','scope'],['theory.html','theory'],['practical_exam.html','video'],
  ['saek-exams.html','results'],['profession-law.html','guide'],['profession-law.html','legal'],
  ['mentor-airway.html','airway'],['mentor-auscultation.html','sounds'],['mentor-equipment.html','devices'],
  ['mentor-handover.html','handover'],['mentor-vitals.html','vitals'],['mentor-vitals.html','record'],
  ['protocols.html','topics'],['contacts.html','emergency'],['contacts.html','admin'],
  ['global-standard.html','roles'],['practical_exam.html','scenarios'],
  ...['good','weak','wave'].map(id=>['mentor-vitals.html',id,'?topic=spo2']),
  ['exam-sim.html','sim','?type=eoppep'],['exam-sim.html','simsaek','?type=saek'],
  ['exam-sim.html','simpractice','?type=practical']
 );
 for(const course of ['bls','pbls','ils','phtls','als']){
  for(const key of ['ratio','mixed','oral'])pairs.push(['seminar-prep.html',key+course,'?section=study&notice='+key,course]);
 }
 for(const [page,key,query='',fragment] of pairs){
  const question='L-safe-'+key;
  const item={category:'content',page,question};
  const other=page==='protocols.html'?'theory.html':'protocols.html';
  assert.equal((await report({...item,page:other})).status,400);
  assert.equal((await report({...item,lesson:1})).status,400);
  assert.equal((await report(item)).status,200,question);
  const route=key==='theory'?'theory.html?view=catalog':page+query;
  assert.ok(writes.at(-1).body.includes(route+'#'+(fragment||question)));
 }
 assert.equal(writes.length,65);
});

test('branching exercise accepts only public prompts and paragraphs, without learner state',async t=>{
 const {report,writes}=await mockReportReceiver(t);
 for(let n=1;n<=25;n++){
  const question='L-park-'+String(n).padStart(2,'0');
  const item={category:n<=6?'answer':'content',page:'cases.html',question};
  for(const extra of [{page:'practice.html'},{lesson:1},{paragraph:1},{path:[1]},{end:'safe'},{choice:2}]){
   assert.equal((await report({...item,...extra})).status,400);
  }
  assert.equal((await report(item)).status,200,question);
  assert.ok(writes.at(-1).body.includes('cases.html#'+question));
 }
 assert.equal((await report({category:'content',page:'cases.html',question:'L-park-26'})).status,400);
 for(const course of Array.from({length:20},(_,i)=>String(i+1).padStart(2,'0'))){
  for(let n=1;n<=12;n++){
   const question='L-cs-'+course+'-'+String(n).padStart(2,'0');
   const item={category:'content',page:'cases.html',question};
   assert.equal((await report({...item,path:[0]})).status,400);
   assert.equal((await report(item)).status,200,question);
   assert.ok(writes.at(-1).body.includes('cases.html#'+question));
  }
 }
 for(let level=1;level<=6;level++) {
  for(let n=1;n<=24;n++) {
   const question='L-lv-0'+level+'-'+String(n).padStart(2,'0');
   const item={category:'content',page:'cases.html',question};
   assert.equal((await report({...item,score:1})).status,400);
   assert.equal((await report(item)).status,200,question);
   assert.ok(writes.at(-1).body.includes('cases.html#'+question));
  }
 }
 for(let unit=1;unit<=37;unit++) {
  for(let n=1;n<=12;n++) {
   const question='L-in-'+String(unit).padStart(2,'0')+'-'+String(n).padStart(2,'0');
   const item={category:'content',page:'cases.html',question};
   assert.equal((await report({...item,score:1})).status,400);
   assert.equal((await report(item)).status,200,question);
   assert.ok(writes.at(-1).body.includes('cases.html#'+question));
  }
 }
 for(const [prefix,count] of [['L-sm-',60],['L-ds-',17],['L-ep-',31]]) for(let unit=1;unit<=count;unit++) {
  for(let n=1;n<=12;n++) {
   const question=prefix+String(unit).padStart(2,'0')+'-'+String(n).padStart(2,'0');
   const item={category:'content',page:'cases.html',question};
   assert.equal((await report({...item,score:1})).status,400);
   assert.equal((await report(item)).status,200,question);
   assert.ok(writes.at(-1).body.includes('cases.html#'+question));
  }
 }
 for(const question of ['L-ep-00-01','L-ep-32-01','L-ep-01-13','L-ds-00-01','L-ds-18-01','L-ds-01-13','L-sm-00-01','L-sm-61-01','L-sm-12-13','L-in-38-01','L-in-06-13','L-lv-07-01','L-lv-06-25','L-cs-10-13','L-cs-21-01','L-cs-08-00']){
  assert.equal((await report({category:'content',page:'cases.html',question})).status,400);
 }
 assert.equal(writes.length,2149);
});
