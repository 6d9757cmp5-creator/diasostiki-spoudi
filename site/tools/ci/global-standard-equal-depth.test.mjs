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

test('all 34 lessons meet the equal-depth university gate', () => {
  assert.equal(lessons.length, 34);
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
