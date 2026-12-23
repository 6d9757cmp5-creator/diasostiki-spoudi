import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUESTIONS } from '../../tools/vital-signs/core.mjs';
import { TOPICS } from '../../tools/handover-lab/core.mjs';
import { ITEMS } from '../../tools/ecg-lab/core/ecg-practice.mjs';
import { labPoints, casePoint, casePoints } from './lab-points.mjs';
import { projectReport } from './report-fields.mjs';

const read = path => readFileSync(new URL('../../tools/' + path, import.meta.url), 'utf8');
test('the public lab registry exactly covers the exercise banks and binds each code to its page', () => {
  const known = new Set(labPoints());
  const cases = JSON.parse(read('handover-lab/cases.json'));
  const exercises = new Map([
    ['mentor-vitals', QUESTIONS.map(q => q.id)],
    ['mentor-ecg', ITEMS.map(q => q.id)],
    ['mentor-handover', cases.flatMap(c => TOPICS.map(t => c.id + '-' + t.id))],
    ['farmaka', Array.from(read('pharmacology/farmaka-ui.js').matchAll(/{id:'(ph-\d+)',q:/g), m => m[1])]
  ]);
  for (const lab of ['airway','auscultation','equipment']) {
    const { topics } = JSON.parse(read('skills-lab/labs/' + lab + '.json'));
    exercises.set('mentor-' + lab, topics.flatMap(t => t.exercises.map(e => e.id)));
  }
  const seen = new Set();
  for (const [page, codes] of exercises) {
    for (const code of codes) {
      const question = 'L-' + code;
      assert.ok(question.length <= 18 && !seen.has(question), question);
      seen.add(question);
      const data = { page: page + '.html', question, category: 'answer' };
      assert.ok(projectReport(data, known)?.body.includes('`' + question + '`'), question);
      assert.equal(projectReport({...data, page:'index.html'}, known), null);
      assert.equal(projectReport({...data, question:question + '-extra'}, known), null);
      assert.equal(projectReport({...data, answer:'1234'}, known), null);
      assert.equal(projectReport(data, new Set()), null);
    }
  }
  assert.equal(known.size, 80);
  assert.deepEqual(seen, known);
});

test('the public case reports the decision point without the path or outcome', () => {
  const item = JSON.parse(read('../content/cases/cases.json')).cases[0];
  const known = new Set(casePoints());
  assert.equal(known.size, 6);
  assert.deepEqual(new Set(Object.keys(item.nodes).map(step => casePoint(item.id,step))), known);
  assert.equal(casePoint('other',item.start), undefined);
  assert.equal(casePoint(item.id,'safe'), undefined);
  for (const question of known) {
    const data = { page:'cases.html', category:'answer', question };
    assert.ok(projectReport(data,known)?.body.includes(question));
    assert.equal(projectReport({...data,page:'practice.html'},known), null);
    assert.equal(projectReport({...data,path:[1]},known), null);
    assert.equal(projectReport({...data,outcome:'safe'},known), null);
  }
});
