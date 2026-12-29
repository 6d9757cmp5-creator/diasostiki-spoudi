import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {explanationFor,explanationLocation,explanationPoints} from './explanation-points.mjs';
import {isExercisePoint} from './lab-points.mjs';
import {fixedLocation} from './fixed-points.mjs';
import {projectReport} from './report-fields.mjs';
import {exerciseLink} from '../../app/study/supplementary-notes.mjs';

const data = JSON.parse(readFileSync(new URL('../../content/saek/supplementary-exercises.json',import.meta.url)));
test('every supplementary explanation has its own public point, independent of the selected option',()=>{
  const keys = new Set(explanationPoints());
  assert.equal(keys.size,121);
  assert.equal(keys.size,data.length);
  for (const {id,explanation,evidence} of data) {
    assert.ok(evidence.length && evidence.every(ref=>ref.location.trim() && ref.url.startsWith('https://')),id);
    const point = explanationFor(id);
    assert.ok(explanation.trim() && keys.has(point.id));
    assert.equal(explanationLocation(point.id),point);
    assert.equal(fixedLocation(point.id),point);
    assert.ok(isExercisePoint(point.id,point.page));
    assert.equal(point.href,exerciseLink(id,2)+'#'+point.id);
    const report = {category:'content',page:point.page,question:point.id};
    assert.ok(projectReport(report,keys)?.body.includes(point.href));
    for (const extra of [{page:'index.html'},{page:'mentor-ecg.html'},{selected:1},{answer:0},{text:'sample'}]) {
      assert.equal(projectReport({...report,...extra},keys),null);
    }
    assert.equal(projectReport(report,new Set()),null);
  }
  for (const invalid of ['L-x-p007','L-x-p009','L-x-k000','L-x-s078','L-x-g11','L-x-r00',null,1]) {
    assert.equal(explanationLocation(invalid),undefined);
  }
});
