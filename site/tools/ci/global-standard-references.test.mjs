import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createReferences, target } from './global-standard-references.mjs';

test('International references match the registries without notes or excerpts', () => {
  const data = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json',import.meta.url)));
  const refs = JSON.parse(readFileSync(target));
  assert.deepEqual(refs,createReferences(),'Run node site/tools/ci/global-standard-references.mjs');
  const lessons = new Map(data.levels.flatMap(level=>level.lessons.map(l=>[l.id,l])));
  const questions = new Set(data.exams.flatMap(ex=>ex.questions.map(q=>q.id)));
  assert.deepEqual(Object.keys(refs.lessons).sort(),[...lessons.keys()].sort());
  assert.equal(new Set(refs.links.map(pair=>JSON.stringify(pair))).size, refs.links.length);
  assert.ok(refs.links.every(pair=>pair.length===2 && pair[0].startsWith('https://') && pair[1].trim()));
  const valid = ids=>ids.length>0 && ids.every(i=>refs.links[i]);
  for (const [id,ids] of Object.entries(refs.questions)) assert.ok(questions.has(id) && valid(ids),id);
  function checkUnit(id,unit) {
    const lesson=lessons.get(id), p=lesson.protocol||{};
    const lists={T:lesson.theory,S:p.steps,P:p.pharmacology,R:p.redFlags,Q:lesson.quiz};
    assert.ok(lists[unit[0]]?.[Number(unit.slice(1))-1],id+' '+unit);
  }
  for (const [id,entries] of Object.entries(refs.lessons)) {
    for (const [unit,ids] of Object.entries(entries)) {
      checkUnit(id,unit);
      assert.ok(valid(ids));
    }
  }
  for(const group of refs.groups){
    assert.ok(valid(group.refs));
    for (const unit of group.units) checkUnit(group.lesson,unit);
  }
});
