import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STUDY_TECHNIQUES} from '../study-plan/plan.mjs';
import {ITEMS} from '../../tools/ecg-lab/core/ecg-practice.mjs';
import {methodPoints,methodLocation,stripPoint,planPoint} from './method-points.mjs';
import {projectReport} from './report-fields.mjs';
import {fixedLocation} from './fixed-points.mjs';
import {isExercisePoint} from './lab-points.mjs';

test('each method, technique, strip and calculation owns one permanent link',()=>{
 const html=readFileSync(new URL('../../pages/source/tools/study-plan.html',import.meta.url),'utf8');
 const keys=Array.from(html.matchAll(/data-method="([^"]+)"/g),m=>m[1]);
 assert.deepEqual(keys,['scope','recall','spacing','review']);
 const seen=new Set();
 function check(point){
  assert.ok(point&&!seen.has(point.id));
  assert.equal(methodLocation(point.id),point);
  assert.equal(fixedLocation(point.id),point);
  assert.equal(point.href,point.page+'#'+point.id);
  seen.add(point.id);
 }
 for(const key of [...keys,...STUDY_TECHNIQUES.map(item=>item.id)]){
  assert.equal(planPoint(key).key,key);
  check(planPoint(key));
 }
 const ecg=readFileSync(new URL('../../pages/source/mentor/mentor-ecg.html',import.meta.url),'utf8');
 const slider=ecg.match(/id="ecg-rate" type="range" min="(\d+)" max="(\d+)" step="(\d+)"/);
 const [,min,max,step]=slider.map(Number);
 check(methodLocation('L-ecg-count'));
 check(methodLocation('L-ecg-hint'));
 for(let rate=min;rate<=max;rate+=step){
  const point=methodLocation('L-rate-'+rate);
  assert.equal(point.rate,rate);
  check(point);
 }
 for(const {id} of ITEMS){
  assert.equal(stripPoint(id).id,'L-'+id);
  assert.equal(stripPoint(id,true).exercise,id);
  assert.ok(stripPoint(id,true).explanation);
  check(stripPoint(id));
  check(stripPoint(id,true));
 }
 assert.deepEqual(seen,new Set(methodPoints()));
 assert.equal(seen.size,46);
 const sources=ecg.split('<details class="compact-sources">')[1];
 const linked=new Set(Array.from(sources.matchAll(/data-points="([^"]+)"/g),m=>m[1]).join(' ').split(' '));
 for(const id of seen)if(methodLocation(id).page==='mentor-ecg.html')assert.ok(linked.has(id),id);
 assert.equal(methodLocation('L-rate-48'),undefined);
 assert.equal(stripPoint('strip-02'),undefined);
 assert.equal(planPoint('exam-name'),undefined);
});

test('reports link only to public content and reject answers, dates and wrong routes',()=>{
 const known=new Set(methodPoints());
 for(const question of known){
  const point=methodLocation(question);
  const page=point.page;
  const category=point.exercise&&!point.explanation?'answer':'content';
  const data={question,category,page};
  assert.ok(question.length<=18&&isExercisePoint(question,page));
  assert.ok(projectReport(data,known)?.body.includes(point.href));
  const other=page==='study-plan.html'?'mentor-ecg.html':'study-plan.html';
  for(const extra of [{page:other},{answer:5},{date:'example'},{question:question+'-1'},{text:'note'}]){
   assert.equal(projectReport({...data,...extra},known),null);
  }
  assert.equal(projectReport(data,new Set()),null);
 }
});
