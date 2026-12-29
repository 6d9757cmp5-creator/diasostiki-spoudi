import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reasonPoints,reasonLocation} from './reason-points.mjs';
import {isExercisePoint} from './lab-points.mjs';
import {projectReport} from './report-fields.mjs';

test('SAEK explanation links and accepted reports match the published chapters exactly',()=>{
  const keys = new Set(reasonPoints());
  const seen = new Set();
  for (let n=1;n<=20;n++) {
    const course = String(n).padStart(2,'0');
    const page = 'saek-course-' + course + '.html';
    const html = readFileSync(new URL('../../pages/source/saek/'+page,import.meta.url),'utf8');
    for (const section of html.split(/<details[^>]+id="lesson-/).slice(1)) {
      const lesson = Number(section.split('"')[0]);
      const checks = section.split(/<details[^>]+class="ls-check"/).slice(1);
      assert.equal(checks.length,6);
      for (const [q,check] of checks.entries()) {
        const reasons = check.split('</details>')[0].match(/<p class="ls-reason"/g);
        for (const index of reasons.keys()) {
          const id = 'L-why-' + [course,lesson,q+1,index+1].join('-');
          const loc = reasonLocation(id);
          assert.equal(loc.href,page+'?review=reason-'+(q+1)+'-'+(index+1)+'#lesson-'+lesson);
          assert.ok(!seen.has(id) && isExercisePoint(id,page));
          seen.add(id);
          const data = {category:'content',page,question:id};
          assert.ok(projectReport(data,keys)?.body.includes(loc.href));
          for (const extra of [{page:n===1?'saek-course-10.html':'saek-course-01.html'},{lesson},{paragraph:101},{answer:0},{selected:1},{text:'sample'}]) {
            assert.equal(projectReport({...data,...extra},keys),null);
          }
        }
      }
    }
  }
  assert.equal(seen.size,2970);
  assert.deepEqual(seen,keys);
});
test('unpublished explanations are never valid report locations',()=>{
  for (const id of ['L-why-10-6-1-3','L-why-10-7-7-1','L-why-01-15-1-1','L-why-10-07-1-1','L-why-20-1-1-0','L-why-21-1-1-1',null,42]) {
    assert.equal(reasonLocation(id),undefined);
  }
});
