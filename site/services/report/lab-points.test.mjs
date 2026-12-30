import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUESTIONS } from '../../tools/vital-signs/core.mjs';
import { TOPICS } from '../../tools/handover-lab/core.mjs';
import { ITEMS } from '../../tools/ecg-lab/core/ecg-practice.mjs';
import { labPoints, casePoint, casePoints } from './lab-points.mjs';
import { skillLocation, skillPoint, skillPoints } from './skill-points.mjs';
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

test('case reports identify public reading points without the path or outcome', () => {
  const item = JSON.parse(read('../content/cases/cases.json')).cases[0];
  const known = new Set(casePoints());
  const prompts = Object.keys(item.nodes).map(step => casePoint(item.id,step));
  assert.deepEqual(prompts,['L-park-01','L-park-02','L-park-03','L-park-04','L-park-05','L-park-06']);
  const explanations = Object.values(item.nodes).flatMap(node => node.choices)
    .filter(option => option.feedback || option.why).map(option => option.explanationId);
  const review = item.debrief.map((_,i) => 'L-park-'+String(i+8).padStart(2,'0'));
  const published = [...prompts,'L-park-07',...review,...explanations];
  assert.equal(published.length,25);
  for (const entry of JSON.parse(read('../content/cases/cases.json')).cases.slice(1)) {
    for (const [step,node] of Object.entries(entry.nodes)) {
      published.push(casePoint(entry.id,step),...node.choices.map(c=>c.explanationId));
    }
  }
  assert.equal(known.size,2149);
  assert.equal(published.length,known.size);
  assert.deepEqual(new Set(published),known);
  assert.equal(casePoint('other',item.start), undefined);
  assert.equal(casePoint(item.id,'safe'), undefined);
  for (const question of known) {
    const data = { page:'cases.html', category:'answer', question };
    assert.ok(projectReport(data,known)?.body.includes(question));
    assert.equal(projectReport({...data,page:'practice.html'},known), null);
    assert.equal(projectReport({...data,path:[1]},known), null);
    assert.equal(projectReport({...data,outcome:'safe'},known), null);
    assert.ok(projectReport(data,known).body.includes('cases.html#'+question));
    for (const extra of [{lesson:1},{paragraph:3},{week:'2026-W28'},{choice:2},{note:'private'}]) {
      assert.equal(projectReport({...data,...extra},known), null);
    }
  }
});

test('each skills prompt and subquestion returns to the original topic without an answer or position', () => {
  const known = new Set(skillPoints());
  const seen = new Set();
  for (const name of ['airway','auscultation','equipment']) {
    const page = 'mentor-' + name + '.html';
    const { topics } = JSON.parse(read('skills-lab/labs/' + name + '.json'));
    for (const topic of topics) for (const exercise of topic.exercises) {
      const {id,steps,items,fields,answers} = exercise;
      const keys = steps ? steps.map(step=>step.id) : (items || fields || Object.keys(answers)).map((_,i)=>i+1);
      if (topic.exercises[0] === exercise) keys.push('goal');
      if (exercise.why) keys.push('why0');
      for (const n of Object.keys(exercise.notes || {})) keys.push('why' + n);
      items?.forEach((item,i)=>{ if (item.why) keys.push('why' + (i+1)); });
      assert.equal(skillPoint(id).id,'L-' + id);
      for (const key of [null,...keys.reverse()]) {
        const point = skillPoint(id,key);
        assert.equal(skillLocation(point.id),point);
        assert.equal(point.href,page + '?topic=' + topic.id + '#' + point.id);
        assert.equal(point.exercise,id);
        assert.equal(point.key,key);
        assert.ok(!seen.has(point.id) && point.id.length <= 18);
        seen.add(point.id);
        const data = {page,category:'answer',question:point.id};
        assert.ok(projectReport(data,known)?.body.includes(point.href));
        assert.equal(projectReport({...data,page:'mentor-vitals.html'},known),null);
        assert.equal(projectReport({...data,answer:'private'},known),null);
        assert.equal(projectReport(data,new Set()),null);
      }
      for (const bad of [0,-1,keys.length+1,1.5,'why99','1',{},[1]]) assert.equal(skillPoint(id,bad),undefined);
    }
  }
  assert.equal(known.size,420);
  assert.deepEqual(seen,known);
  assert.equal(skillPoint('air-path','trachea').id,'L-sk-2-7');
  assert.equal(skillPoint('anatomy-label',1).id,'L-sk-1-1');
  for (const id of ['L-sk-2-8','L-sk-2-01','L-sk-0-1','L-sk-40-1','L-sk-2-1?x']) assert.equal(skillLocation(id),undefined);
});

test('saved case notes reopen only registered decisions and explanations, including legacy park notes', async () => {
  const { caseNoteLocation } = await import('./case-points.mjs');
  for (const id of casePoints()) {
    const title = 'Περιστατικά · ' + id + ' · Άσκηση';
    assert.equal(caseNoteLocation(title)?.href, 'cases.html#' + id);
  }
  for (const title of [null, '', 'Περιστατικά · L-in-01-13 · Άσκηση', 'Περιστατικά · L-ep-32-01 · Άσκηση', 'Περιστατικά · L-ds-18-01 · Άσκηση', 'Περιστατικά · L-sm-61-01 · Άσκηση', 'Περιστατικά · L-in-38-01 · Άσκηση', 'Περιστατικά · L-lv-06-25 · Άσκηση', 'Περιστατικά · L-lv-00-01 · Άσκηση', 'Περιστατικά · L-cs-01-00 · Άσκηση', 'Περιστατικά · L-cs-21-02 · Άσκηση',
    'Περιστατικά · L-park-26 · Άσκηση', 'Άλλο · L-cs-10-02 · Άσκηση', 'Περιστατικά · L-cs-10-02?x · Άσκηση']) {
    assert.equal(caseNoteLocation(title), undefined);
  }
});
