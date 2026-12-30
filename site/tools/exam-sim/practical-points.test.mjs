import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {practicalPoints, practicalPoint, practicalNote} from './practical-points.mjs';
import {allExerciseLinks} from '../../app/study/supplementary-notes.mjs';
import {noteId} from '../../app/study/lesson-notes.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const bank = JSON.parse(read('./practical.json'));
const reader = read('../../pages/source/practice/practical-exam.html');

test('each simulation step and prompt returns to the matching written scenario', async () => {
  const links = await allExerciseLinks();
  const used = new Set();
  assert.deepEqual(practicalPoints().map(p => p.id), bank.map(s => s.id));
  for (const scenario of bank) {
    const point = practicalPoint(scenario.id);
    assert.equal(point.video, scenario.href);
    const section = reader.split('id="' + point.anchor + '"')[1].split('</details>')[0];
    const steps = [...section.matchAll(/<li>(.*?)<\/li>/gs)].map(m => m[1].replaceAll('&amp;', '&'));
    assert.equal(steps.length, point.steps);
    assert.deepEqual(steps, scenario.steps);
    for (let i = 0; i <= steps.length; i++) {
      const note = practicalNote(point, i);
      const key = await noteId('eoppep', scenario.id, note.para);
      assert.equal(links.get(key), 'practical_exam.html#' + point.anchor);
      used.add(key);
    }
  }
  assert.equal(used.size, 43);
});

test('unknown scenarios and non-existent steps do not receive note slots', () => {
  for (const id of ['eoppep-practical-7','eoppep-practical-1#extra','eoppep-practical-01','']) {
    assert.equal(practicalPoint(id), null);
  }
  for (const index of [-1, 0.5, '1', 7, NaN]) {
    assert.equal(practicalNote(practicalPoint('eoppep-practical-1'), index), null);
  }
});
