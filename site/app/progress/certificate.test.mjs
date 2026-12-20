import test from 'node:test';
import assert from 'node:assert/strict';
import { passedKeys, certificateText } from './certificate.mjs';

test('only levels whose exam was passed give a certificate', () => {
  const log = { 'done.exam-1': { ev: [[1, 0], [2, 1]] }, 'done.exam-2': { ev: [[3, 0]] }, 'done.exam-final': { ev: [[4, 1]] } };
  assert.deepEqual(passedKeys(log, ['1', '2', '3', 'final']), ['1', 'final']);
  assert.deepEqual(passedKeys({}, ['1']), []);
});

test('certificate text uses the typed name and the 70% base, no code', () => {
  const t = certificateText({ kind: 'level', title: 'Βασικές Ιατρικές Επιστήμες', name: '  Μαρία Παπαδοπούλου ' });
  assert.equal(t.who, 'Μαρία Παπαδοπούλου');
  assert.match(t.line, /70%/);
  assert.equal(certificateText({ kind: 'final', title: '', name: '' }).who, 'Το όνομά σου');
});
