import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {examPoints, examLocation} from './reason-points.mjs';
import {fixedLocation} from './fixed-points.mjs';
import {projectReport} from './report-fields.mjs';
import {isExercisePoint} from './lab-points.mjs';

const read = name => JSON.parse(readFileSync(new URL('../../content/saek/'+name+'.json',import.meta.url),'utf8'));
const bank = read('exam-bank').items;
const options = read('exam-mcq');
const reviews = read('review-questions');

test('exam report identifiers match only published explanations and solutions in canonical order',()=>{
  const keys = new Set(examPoints());
  const seen = new Set();
  for (const q of bank) {
    const reasons = reviews[q.id].reasons;
    assert.deepEqual(Object.keys(reasons),[q.answer,...options[q.id]]);
    assert.equal(new Set(Object.values(reasons)).size,4);
    assert.ok(Object.values(reasons).every(text=>typeof text==='string' && text.trim()));
    for (const part of ['a',1,2,3,4]) {
      const id = q.id.replace('saek-','L-sx-')+'-'+part;
      const point = examLocation(id);
      assert.deepEqual(fixedLocation(id),point);
      assert.equal(point.href,q.href.replace('#lesson-','?review=exam-'+part+'#lesson-'));
      assert.equal(point.slot,part==='a'?'answer':'exam-'+part);
      assert.ok(!seen.has(id) && isExercisePoint(id,point.page));
      seen.add(id);
      const data = {category:'content',page:point.page,question:id};
      const issue = projectReport(data,keys);
      assert.ok(issue.body.includes(point.href));
      assert.ok(!issue.body.includes(q.answer));
      for (const extra of [{page:'saek-exams.html'},{lesson:point.lesson},{paragraph:101},{selected:1},{grade:1},{text:'sample'}]) {
        assert.equal(projectReport({...data,...extra},keys),null);
      }
    }
  }
  assert.equal(seen.size,1235);
  assert.deepEqual(seen,keys);
  for (const id of ['L-sx-01-15-1','L-sx-10-07-a','L-sx-10-7-0','L-sx-10-7-5','L-sx-00-1-2','L-sx-01-1-A',null,42]) {
    assert.equal(examLocation(id),undefined);
  }
});
