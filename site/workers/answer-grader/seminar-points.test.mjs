import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {seminarPoints} from './src/seminar-points.mjs';
import {projectReport} from '../../services/report/report-fields.mjs';

const known=new Set(seminarPoints());
const report=(question,page='seminar-prep.html')=>projectReport({category:'answer',page,question},known);
test('S1 identities stay tied to the same bank order across shuffles',async()=>{
 const expected={bls:'93765ddf27e5a9c8b429',pbls:'5f1219363d6b90a5fc26',ils:'28bd6fda78e9af15222c',phtls:'aee892eaaf4b811f71a5',als:'8dee2875e6bcee1b2409'};
 globalThis.window={};
 try{
  await import('../../tools/seminars/seminar-tracks.js');
  await import('../../tools/seminars/seminar-exam-data.js');
  const actual=new Set();
  for(const {id,units} of window.EkabSeminarTracks){
   const {written,scenario}=window.EkabSeminarExam[id];
   const prompts=[...window.EkabSeminarMCQ[id],...written].map(q=>q[0]);
   const order=[units.map(u=>u[0]),prompts,scenario.steps.map(s=>s.situation)];
   assert.equal(createHash('sha256').update(JSON.stringify(order)).digest('hex').slice(0,20),expected[id]);
   const counts={M:prompts.length,W:units.length*4,C:units.length,P:scenario.steps.length};
   for(const [kind,count] of Object.entries(counts)){
    for(let i=1;i<=count;i++)actual.add('S1-'+id+'-'+kind+String(i).padStart(2,'0'));
   }
  }
  assert.deepEqual(actual,known);
  for(const key of known)assert.ok(report(key).body.includes(key));
 }finally{delete globalThis.window}
});
test('Unknown or misplaced S1 reports cannot silently lose the reference',()=>{
 for(const id of ['S1-bls-M22','S1-ils-P08','S1-pbls-W49','S1-als-C00','S1-anything'])assert.equal(report(id),null);
 assert.equal(report('S1-bls-M01','index.html'),null);
});
