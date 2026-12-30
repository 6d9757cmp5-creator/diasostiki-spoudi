import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalogPoint,catalogPoints,catalogLocation} from './catalog-points.mjs';
import {fixedLocation} from './fixed-points.mjs';
import {isExercisePoint} from './lab-points.mjs';
import {projectReport} from './report-fields.mjs';

const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8').replace(/^\uFEFF/,''));
const questions = read('../../official_questions.json');
const reminders = new Map(read('../../content/eoppep/priority-questions.json').items.map(row=>[row.id,row.points]));

test('each reader answer and each current reminder links to its own question',()=>{
  const keys = new Set();
  for (const {id,answer} of questions) {
    const source = answer.replace(/\s+/g,' ').trim();
    const listed = reminders.get(id);
    const exact = listed.length && listed.every(text=>source.includes(text));
    const sentences = source.split(/(?<=[.!?;])\s+(?=[Α-ΩΆΈΉΊΌΎΏA-Zα-ωάέήίόύώ0-9(«])/u);
    const count = exact ? listed.length : Math.max(1,Math.min(4,sentences.filter(t=>t.trim().length>=16).length));
    for (let i=0;i<=count;i++) {
      const key = catalogPoint(id,i);
      assert.ok(key && !keys.has(key),id);
      keys.add(key);
      const point = catalogLocation(key);
      assert.equal(point.question,id);
      assert.equal(point.index,i);
      assert.equal(point.href,'theory.html?question='+id+'#'+key);
      assert.deepEqual(fixedLocation(key),point);
    }
    assert.equal(catalogPoint(id,count+1),undefined);
  }
  assert.equal(questions.length,314);
  assert.equal(keys.size,998);
  assert.deepEqual(keys,new Set(catalogPoints()));
});

test('only allow the public point and its original page, without personal fields',()=>{
  const known = new Set(catalogPoints());
  for (const question of known) {
    const point = catalogLocation(question);
    const data = {question,page:point.page,category:point.index ? 'content' : 'answer'};
    assert.ok(isExercisePoint(question,point.page),question);
    assert.ok(projectReport(data,known)?.body.includes(point.href),question);
    assert.equal(projectReport(data,new Set()),null);
    for (const extra of [{page:'mentor-ecg.html'},{answer:'example'},{note:'example'},{text:'example'}]) {
      assert.equal(projectReport({...data,...extra},known),null);
    }
  }
  for (const key of [null,1,'L-e-A000-a','L-e-B210-s1','L-e-A106-a','L-e-B001-s0','L-e-B001-s01','L-e-B001-a?foo','L-e-B128-s5']) {
    assert.equal(catalogLocation(key),undefined);
  }
  for (const index of [-1,0.5,'1',NaN]) assert.equal(catalogPoint('EOP-A-001',index),undefined);
});
