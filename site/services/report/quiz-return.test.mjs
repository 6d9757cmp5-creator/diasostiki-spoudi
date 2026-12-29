import test from 'node:test';
import assert from 'node:assert/strict';
import { questionHref, quizReview } from './question-links.mjs';
import { projectReport } from './report-fields.mjs';
import { topicPoints } from './urgent-points.mjs';
import { quizSteps } from './quiz-positions.mjs';

test('a generated question only returns to the public step, never a document or attempt', () => {
  const links = new Set();
  for (const point of [null, ...topicPoints()]) {
    const topic = point?.slice(4);
    const page = topic ? 'protocols.html' : 'pdf-library.html';
    const base = topic ? page + '?topic=' + topic : page;
    for (let n=1; n<=3; n++) {
      const question = 'Q-' + (topic || 'pdf') + '-' + n;
      const href = base + (topic ? '&' : '?') + 'review=' + question;
      assert.equal(questionHref(question),href);
      assert.equal(questionHref(question,page),href);
      assert.equal(questionHref(question,topic ? 'pdf-library.html' : 'protocols.html'),'');
      assert.equal(quizReview(question,page).step,quizSteps[n-1]);
      const input = {page,category:'generated',question};
      assert.ok(projectReport(input).body.includes('`' + href + '`'));
      assert.equal(projectReport({...input,attempt:'private'}),null);
      links.add(href);
    }
  }
  assert.equal(links.size,39);
});
test('unknown or embellished quiz positions never create a link', () => {
  for (const key of ['Q-pdf-0','Q-pdf-4','Q-chest-01','Q-stroke-2#file','Q-pdf-2?file','Q-pdf-2\n','Q-unknown-1']) {
    assert.equal(questionHref(key),'');
    assert.equal(quizReview(key),undefined);
  }
});
