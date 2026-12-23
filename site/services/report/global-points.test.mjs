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
    if (q.type === 'calc') {
      assert.ok(Number.isFinite(q.answer) && !q.options, q.id);
    } else if (q.type !== 'open') {
      const keys = q.type === 'multi' ? q.correct : [q.correct];
      assert.ok(Array.isArray(keys) && keys.length && Array.isArray(q.options), q.id);
      for (const index of keys) assert.ok(Number.isInteger(index) && index >= 0 && index < q.options.length, q.id);
    }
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
