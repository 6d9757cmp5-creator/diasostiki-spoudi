import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { openCoordinator } from './academic-coordinator.mjs';
import { coordinatorServer, sendEvent, exportBackup, restoreBackup, inspectFile, runInspection } from './academic-runtime.mjs';
const task=(id,depends=[])=>({id,record:id,check:id,inputHash:'b'.repeat(64),depends,workers:['worker-1','worker-2','worker-3'],primary:'worker-1',priority:2,size:'small',initial:'partial',estimateMs:10});
function fixture(t){const dir=mkdtempSync(join(tmpdir(),'ekab-runtime-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return {dir,cfg:{file:join(dir,'queue.db'),tasks:[task('a')],revision:'a'.repeat(40),deadline:100000,reserveMs:100,leaseMs:1000,reviewers:['reviewer'],operators:['operator'],clock:()=>1}};}
const digest=b=>createHash('sha256').update(b).digest('hex');
test('TLS: concurrent workers, authenticated identity, idempotency, invalid evidence',async t=>{
 const {dir,cfg}=fixture(t);const c=openCoordinator(cfg);t.after(()=>c.close());
 execFileSync('/usr/bin/openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem')],{stdio:'ignore'});
 const key=readFileSync(join(dir,'key.pem')),cert=readFileSync(join(dir,'cert.pem'));
 const credentials=Object.fromEntries(['worker-1','worker-2','worker-3','reviewer','operator'].map(id=>[id,randomBytes(32).toString('hex')]));
 const server=coordinatorServer({coordinator:c,credentials,key,cert});await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});t.after(()=>new Promise(ok=>server.close(ok)));
 const url='https://127.0.0.1:'+server.address().port+'/v1/event';
 const send=(actor,requestId,event,evidence)=>sendEvent({url,ca:cert,token:credentials[actor],requestId,event,evidence});
 const claims=await Promise.all(['worker-1','worker-2','worker-3'].map(id=>send(id,'claim',{type:'claim',worker:'worker-1'})));
 assert.equal(claims.filter(x=>x.result).length,1);const a=claims.find(x=>x.result).result,actor=a.lease.worker;
 assert.equal((await send(actor,'claim',{type:'claim'})).result.lease.token,a.lease.token);
 await assert.rejects(sendEvent({url,ca:cert,token:randomBytes(32).toString('hex'),requestId:'bad',event:{type:'claim'}}),/401/);
 await assert.rejects(send(actor,'fake-review',{type:'review',id:'a',digest:'a'.repeat(64),decision:'accept'}),/409/);
 const bytes=Buffer.from('real evidence');const ev={type:'submit',id:'a',token:a.lease.token,digest:digest(bytes)};
 await assert.rejects(send(actor,'bad-evidence',ev,Buffer.from('wrong')),/409/);
 assert.equal((await send(actor,'submit',ev,bytes)).status,'review');
 assert.equal((await send('reviewer','review',{type:'review',id:'a',digest:digest(bytes),decision:'accept'})).status,'done');
 assert.equal(c.verifyEvidence().allReviewed,true);
});
test('backup and restore preserve approved evidence and reject tampering/overwrite',async t=>{
 const {dir,cfg}=fixture(t);const c=openCoordinator(cfg);t.after(()=>c.close());
 const a=c.apply('worker-1','claim',{type:'claim'}).result,bytes=Buffer.from('evidence');
 c.apply('worker-1','submit',{type:'submit',id:'a',token:a.lease.token,digest:digest(bytes)},bytes);
 c.apply('reviewer','review',{type:'review',id:'a',digest:digest(bytes),decision:'accept'});
 const destination=join(dir,'backup.db');const out=await exportBackup({source:cfg.file,destination,revision:cfg.revision});
 await assert.rejects(exportBackup({source:cfg.file,destination,revision:cfg.revision}),/EEXIST/);
 const restored=join(dir,'restored.db');assert.equal(restoreBackup({source:destination,destination:restored,revision:cfg.revision,sha256:out.sha256}).sequence,1);
 const r=openCoordinator({...cfg,file:restored});try{assert.equal(r.verifyEvidence().allReviewed,true);assert.equal(r.snapshot().tasks[0].status,'done');}finally{r.close();}
 await assert.rejects(exportBackup({source:cfg.file,destination:join(dir,'wrong.db'),revision:'c'.repeat(40)}),/revision/);
 const corrupted=readFileSync(destination);corrupted[0]^=1;writeFileSync(destination,corrupted);
 assert.throws(()=>restoreBackup({source:destination,destination:join(dir,'bad.db'),revision:cfg.revision,sha256:out.sha256}),/digest/);
});
test('real JSON and short video inspection, malformed data and symlink rejected',t=>{
 const {dir}=fixture(t);writeFileSync(join(dir,'a.json'),'[1,2,3]');writeFileSync(join(dir,'bad.json'),'{');
 assert.equal(inspectFile({root:dir,path:'a.json',kind:'json'}).detail.entries,3);
 assert.throws(()=>inspectFile({root:dir,path:'bad.json',kind:'json'}));
 symlinkSync(join(dir,'a.json'),join(dir,'link.json'));assert.throws(()=>inspectFile({root:dir,path:'link.json',kind:'json'}),/unsafe/);
 assert.throws(()=>inspectFile({root:dir,path:'../outside',kind:'binary'}),/unsafe/);
 execFileSync('/usr/bin/ffmpeg',['-v','error','-f','lavfi','-i','color=size=64x64:rate=5:color=black','-t','1','-c:v','mpeg4',join(dir,'test.mp4')],{timeout:10000});
 const report=inspectFile({root:dir,path:'test.mp4',kind:'media'});assert.equal(report.detail.streams[0].width,64);assert.equal(report.technicalOnly,true);assert.equal(report.sha256,digest(readFileSync(join(dir,'test.mp4'))));
});

test('three clients execute real independent files through the queue and preserve results',async t=>{
 const {dir,cfg}=fixture(t);const manifest={};cfg.tasks=['a','b','c'].map(id=>{const bytes=Buffer.from(JSON.stringify({id}));writeFileSync(join(dir,id+'.json'),bytes);manifest[id]={path:id+'.json',kind:'json'};return {...task(id),inputHash:digest(bytes)};});
 cfg.clock=Date.now;cfg.deadline=Date.now()+30000;cfg.leaseMs=3000;cfg.reserveMs=2000;
 const c=openCoordinator(cfg);t.after(()=>c.close());
 execFileSync('/usr/bin/openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem')],{stdio:'ignore'});
 const key=readFileSync(join(dir,'key.pem')),cert=readFileSync(join(dir,'cert.pem'));
 const credentials=Object.fromEntries(['worker-1','worker-2','worker-3','reviewer','operator'].map(id=>[id,randomBytes(32).toString('hex')]));
 const server=coordinatorServer({coordinator:c,credentials,key,cert});await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});t.after(()=>new Promise(ok=>server.close(ok)));
 const url='https://127.0.0.1:'+server.address().port+'/v1/event';
 const results=await Promise.all(['worker-1','worker-2','worker-3'].map(id=>runInspection({connection:{url,ca:cert,token:credentials[id]},root:dir,manifest})));
 assert.equal(results.filter(x=>x.status==='review').length,3);const state=c.snapshot();assert.equal(state.tasks.filter(x=>x.attempts===1).length,3);
 for(const a of state.tasks){await sendEvent({url,ca:cert,token:credentials.reviewer,requestId:'review-'+a.id,event:{type:'review',id:a.id,digest:a.evidence.digest,decision:'accept'}});}
 assert.equal(c.verifyEvidence().verified,3);
});
