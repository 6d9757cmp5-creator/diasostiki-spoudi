import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { reviewItem } from '../../tools/pharmacology/pharma-review.mjs';
import assert from 'node:assert/strict';
import { questionHref } from './question-links.mjs';
import { projectReport } from './report-fields.mjs';
import { labPoints, pharmaPoints } from './lab-points.mjs';

const page = 'farmaka.html';
const known = new Set([...labPoints().filter(id => id.startsWith('L-ph-')), ...pharmaPoints()]);
test('pharmacology receipts and reports open the same bank question without an attempt', () => {
  const links = new Set();
  for (const question of known) {
    const link = questionHref(question);
    assert.equal(link, page + '?review=' + question + '#phReview');
    assert.equal(questionHref(question,page),link);
    assert.ok(projectReport({category:'answer',page,question},known).body.includes('`'+link+'`'));
    assert.equal(questionHref(question,'protocols.html'),'');
    links.add(link);
  }
  assert.equal(links.size,164);
});
test('pharmacology review excludes unknown, edited and cross-bank identifiers', () => {
  for (const bad of ['L-ph-00','L-ph-13','L-ph-01&score=1','P-single-77','P-single-01#',
    'P-combo-asthma-dual-5','P-combo-asthma-dual-1/','P-combo-unknown-1']) {
    assert.equal(questionHref(bad,page),'');
  }
});

test('all 164 review prompts and options match the source, independent of order', () => {
  const script = name => readFileSync(new URL('../../tools/pharmacology/' + name + '.js',import.meta.url),'utf8');
  const context = createContext({window:{}});
  for (const name of ['farmaka-catalog','farmaka-clinical-2026','farmaka-adaptive-bank']) {
    runInContext(script(name),context,{timeout:2500});
  }
  const bank = context.window.EKAB_PHARMA_ADAPTIVE_BANK.all.slice().reverse();
  const ui = script('farmaka-ui');
  const quiz = runInContext(ui.slice(ui.indexOf('var quiz = ['),ui.indexOf('  // Put the linked question first')) + 'quiz',context,{timeout:1500}).reverse();
  const seen = new Set();
  for (const source of [...quiz,...bank]) {
    const point = (source.q ? 'L-' : 'P-') + source.id;
    const review = reviewItem(point,quiz,bank);
    assert.ok(review.text);
    assert.equal(review.text,source.q || source.question);
    assert.deepEqual(review.options,source.a || source.options);
    assert.equal(review.source?.href,source.sourceUrl);
    assert.ok(!('correct' in review || 'answers' in review));
    seen.add(point);
  }
  assert.deepEqual(seen,known);
  assert.equal(reviewItem('L-ph-01',[],bank),undefined);
  assert.equal(reviewItem('P-single-01',quiz,[]),undefined);
});
