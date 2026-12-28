import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {roundPoint} from './round-notes.mjs';

test('daily and placement use distinct, stable note slots for each public variant', () => {
  const bank = JSON.parse(readFileSync(new URL('../../content/saek/exam-bank.json', import.meta.url), 'utf8'));
  const keys = new Set();
  for (const {id, href} of bank.items) {
    const points = [roundPoint(id), roundPoint(id, true), roundPoint(id, false, true)];
    for (let i = 1; i <= 6; i++) {
      const exercise = id + '-check-' + i;
      points.push(roundPoint(exercise), roundPoint(exercise, true));
      assert.equal(roundPoint(exercise, false, true), null);
    }
    for (const point of points) {
      const {course, lesson, para} = point;
      assert.equal('saek-course-' + course + '.html#lesson-' + lesson, href);
      assert.match(para, /^round-/);
      keys.add([course, lesson, para].join('/'));
    }
    assert.deepEqual(roundPoint(id, true, true), roundPoint(id, false, true));
  }
  assert.equal(keys.size, bank.items.length * 15);
});

test('official prompts and revealed answers retain the same keys as the reader', () => {
  for (const id of ['EOP-A-001', 'EOP-B-123']) {
    for (const answer of [true, false]) {
      const point = roundPoint(id, false, answer);
      assert.deepEqual([point.course, point.lesson, point.para], ['eoppep', id, answer ? 2 : 1]);
    }
  }
  for (const id of ['saek-00-1','saek-21-1','saek-10-7-check-0','saek-10-7-check-7','saek-10-7#','EOP-A-1','']) {
    assert.equal(roundPoint(id), null);
  }
});
