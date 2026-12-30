import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lawPoints, lawPoint, lawLocation } from './law-points.mjs';
import { projectReport } from './report-fields.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
test('each public summary, limit and archive paragraph has its own permanent report and return link', () => {
  const acts = JSON.parse(read('app/tools/profession-acts.js').match(/const data=(\[.*\]);/)[1]);
  const topics = [...read('pages/source/study/profession-law.html').matchAll(/data-reference="(law-reference-\d+)"/g)];
  const known = new Set(lawPoints());
  const seen = new Set();
  const report = {category:'content', page:'profession-law.html'};
  function check(reference, part) {
    const question = lawPoint(reference,part);
    assert.ok(known.has(question) && !seen.has(question));
    seen.add(question);
    const point = lawLocation(question);
    assert.equal(point.reference,reference);
    assert.equal(point.part,part);
    const data = {...report,question};
    const issue = projectReport(data,known);
    assert.ok(issue.body.includes(point.href));
    assert.ok(issue.body.includes('Σημείο μαθήματος'));
    assert.equal(projectReport({...data,page:'protocols.html'},known),null);
    assert.equal(projectReport({...data,text:'private'},known),null);
    assert.equal(projectReport({...data,category:'generated'},known),null);
  }
  for(const entry of acts) {
    check('act-reference-'+entry.id,'summary');
    check('act-reference-'+entry.id,'limits');
  }
  for(const [,ref] of topics) check(ref,'topic');
  assert.equal(acts.length,27);
  assert.equal(topics.length,12);
  assert.deepEqual(seen,known);
  for(const question of ['L-law-28-s','L-law-13-t','L-law-1-s?search=value','L-t-chest',['L-law-1-l']]) {
    assert.equal(lawLocation(question),undefined);
    assert.equal(projectReport({...report,question},known),null);
  }
});
