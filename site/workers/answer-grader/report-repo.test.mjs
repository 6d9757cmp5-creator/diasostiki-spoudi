import test from 'node:test';
import assert from 'node:assert/strict';
import {postToReports,REPORT_REPO} from './src/report-repo.mjs';

test('refuses writes unless repository id and private visibility match',async()=>{
 const previous=globalThis.fetch; let posts=0;
 try {
  globalThis.fetch=async()=>({ok:true,json:async()=>({id:1482271400,private:false,full_name:REPORT_REPO})});
  await assert.rejects(postToReports(REPORT_REPO,'/issues','dummy',{title:'x'}),/Invalid reports destination/);
  assert.equal(posts,0);
  globalThis.fetch=async(url,options)=>{if(options.method==='POST')posts++;return {ok:true,json:async()=>({id:1482271400,private:true,full_name:REPORT_REPO})}};
  await postToReports(REPORT_REPO,'/issues','dummy',{title:'x'});
  assert.equal(posts,1);
 } finally {globalThis.fetch=previous}
});
