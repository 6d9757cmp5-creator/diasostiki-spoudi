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
