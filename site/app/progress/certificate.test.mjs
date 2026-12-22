import test from 'node:test';
import assert from 'node:assert/strict';
import { completionDate, passedKeys, certificateText } from './certificate.mjs';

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

test('reprints preserve the earliest recorded pass in Greek local time', () => {
  const at = Date.parse('2025-11-30T22:30:00Z');
  const log = { 'done.exam-final': { ev: [[at+86400000,1],[at-86400000,0],[at,1]] } };
  assert.equal(completionDate(log,'final',at+2*86400000), '1 Δεκεμβρίου 2025');
  assert.equal(completionDate(log,'final',at-1), '');
  assert.equal(completionDate({'done.exam-1':{ev:[[null,1],['bad',1],[0,1]]}},'1'), '');
});
