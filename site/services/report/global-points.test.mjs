import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { globalPoints } from './global-points.mjs';
import { projectReport } from './report-fields.mjs';

test('international reports match each question once and exclude student answers', () => {
  const bank = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
  const lessons = bank.levels.flatMap(level => level.lessons.flatMap(lesson => lesson.quiz));
  const exams = bank.exams.flatMap(exam => exam.questions);
  const known = new Set(globalPoints());
  assert.equal(known.size, lessons.length + exams.length);
  const actual = new Set();
  for (const q of [...lessons, ...exams]) {
    const question = 'G-' + q.id;
    actual.add(question);
    assert.ok(question.length <= 18);
    const data = { question, page:'global-standard.html', category:'answer' };
    assert.ok(projectReport(data, known)?.body.includes('`' + question + '`'), question);
    assert.equal(projectReport({...data, page:'mentor-ecg.html'}, known), null);
    assert.equal(projectReport({...data, question:question + '-other'}, known), null);
    assert.equal(projectReport({...data, answer:'example'}, known), null);
    assert.equal(projectReport(data, new Set()), null);
  }
  assert.deepEqual(actual, known);
});
