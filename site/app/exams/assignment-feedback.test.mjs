import test from 'node:test';
import assert from 'node:assert/strict';
import { readFeedback } from './assignment-feedback.mjs';

const code = 'ΕΡ-AB12-0000';
const reply = (state, score, comment = 'Παράδειγμα') =>
  ['Διασωστική Σπουδή · Αξιολόγηση εργασίας', 'Κωδικός ' + code, 'Κατάσταση ' + state, 'Βαθμός ' + score, 'Σχόλια', comment].join('\r\n');

test('only the current assignment can display a reply', () => {
  const text = reply('Ελήφθη', '—');
  assert.deepEqual(readFeedback('\uFEFF' + text + '\r\n', code), {code, state:'Ελήφθη', mark:null, comment:'Παράδειγμα'});
  assert.throws(() => readFeedback(text, 'ΕΡ-ZZ99-0000'), /κωδικός/);
  assert.throws(() => readFeedback(text, ''));
});

test('zero is a grade, a missing grade is not zero, and correction can precede grading', () => {
  for (const [raw, mark] of [['0/100',0],['0,01/100',0.01],['99.50/100',99.5],['100/100',100]]) {
    assert.equal(readFeedback(reply('Ολοκληρώθηκε',raw), code).mark, mark);
  }
  assert.equal(readFeedback(reply('Θέλει διόρθωση','—'),code).mark,null);
  assert.equal(readFeedback(reply('Θέλει διόρθωση','57/100'),code).mark,57);
});

test('inconsistent feedback and unsupported attachments are refused', () => {
  for (const invalid of ['101/100','-1/100','100,01/100','500','—','1e2/100','/100','NaN/100']) {
    assert.throws(() => readFeedback(reply('Ολοκληρώθηκε', invalid), code));
  }
  for (const text of [null, '{}', reply('Ελήφθη','10/100'),reply('Άγνωστη','—'),reply('Ελήφθη','—','   '),
    reply('Ελήφθη','—','κ'.repeat(1001)),reply('Ελήφθη','—','Α\u202eΒ'),
    reply('Ελήφθη','—','Δοκιμή\n' + reply('Ελήφθη','—'))]) {
    assert.throws(() => readFeedback(text,code));
  }
});
