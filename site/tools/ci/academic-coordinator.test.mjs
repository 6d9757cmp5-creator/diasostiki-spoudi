import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { openCoordinator } from './academic-coordinator.mjs';
const digest = x=>createHash('sha256').update(x).digest('hex');
const sample=(id,record=id,depends=[])=>({id,record,check:id,inputHash:'b'.repeat(64),depends,workers:['worker-1','worker-2','worker-3'],primary:'worker-1',priority:2,size:'small',initial:'partial',estimateMs:10});
function setup(t,tasks=[sample('a')],extra={}){
 const dir=mkdtempSync(join(tmpdir(),'ekab-coord-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 return {file:join(dir,'queue.db'),tasks,revision:'a'.repeat(40),deadline:1000,reserveMs:100,leaseMs:100,reviewers:['reviewer'],operators:['operator'],...extra};
}
const claim={type:'claim'};
const bytes=Buffer.from('real test evidence');
const submit=(lease,extra={})=>({type:'submit',id:lease.id,token:lease.lease.token,digest:digest(bytes),...extra});

test('three separate processes contend for one database, exactly one claim',async t=>{
 const cfg=setup(t);const db=openCoordinator({...cfg,clock:()=>1});db.close();
 const url=new URL('./academic-coordinator.mjs',import.meta.url).href;
 const script="import {openCoordinator} from "+JSON.stringify(url)+"; const c=openCoordinator({...JSON.parse(process.argv[1]),clock:()=>1}); try {console.log(JSON.stringify(c.apply(process.argv[2],'claim', {type:'claim'})));} finally {c.close();}";
 const jobs=['worker-1','worker-2','worker-3'].map(worker=>new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--input-type=module','-e',script,JSON.stringify(cfg),worker]);let stdout='',stderr='';p.stdout.on('data',d=>stdout+=d);p.stderr.on('data',d=>stderr+=d);p.on('error',reject);p.on('close',code=>code===0?resolve(JSON.parse(stdout)):reject(Error(stderr)));
 }));
 const results=await Promise.all(jobs);assert.equal(results.filter(x=>x.result).length,1);
 const c=openCoordinator({...cfg,clock:()=>1});try{assert.equal(c.snapshot().tasks[0].attempts,1);}finally{c.close();}
});

test('restart preserves lease, lost response replay and actual evidence; roles enforced',t=>{
 const cfg=setup(t);let now=1;let c=openCoordinator({...cfg,clock:()=>now});
 const a=c.apply('worker-1','r1',claim).result;c.close();c=openCoordinator({...cfg,clock:()=>now});
 try{
  assert.equal(c.apply('worker-1','r1',claim).result.lease.token,a.lease.token);
  assert.equal(c.apply('worker-2','r2',claim).result,null);
  assert.throws(()=>c.apply('worker-2','s1',submit(a),bytes),/lease/);
  assert.throws(()=>c.apply('worker-1','s1',submit(a)),/bytes/);
  assert.throws(()=>c.apply('worker-1','s1',submit(a),Buffer.from('fake')),/mismatch/);
  assert.equal(c.apply('worker-1','s1',submit(a),bytes).status,'review');
  assert.equal(c.apply('worker-1','s1',submit(a),bytes).replayed,true);
  assert.throws(()=>c.apply('worker-1','s1',{type:'fail',id:'a',token:a.lease.token,reason:'x'}),/different content/);
  assert.throws(()=>c.apply('worker-1','r1',claim),/stale/);
  assert.throws(()=>c.apply('worker-1','rv',{type:'review',id:'a',digest:digest(bytes),decision:'accept'}),/role/);
  assert.equal(c.apply('reviewer','rv',{type:'review',id:'a',digest:digest(bytes),decision:'accept'}).status,'done');
  assert.deepEqual(c.verifyEvidence(),{revision:cfg.revision,verified:1,total:1,allReviewed:true,releaseAuthorized:false});
 }finally{c.close();}
});

test('corrupted evidence blocks review and audit; transaction rolls back',t=>{
 const cfg=setup(t);const c=openCoordinator({...cfg,clock:()=>1});
 try{const a=c.apply('worker-1','c',claim).result;c.apply('worker-1','s',submit(a),bytes);
  const other=new DatabaseSync(cfg.file);try{other.prepare('UPDATE artifacts SET bytes=?').run(Buffer.from('corrupt'));}finally{other.close();}
  assert.throws(()=>c.apply('reviewer','r',{type:'review',id:'a',digest:digest(bytes),decision:'accept'}),/corrupted/);
  assert.throws(()=>c.verifyEvidence(),/corrupted/);assert.equal(c.snapshot().tasks[0].status,'review');
 }finally{c.close();}
});

