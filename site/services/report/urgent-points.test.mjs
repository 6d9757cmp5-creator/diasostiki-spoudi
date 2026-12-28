import test from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS } from '../../app/study/protocols-data.mjs';
import { seminarPoints } from '../../workers/answer-grader/src/seminar-points.mjs';
import { projectReport } from './report-fields.mjs';
import { isAlgorithmPoint, topicHref, topicPoints } from './urgent-points.mjs';

const known = new Set([...topicPoints(), ...seminarPoints()]);
const send = (page, question, extra = {}) => projectReport({page, question, category:'content', ...extra}, known);
test('each published topic resolves to one public card, independent of filters or generated questions', () => {
  assert.deepEqual(topicPoints().sort(), TOPICS.map(t => 'L-t-' + t.id).sort());
  for (const point of topicPoints()) {
    assert.equal(topicHref(point), 'protocols.html?topic=' + point.slice(4));
    const { body } = send('protocols.html', point);
    assert.ok(body.includes('Σημείο μαθήματος') && body.includes(point));
    assert.equal(send('protocols.html', point, {category:'generated'}), null);
    assert.equal(send('protocols.html', point, {text:'selection'}), null);
    assert.equal(send('algorithms.html', point), null);
    assert.equal(send('seminar-prep.html', point), null);
  }
  for (const point of ['L-t-chest?query=1', 'L-t-unknown', 'S1-bls-W02', ['L-t-chest']]) {
    assert.equal(topicHref(point), '');
    assert.equal(send('protocols.html', point), null);
  }
});
test('only priority, explanation and caution can be reported from an algorithm', () => {
  const valid = [...seminarPoints()].filter(isAlgorithmPoint);
  assert.equal(valid.length, 180);
  for (const point of seminarPoints()) {
    assert.equal(Boolean(send('algorithms.html', point)), valid.includes(point));
    assert.ok(send('seminar-prep.html', point));
  }
  for (const point of ['S1-bls-W00', 'S1-bls-W04', 'S1-als-W48', 'S1-pbls-W49', 'S1-unknown-W01']) {
    assert.equal(isAlgorithmPoint(point), false);
    assert.equal(send('algorithms.html', point), null);
  }
  assert.ok(send('algorithms.html', 'S1-phtls-W47').body.includes('Σημείο μαθήματος'));
  assert.ok(send('algorithms.html', ''));
});
