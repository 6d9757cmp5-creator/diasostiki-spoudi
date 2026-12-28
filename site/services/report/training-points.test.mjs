import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AVPU_EXERCISES,EXAMPLES,QUESTIONS,STRIPS,TOPICS as VITALS} from '../../tools/vital-signs/core.mjs';
import {CLOSED_LOOP,RECORD_FIELDS,TOPICS,TRANSFER_FLAW,TRANSFER_STEPS} from '../../tools/handover-lab/core.mjs';
import {trainingPoints,trainingLocation,vitalPoint,handoverPoint} from './training-points.mjs';
import {projectReport} from './report-fields.mjs';
import {skillPoints} from './skill-points.mjs';
import {fixedLocation} from './fixed-points.mjs';

const cases=JSON.parse(readFileSync(new URL('../../tools/handover-lab/cases.json',import.meta.url)));
test('every synthetic case, timed event, order step and field maps to its own prompt',()=>{
 const found=new Set();
 function check(p){
  assert.ok(p&&!found.has(p.id));
  assert.equal(trainingLocation(p.id),p);
  found.add(p.id);
 }
 for(const c of cases)for(const {id:t} of TOPICS){
  const read=k=>check(handoverPoint(c.id,t,k));
  read('title');
  read('prompt');
  assert.equal(handoverPoint(c.id,t,'title').id,'L-'+c.id+'-'+t);
  if(['capture','prealert','structure','record'].includes(t)){
   for(const event of c.narrative)read('n'+event.t.replace(':',''));
  }
  if(t==='capture'){for(const field of c.capture)read(field.id);read('why');}
  if(t==='record'){
   c.vitals.forEach((v,i)=>{for(const field of RECORD_FIELDS)read((i+1)+field.id);});
   read('trend');read('why');
  }
  if(t==='dispatch'){
   read('message');read('hint');
   for(const step of CLOSED_LOOP)read(step.id);
  }
  if(['prealert','structure'].includes(t)){
   for(const s of c.statements){read(s.id);if(s.why)read('why-'+s.id);}
   if(t==='structure')read('model');
  }
  if(t==='transfer'){
   read('question');read('why');
   TRANSFER_FLAW.transcript.forEach((line,i)=>read('line'+(i+1)));
   for(const step of TRANSFER_STEPS)read(step.id);
  }
 }
 for(const {id} of VITALS)check(vitalPoint(id,'goal'));
 for(const q of QUESTIONS){
  check(vitalPoint(q.topic,q.id));
  check(vitalPoint(q.topic,'why-'+q.id));
  assert.equal(vitalPoint(q.topic,q.id).id,'L-'+q.id);
 }
 for(const [t,strips] of Object.entries(STRIPS))for(const strip of strips)check(vitalPoint(t,strip.id));
 AVPU_EXERCISES.forEach((item,i)=>{
  for(const key of ['a','w']){
   const p=vitalPoint('conscious',key+i);
   assert.equal(p.observation,item.id);check(p);
  }
 });
 EXAMPLES.forEach((example,i)=>{
  const readings=example.records.map((r,j)=>vitalPoint('spo2','o'+i+j));
  for(const p of [...readings,vitalPoint('temp','t'+i),vitalPoint('trend','d'+i)]){
   assert.equal(p.example,example.id);
   check(p);
  }
 });
 check(vitalPoint('bp','cuff'));
 for(let i=1;i<=6;i++)check(vitalPoint('bp','cuff'+i));
 assert.deepEqual(found,new Set(trainingPoints()));
});

test('training receipts contain a canonical link and reject private input or unrelated pages',()=>{
 const known=new Set(trainingPoints()),other=new Set(skillPoints());
 for(const id of known){
  const p=trainingLocation(id);
  assert.equal(fixedLocation(id),p);
  assert.ok(id.length<=18&&!other.has(id));
  const data={question:id,page:p.page,category:'answer'};
  const expected=p.page+'?topic='+p.topic+(p.incident?'&case='+p.incident:'')+'#'+id;
  assert.equal(p.href,expected);
  assert.ok(projectReport(data,known)?.body.includes(expected));
  assert.equal(projectReport({...data,page:'mentor-equipment.html'},known),null);
  assert.equal(projectReport({...data,answer:'private'},known),null);
  assert.equal(projectReport(data,new Set()),null);
  assert.equal(trainingLocation(id+'?extra'),undefined);
 }
});
