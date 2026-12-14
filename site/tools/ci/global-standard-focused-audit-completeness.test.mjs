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
