import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { globalPoints, globalPassagePoints, isGlobalPassage } from './global-points.mjs';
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

test('each public lesson point identifies a single passage, with or without sections', () => {
  const bank = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
  const actual = new Set();
  const known = new Set([...globalPassagePoints(), ...globalPoints()]);
  const single = value => value ? [value] : [];
  for (const lesson of bank.levels.flatMap(level => level.lessons)) {
    const {protocol, osce} = lesson;
    const groups = {
      U:single(lesson.subtitle), T:lesson.theory, B:single(protocol.summary),
      P:protocol.steps, M:protocol.pharmacology, R:protocol.redFlags,
      E:single(lesson.eoppep), K:lesson.skills, O:single(osce.station),
      S:single(osce.scenario), C:osce.critical
    };
    for (const [group, items] of Object.entries(groups)) {
      for (const [index, item] of items.entries()) {
        const question = `G-${lesson.id}-${group}${index + 1}`;
        assert.ok(item && question.length <= 18 && isGlobalPassage(question), question);
        assert.ok(!actual.has(question));
        actual.add(question);
        const data = { question, page:'global-standard.html', category:'content' };
        const report = projectReport(data, known);
        assert.ok(report?.body.includes('**Σημείο μαθήματος:** `' + question + '`'), question);
        assert.equal(projectReport(data, new Set()), null);
        assert.equal(projectReport({...data, page:'theory.html'}, known), null);
        for (const field of ['note', 'answer', 'grade', 'text']) {
          assert.equal(projectReport({...data, [field]:'synthetic'}, known), null);
        }
      }
      const invalid = `G-${lesson.id}-${group}${items.length + 1}`;
      assert.equal(projectReport({question:invalid, page:'global-standard.html', category:'content'}, new Set([invalid])), null);
    }
  }
  assert.deepEqual(actual, new Set(globalPassagePoints()));
  assert.equal(known.size, actual.size + globalPoints().length);
});
