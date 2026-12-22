import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'global-standard/global-standard.json'), 'utf8'));
const docs = [
  'global-standard-level1-clinical-audit-2026-12-14.md',
  'global-standard-level2-clinical-audit-2026-12-14.md',
  'global-standard-level3-clinical-audit-2026-12-14.md',
  'global-standard-level4-clinical-audit-2026-12-14.md',
  'global-standard-level5-clinical-audit-2026-12-14.md',
  'global-standard-specialist-clinical-audit-2026-12-14.md'
];
const sourceRegistry = JSON.parse(fs.readFileSync(path.join(root, 'docs/global-standard-lessons-source-check.json'), 'utf8'));

test('all six curriculum levels have focused safety audit records', () => {
  assert.equal(data.levels.length, 6);
  for (const doc of docs) {
    const text = fs.readFileSync(path.join(root, 'docs', doc), 'utf8');
    assert.match(text, /Όρια audit/);
    assert.match(text, /Επίσημα σημεία αναφοράς/);
  }
});

test('the curriculum matrix records the focused-audit status without claiming sign-off', () => {
  const matrix = fs.readFileSync(path.join(root, 'docs/global-standard-curriculum-matrix-2026-12-14.md'), 'utf8');
  assert.match(matrix, /focused audit passed/g);
  assert.match(matrix, /δεν είναι equivalent to independent medical sign-off|δεν είναι equivalent|independent medical sign-off/i);
});

test('the source registry exposes pending source-by-source work instead of hiding it', () => {
  const units = Object.values(sourceRegistry.lessons).flatMap(lesson => lesson.units ?? []);
  const pendingNotes = units.filter(unit => /pending|awaits/i.test(unit.note ?? ''));
  const completed = sourceRegistry.completedSourceReviews;
  const registeredIds = new Set(Object.entries(sourceRegistry.lessons).flatMap(([lessonId, lesson]) =>
    (lesson.units ?? []).map(unit => `${lessonId}:${unit.id}`)));
  const completedIds = [
    ...completed.units,
    ...completed.batches.flatMap(batch => batch.units)
  ];
  const added = ['L2-07', 'L2-08', 'L2-09'].flatMap(id => sourceRegistry.lessons[id].units);
  assert.equal(added.length, 229);
  assert.equal(units.length - added.length, 1689);
  for (const unit of added) {
    assert.ok(['www.who.int', 'iris.who.int', 'www.ncbi.nlm.nih.gov', 'psnet.ahrq.gov', 'www.ahrq.gov'].includes(new URL(unit.sourceUrl).hostname));
    if (unit.status === 'partial') assert.ok(unit.note);
  }
  assert.equal(pendingNotes.length, 596);
  assert.equal(completed.units.length, 35);
  assert.equal(completed.batches[0].units.length, 11);
  assert.equal(completed.batches[1].units.length, 8);
  assert.equal(completed.batches[2].units.length, 6);
  assert.equal(completed.batches[3].units.length, 21);
  assert.equal(completed.batches[4].units.length, 17);
  assert.equal(completed.batches[5].units.length, 20);
  assert.equal(completed.batches[6].units.length, 20);
  assert.equal(completed.batches[7].units.length, 21);
  assert.equal(completed.batches[8].units.length, 21);
  assert.equal(completed.batches[9].units.length, 18);
  assert.equal(completed.batches[10].units.length, 18);
  assert.equal(completed.batches[11].units.length, 17);
  assert.equal(completed.batches[12].units.length, 19);
  assert.equal(completed.batches.length, 31);
  assert.equal(completed.batches[13].units.length, 19);
  assert.equal(completed.batches[14].units.length, 18);
  assert.equal(completed.batches[15].units.length, 20);
  assert.equal(completed.batches[16].units.length, 20);
  assert.equal(completed.batches[17].units.length, 19);
  assert.equal(completed.batches[18].units.length, 18);
  assert.equal(completed.batches[19].units.length, 21);
  assert.equal(completed.batches[20].units.length, 20);
  assert.equal(completed.batches[21].units.length, 18);
  assert.equal(completed.batches[22].units.length, 19);
  assert.equal(completed.batches[23].units.length, 19);
  assert.equal(completed.batches[24].units.length, 21);
  assert.equal(completed.batches[25].units.length, 20);
  assert.equal(completed.batches[26].units.length, 20);
  assert.equal(completed.batches[27].units.length, 19);
  assert.equal(completed.batches[28].units.length, 19);
  assert.equal(completed.batches[29].units.length, 19);
  assert.equal(completed.batches[30].units.length, 19);
  assert.equal(completedIds.length, 600);
  assert.equal(new Set(completedIds).size, 600);
  for (const id of completedIds) assert(registeredIds.has(id), `completed review is not registered: ${id}`);
  assert.equal(pendingNotes.length - completedIds.length, -4);
  const completedSet = new Set(completedIds);
  const unresolvedPendingIds = Object.entries(sourceRegistry.lessons).flatMap(([lessonId, lesson]) =>
    (lesson.units ?? [])
      .filter(unit => /pending|awaits/i.test(unit.note ?? ''))
      .map(unit => `${lessonId}:${unit.id}`)
      .filter(id => !completedSet.has(id))
  );
  assert.equal(unresolvedPendingIds.filter(id => /^L1-/.test(id)).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L2-01:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L2-02:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L2-03:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L2-04:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L2-05:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L2-06:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L3-01:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L3-02:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L3-03:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L3-04:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L4-01:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L4-02:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L4-03:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L4-04:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-01:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-02:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-03:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-04:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-05:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-06:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-07:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-08:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('L5-09:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('SP-01:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('SP-02:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('SP-03:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('SP-04:')).length, 0);
  assert.equal(unresolvedPendingIds.filter(id => id.startsWith('SP-05:')).length, 0);
  assert.equal(completed.evidence.length, 3);
  assert.match(fs.readFileSync(path.join(root, 'docs/global-standard-curriculum-audit-2026-12-14.md'), 'utf8'), /596 carry an explicit note/);
  assert.match(fs.readFileSync(path.join(root, 'docs/global-standard-curriculum-audit-2026-12-14.md'), 'utf8'), /0 \(596 completed/);
  assert.match(fs.readFileSync(path.join(root, 'docs/global-standard-clinical-judgment-source-review-2026-12-14.md'), 'utf8'), /596 completed/);
});
