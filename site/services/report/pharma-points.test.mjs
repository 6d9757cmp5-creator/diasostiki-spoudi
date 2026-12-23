import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { pharmaPoints } from './lab-points.mjs';
import { projectReport } from './report-fields.mjs';

test('adaptive reports map to the exact single medicine or pair and variant', () => {
  const window = {};
  for (const file of ['catalog','clinical-2026','adaptive-bank']) {
    const url = new URL('../../tools/pharmacology/farmaka-' + file + '.js', import.meta.url);
    runInNewContext(readFileSync(url,'utf8'), {window}, {timeout:3000});
  }
  const questions = window.EKAB_PHARMA_ADAPTIVE_BANK.all;
  const known = new Set(pharmaPoints());
  assert.equal(questions.length,152);
  assert.equal(known.size,questions.length);
  const seen = new Set();
  for (const {id} of questions) {
    const question = 'P-' + id;
    const input = {question, category:'answer', page:'farmaka.html'};
    assert.ok(projectReport(input,known)?.body.includes('`' + question + '`'), question);
    assert.equal(projectReport({...input,page:'theory.html'},known), null);
    assert.equal(projectReport({...input,question:question+'-unknown'},known), null);
    assert.equal(projectReport({...input,answer:'test'},known), null);
    seen.add(question);
  }
  assert.deepEqual(seen, known);
});
