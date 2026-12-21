import test from 'node:test';
import assert from 'node:assert/strict';
import {project,publish} from './publish-private-hygiene.mjs';
const raw={generatedAt:'2026-12-21T11:56:59.219Z',scannedFiles:42,findings:[{severity:'critical',path:'private@example.com',value:'secret'}],duplicateFiles:[],duplicateBlocks:[],fixableJson:0};
const metadata={id:1482271400,private:true,full_name:'6d9757cmp5-creator/diasostiki-spoudi-reports'};
test('projection drops source paths, matched values and text',()=>{const p=project(raw);assert.equal(p.critical,1);assert.equal(p.findings,1);assert.doesNotMatch(JSON.stringify(p),/private@|secret|path/);});
test('refuses non-private or incorrect repository before writing',async()=>{let calls=0;await assert.rejects(publish(raw,'test',async()=>{calls++;return Response.json({...metadata,private:false});}));assert.equal(calls,1);});
test('creates only aggregate issue, retries update existing issue',async()=>{
  for(const exists of [false,true]){
    const writes=[];
    await publish(raw,'test',async(url,opt)=>{
      if(url.endsWith('-reports'))return Response.json(metadata);
      if(url.includes('/labels/'))return Response.json({name:'τεχνικός έλεγχος'});
      if(opt.method==='GET')return Response.json(exists?[{number:42,title:'Τεχνικός έλεγχος 2026-12-21'}]:[]);
      writes.push({url,opt});return Response.json({number:42});
    });
    assert.equal(writes.length,1);assert.equal(writes[0].opt.method,exists?'PATCH':'POST');assert.doesNotMatch(writes[0].opt.body,/private@|secret|path/);
  }
});
