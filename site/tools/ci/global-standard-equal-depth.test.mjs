import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
const registry = JSON.parse(readFileSync(new URL('../../docs/global-standard-lessons-source-check.json', import.meta.url), 'utf8'));
const lessons = data.levels.flatMap(level => level.lessons);

function auditWords(lesson) {
  return [
    ...(lesson.theory || []), lesson.subtitle, lesson.eoppep || '',
    ...(lesson.protocol?.steps || []), ...(lesson.protocol?.redFlags || []),
    ...(lesson.quiz || []).flatMap(q => [q.q, q.why, ...(q.options || [])])
  ].join(' ').trim().split(/\s+/).filter(Boolean).length;
}

test('all 37 lessons meet the equal-depth university gate', () => {
  assert.equal(lessons.length, 37);
  assert.deepEqual(data.levels.map(level => level.key), ['1', '2', '3', '4', '5', 'specialist']);
  for (const lesson of lessons) {
    assert.ok(auditWords(lesson) >= 3200, `${lesson.id}: below 3,200 audit words`);
    assert.ok((lesson.quiz || []).length >= 8 && (lesson.quiz || []).length <= 13, `${lesson.id}: formative question gate`);
    assert.ok(lesson.quiz.some(q => q.type === 'case'), `${lesson.id}: case-based question gate`);
    assert.ok(lesson.quiz.some(q => q.type === 'multi' && Array.isArray(q.correct) && q.correct.length >= 2), `${lesson.id}: multiple-response gate`);
    assert.ok(lesson.quiz.some(q => q.type === 'open'), `${lesson.id}: open-answer gate`);
    assert.equal(lesson.skills?.length, 3, `${lesson.id}: practical skills gate`);
    assert.ok(lesson.osce?.station && lesson.osce?.scenario, `${lesson.id}: OSCE gate`);
    assert.ok(Array.isArray(lesson.osce.critical) && lesson.osce.critical.length >= 3, `${lesson.id}: OSCE critical criteria`);
    assert.ok(registry.lessons[lesson.id], `${lesson.id}: missing source registry entry`);
  }
});

test('summative blueprint covers every lesson and every exam set', () => {
  const blueprint = data.guide?.assessmentBlueprint;
  assert.ok(blueprint && Array.isArray(blueprint.assessments), 'missing summative blueprint');
  const lessonIds = new Set(lessons.map(lesson => lesson.id));
  const examKeys = new Set(data.exams.map(exam => String(exam.key)));
  assert.equal(blueprint.assessments.length, 7);
  for (const assessment of blueprint.assessments) {
    assert.ok(examKeys.has(String(assessment.examKey)), `${assessment.examKey}: missing exam set`);
    assert.equal(assessment.lessonIds.length, new Set(assessment.lessonIds).size, `${assessment.examKey}: duplicate lesson in blueprint`);
    assert.ok(assessment.lessonIds.every(id => lessonIds.has(id)), `${assessment.examKey}: unknown lesson in blueprint`);
    const planned = Object.values(assessment.plannedItemsPerLesson || {}).reduce((sum, n) => sum + n, 0) + (assessment.integrativeItems || 0);
    assert.equal(planned, assessment.itemCount, `${assessment.examKey}: allocation does not match exam size`);
  }
  const final = blueprint.assessments.find(assessment => assessment.examKey === 'final');
  assert.equal(final.lessonIds.length, 32, 'final blueprint must cover all core lessons');
});

test('new communication lessons keep the six established Level 2 slots and provide navigable theory', () => {
  const level = data.levels.find(l => l.key === '2');
  assert.deepEqual(level.lessons.map(l => l.id), Array.from({length:9}, (_,i) => 'L2-0'+(i+1)));
  for (const lesson of level.lessons.slice(6)) {
    const starts = Object.keys(lesson.sections).map(Number);
    assert.equal(starts[0], 1);
    assert.ok(starts.every(n => Number.isInteger(n) && n > 0 && n <= lesson.theory.length));
    assert.equal(lesson.sourceUrls.length, lesson.sources.length);
    assert.ok(lesson.sourceUrls.every(link => link.startsWith('https://')));
    for (const q of lesson.quiz) {
      assert.ok(lesson.sources.includes(q.source), q.id);
      if (q.type === 'open') {
        assert.ok(q.model && q.critical.length >= 3);
      } else {
        const keys = [q.correct].flat();
        assert.equal(new Set(keys).size,keys.length);
        assert.ok(keys.every(i => Number.isInteger(i) && q.options[i]), q.id);
        assert.ok(q.why);
      }
    }
  }
});
