import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { openCoordinator } from './academic-coordinator.mjs';
const task=(id,depends=[])=>({id,record:id,check:id,inputHash:'b'.repeat(64),depends,workers:['worker-1','worker-2','worker-3'],primary:'worker-1',priority:2,size:'small',initial:'partial',estimateMs:10});
const bytes=Buffer.from('real test evidence');
const digest=createHash('sha256').update(bytes).digest('hex');
function fixture(t,tasks=[task('a')]) {
  const dir=mkdtempSync(join(tmpdir(),'ekab-hardening-')); let now=1;
  const file=join(dir,'queue.db');
  const c=openCoordinator({file,tasks,revision:'a'.repeat(40),deadline:1000,reserveMs:100,leaseMs:100,reviewers:['reviewer'],operators:['operator'],clock:()=>now});
  t.after(()=>{c.close();rmSync(dir,{recursive:true,force:true});});
  return {c,file,setNow:n=>{now=n;},removeEvidence:()=>{const db=new DatabaseSync(file);try{db.exec('DELETE FROM artifacts');}finally{db.close();}}};
}
const claim=(c,req='claim',worker='worker-1')=>c.apply(worker,req,{type:'claim'}).result;
const submit=(c,a,req='submit')=>c.apply(a.lease.worker,req,{type:'submit',id:a.id,token:a.lease.token,digest},bytes);
const review=(c,id,req='review')=>c.apply('reviewer',req,{type:'review',id,digest,decision:'accept'});
function finish(c,id){const a=claim(c,'claim-'+id);assert.equal(a.id,id);submit(c,a,'submit-'+id);review(c,id,'review-'+id);}
test('lost prerequisite evidence blocks a new dependent claim without incrementing attempts',t=>{
  const {c,removeEvidence}=fixture(t,[task('a'),task('b',['a'])]);finish(c,'a');removeEvidence();
  assert.throws(()=>claim(c,'claim-b'),/missing or corrupted evidence/);
  assert.equal(c.snapshot().tasks[1].attempts,0);
});
test('lost transitive prerequisite evidence blocks dependent submission',t=>{
  const {c,removeEvidence}=fixture(t,[task('a'),task('b',['a']),task('c',['b'])]);finish(c,'a');finish(c,'b');const a=claim(c,'claim-c');removeEvidence();
  assert.throws(()=>submit(c,a,'submit-c'),/missing or corrupted evidence/);
  assert.equal(c.snapshot().tasks[2].status,'running');
});
test('successful submission and review replays do not mask missing evidence',t=>{
  const {c,removeEvidence}=fixture(t);const a=claim(c);submit(c,a);review(c,'a');removeEvidence();
  assert.throws(()=>submit(c,a),/missing or corrupted evidence/);
  assert.throws(()=>review(c,'a'),/missing or corrupted evidence/);
});
test('heartbeat replay returns current lease, rejects expired confirmation',t=>{
  const {c,setNow}=fixture(t);const a=claim(c);const event={type:'heartbeat',id:a.id,token:a.lease.token};
  setNow(20);assert.equal(c.apply('worker-1','h1',event).result.lease.expires,120);
  setNow(40);assert.equal(c.apply('worker-1','h2',event).result.lease.expires,140);
  assert.equal(c.apply('worker-1','h1',event).result.lease.expires,140);
  setNow(140);assert.throws(()=>c.apply('worker-1','h1',event),/stale/);
});
test('claim replay fails when an upstream artifact disappears',t=>{
  const {c,removeEvidence}=fixture(t,[task('a'),task('b',['a'])]);finish(c,'a');claim(c,'claim-b');removeEvidence();
  assert.throws(()=>claim(c,'claim-b'),/missing or corrupted evidence/);
});
