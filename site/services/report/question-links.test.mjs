import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectReport} from './report-fields.mjs';
import {questionHref} from './question-links.mjs';
import {catalogPoint} from './catalog-points.mjs';
import {explanationFor} from './explanation-points.mjs';
import {practicalStep} from './lab-points.mjs';
import {topicHref, topicPoints} from './urgent-points.mjs';
import {exerciseLink} from '../../app/study/supplementary-notes.mjs';
import {lawLocation, lawPoints} from './law-points.mjs';

const read = file => JSON.parse(readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
function verify(page, question, expected) {
  const request = {category:'content',page,question};
  const known = new Set([question]);
  const {body} = projectReport(request,known);
  assert.equal(questionHref(question),expected);
  assert.deepEqual([...body.matchAll(/\*\*Άνοιγμα:\*\* `([^`]+)`/g)].map(m=>m[1]),[expected],question);
  assert.equal(projectReport({...request,answer:'private'},known),null);
}

test('official prompts have distinct positions from answers and SOS in both banks',()=>{
  let total=0;
  for (const [group,count] of [['A',105],['B',209]]) {
    for(let i=1;i<=count;i++) {
      const suffix = group+String(i).padStart(3,'0');
      const id = 'EOP-'+group+'-'+suffix.slice(1);
      const href = 'theory.html?question='+id+'#L-e-'+suffix+'-q';
      assert.ok(catalogPoint(id));
      assert.ok(!href.includes(catalogPoint(id)));
      for(const page of ['exam-sim.html','theory.html']) verify(page,id,href);
      total++;
    }
  }
  assert.equal(total,314);
});

test('a different bank or a legacy mixed report must not add a misleading link',()=>{
  const question='EOP-A-001';
  const known=new Set([question]);
  const data={category:'answer',page:'saek-course-10.html',question};
  const mixed=projectReport({...data,lesson:7,paragraph:105},known);
  assert.ok(mixed.body.includes('saek-course-10.html?review=material-105#lesson-7'));
  assert.ok(!mixed.body.includes('theory.html?question='));
  assert.equal(questionHref(question,'saek-exams.html'),'');
  assert.equal(questionHref('saek-10-7','saek-course-09.html'),'');
  assert.equal(questionHref('saek-10-7','saek-course-10.html'),'saek-course-10.html?review=word-a#lesson-7');
});

test('supplementary prompts return without exposing a solution or choosing an option',()=>{
  const questions = read('content/saek/supplementary-exercises.json');
  for(const {id} of questions) {
    const explanation=explanationFor(id);
    const href=exerciseLink(id,1)+'#'+explanation.id+'-q';
    assert.ok(!href.includes('view='));
    verify('theory.html',id,href);
  }
  assert.equal(questions.length,121);
});

test('practical exam links keep the original position, including the seventh step',()=>{
  let count=0;
  for(const {id,steps} of read('tools/exam-sim/practical.json')) {
    const n=Number(id.slice(-1));
    for(let i=0;i<=steps.length;i++){
      const point=i ? practicalStep(n,i) : id;
      const href='practical_exam.html?review='+(i?'step-'+i:'prompt')+'#practice-P0'+n;
      for(const page of ['practical_exam.html','exam-sim.html']) verify(page,point,href);
      count++;
    }
  }
  assert.equal(count,43);
});

test('original SAEK wording, emergency topics and legal references resolve from public keys only',()=>{
  for(const {id,href} of read('content/saek/exam-bank.json').items)
    verify('saek-exams.html',id,href.replace('#','?review=word-a#'));
  for(const id of topicPoints()) verify('protocols.html',id,topicHref(id)+'#'+id);
  for(const id of lawPoints()) verify('profession-law.html',id,lawLocation(id).href);
  for(const bad of [null,1,['EOP-A-001'],'EOP-A-106','EOP-B-210','EOP-B-000','EOP-A-001#x','study-028',
    'officialpilot-007','saek-07-12','saek-10-7-check-1','eoppep-practical-7','L-practice-1-7','L-practice-02-1',
    'L-practice-6-0','L-t-stroke&x=1','https://invalid.example/']) assert.equal(questionHref(bad),'');
});