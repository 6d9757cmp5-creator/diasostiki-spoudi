import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alternateWording, wordingLocation, wordingPoints} from './reason-points.mjs';
import {fixedLocation} from './fixed-points.mjs';
import {projectReport} from './report-fields.mjs';
import {rememberPoint, nextCorrection, dismissCorrection} from './corrections.mjs';
import {retryPrompt, reviewQuestion} from '../study-plan/pentalepto.mjs';

const read = path => readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const bank = JSON.parse(read('content/saek/exam-bank.json')).items;
const reviews = JSON.parse(read('content/saek/review-questions.json'));

test('each public variant opens the corresponding wording without an attempt',()=>{
  const keys = new Set(wordingPoints());
  const seen = new Set();
  function verify(id, href, part) {
    const point = alternateWording(id);
    assert.deepEqual(fixedLocation(point.id),point);
    assert.ok(point.id.length<=18 && !seen.has(point.id));
    seen.add(point.id);
    assert.equal(point.href,href.replace('#','?review=word-'+part+'#'));
    const data = {category:'answer',page:point.page,question:point.id};
    assert.ok(projectReport(data,keys).body.includes(point.href));
    assert.equal(projectReport(data,new Set()),null);
    for(const extra of [{page:'pentalepto.html'},{lesson:7},{paragraph:101},{choice:2},{rating:4},{grade:1},{text:'note'}]) {
      assert.equal(projectReport({...data,...extra},keys),null);
    }
  }
  for(const q of bank) {
    assert.notEqual(reviewQuestion(q,reviews,{},true).question,q.question);
    verify(q.id,q.href,'b');
    const data = {category:'answer',page:'pentalepto.html',question:q.id};
    assert.ok(projectReport(data,new Set([q.id])).body.includes(q.href.replace('#','?review=word-a#')));
  }
  const course = read('pages/source/saek/saek-course-10.html');
  const lesson = course.split('id="lesson-7"')[1].split('id="lesson-8"')[0];
  const prompts = [...lesson.matchAll(/class="ls-check"><summary[^>]*>([^<]+)<\/summary>/g)];
  assert.equal(prompts.length,6);
  for(let n=1;n<=6;n++) {
    const id = 'saek-10-7-check-'+n;
    const original = prompts[n-1][1].replace(/^\d+\.\s*/,'');
    assert.notEqual(retryPrompt(id,original),original);
    verify(id,'saek-course-10.html#lesson-7','c'+n);
  }
  assert.equal(seen.size,253);
  assert.deepEqual(seen,keys);
  for(const id of ['L-word-10-7-a','L-word-10-07-b','L-word-01-15-b','L-word-10-6-c1','L-word-01-7-c1','L-word-10-7-c7',null,42]) {
    assert.equal(wordingLocation(id),undefined);
  }
});

test('a correction for one wording does not acknowledge the other',t=>{
  const rows = new Map();
  const old = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem:(k,v)=>rows.set(k,v),getItem:k=>rows.get(k),removeItem:k=>rows.delete(k)
  }});
  t.after(()=>{if(old) Object.defineProperty(globalThis,'localStorage',old); else delete globalThis.localStorage;});
  const fixes = new Map();
  const page = 'saek-course-10.html';
  const original = 'saek-10-7';
  const variant = alternateWording(original).id;
  for(const question of [original,variant]) rememberPoint({category:'answer',page,question},fixes);
  assert.equal(nextCorrection(fixes),undefined);
  fixes.set(variant,{revision:1,text:'Δεύτερη διατύπωση'});
  const notice = nextCorrection(fixes);
  assert.equal(notice.point,variant);
  dismissCorrection(notice,fixes);
  assert.equal(nextCorrection(fixes),undefined);
  fixes.set(original,{revision:1,text:'Αρχική εκφώνηση'});
  assert.equal(nextCorrection(fixes).point,original);
});