test('expired lease, restart, recovery and budget deadline resist client overrides',t=>{
 const cfg=setup(t,[sample('a'),sample('b','b',['a'])],{maxAttempts:2});let now=1;const c=openCoordinator({...cfg,clock:()=>now});
 try{const a=c.apply('worker-1','c',claim).result;now=102;
  assert.throws(()=>c.apply('worker-1','s',submit(a,{now:1}),bytes),/lease/);
  c.apply('operator','tick',{type:'tick'});
  assert.equal(c.snapshot().tasks[0].status,'recovery');
  assert.throws(()=>c.apply('worker-1','rec',{type:'recover',id:'a',disposition:'no-output'}),/role/);
  c.apply('operator','rec',{type:'recover',id:'a',disposition:'no-output'});
  const a2=c.apply('worker-2','c',claim).result;assert.notEqual(a2.lease.token,a.lease.token);
  assert.throws(()=>c.apply('worker-1','s2',submit(a),bytes),/lease/);
  now=203;c.apply('operator','tick2',{type:'tick'});c.apply('operator','rec2',{type:'recover',id:'a',disposition:'no-output'});
  assert.equal(c.snapshot().tasks[0].status,'blocked');assert.equal(c.apply('worker-3','c',claim).result,null);
  now=202;assert.throws(()=>c.apply('operator','back',{type:'tick'}),/backwards/);
 }finally{c.close();}
 const fresh=setup(t,[sample('x')]);const late=openCoordinator({...fresh,clock:()=>895});
 try{assert.equal(late.apply('worker-1','late',{type:'claim',deadline:999999,reserveMs:0,now:1}).result,null);}finally{late.close();}
});

test('mismatched revision and corrupt state fail closed',t=>{
 const cfg=setup(t);let c=openCoordinator({...cfg,clock:()=>1});c.close();
 assert.throws(()=>openCoordinator({...cfg,revision:'c'.repeat(40),clock:()=>1}),/mismatch/);
 const other=new DatabaseSync(cfg.file);try{other.exec("UPDATE state SET payload='{}'");}finally{other.close();}
 c=openCoordinator({...cfg,clock:()=>1});try{assert.throws(()=>c.snapshot(),/integrity/);}finally{c.close();}
});

test('abrupt process death rolls back uncommitted changes',async t=>{
 const cfg=setup(t);const c=openCoordinator({...cfg,clock:()=>1});c.close();
 const script="import {DatabaseSync} from 'node:sqlite';const d=new DatabaseSync(process.argv[1]);d.exec(\"BEGIN IMMEDIATE; UPDATE state SET payload='broken'\");console.log('locked');setInterval(()=>{},1000);";
 await new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--input-type=module','-e',script,cfg.file]);let stdout='',stderr='';const timer=setTimeout(()=>{p.kill('SIGKILL');reject(Error('child timeout'));},5000);
  p.stdout.on('data',d=>{stdout+=d;if(stdout.includes('locked'))p.kill('SIGKILL');});p.stderr.on('data',d=>stderr+=d);p.on('error',e=>{clearTimeout(timer);reject(e);});p.on('close',(_code,signal)=>{clearTimeout(timer);signal==='SIGKILL'&&stdout.includes('locked')?resolve():reject(Error(stderr));});
 });
 const reopened=openCoordinator({...cfg,clock:()=>1});try{assert.equal(reopened.snapshot().tasks[0].status,'pending');assert.equal(reopened.apply('worker-1','c',claim).result.id,'a');}finally{reopened.close();}
});

test('missing evidence after acceptance prevents successful audit',t=>{
 const cfg=setup(t);const c=openCoordinator({...cfg,clock:()=>1});
 try{const a=c.apply('worker-1','c',claim).result;c.apply('worker-1','s',submit(a),bytes);c.apply('reviewer','r',{type:'review',id:'a',digest:digest(bytes),decision:'accept'});
  const other=new DatabaseSync(cfg.file);try{other.exec('DELETE FROM artifacts');}finally{other.close();}
  assert.throws(()=>c.verifyEvidence(),/missing/);
 }finally{c.close();}
});

test('malformed identities and request IDs are rejected; unknown roles cannot dispatch',t=>{
 const cfg=setup(t);assert.throws(()=>openCoordinator({...cfg,reviewers:[undefined],clock:()=>1}),/roles/);
 const c=openCoordinator({...cfg,clock:()=>1});try{assert.throws(()=>c.apply('unknown','c',claim),/actor/);assert.throws(()=>c.apply('worker-1',undefined,claim),/request/);assert.throws(()=>c.apply('worker-1','c',{type:'heartbeat',token:1}),/task id/);}finally{c.close();}
});
