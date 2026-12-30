import test from 'node:test';
import assert from 'node:assert/strict';
import { seminarPassage } from './seminar-passage.mjs';
import { seminarPoints } from '../../workers/answer-grader/src/seminar-points.mjs';
import { projectReport } from '../../services/report/report-fields.mjs';

test('each seminar unit shares its four study passages with exactly four written answers', async () => {
  const known = new Set(seminarPoints());
  const expected = new Set([...known].filter(point => point.includes('-W')));
  const seen = new Set();
  globalThis.window = {};
  try {
    await import('../../tools/seminars/seminar-tracks.js');
    for (const {id, units} of window.EkabSeminarTracks) {
      for (const [index, unit] of units.entries()) {
        for (let part = 1; part <= 4; part++) {
          const question = 'S1-' + id + '-W' + String(index * 4 + part).padStart(2, '0');
          assert.ok(unit[part].trim());
          const target = seminarPassage(question);
          assert.equal(target.course, id);
          assert.equal(target.unit, index + 1);
          assert.equal(target.href, 'seminar-prep.html?section=study&unit=' + (index + 1) + '#' + id);
          const data = {category:'content', page:'seminar-prep.html', question};
          assert.ok(projectReport(data, known)?.body.includes(question));
          assert.equal(projectReport({...data, page:'global-standard.html'}, known), null);
          assert.equal(projectReport({...data, note:'synthetic'}, known), null);
          seen.add(question);
        }
      }
    }
  } finally { delete globalThis.window; }
  assert.deepEqual(seen, expected);
  for (const point of [...known].filter(id => !expected.has(id))) assert.equal(seminarPassage(point), null);
  for (const point of ['S1-bls-W00','S1-als-W49','S1-als-W1','S1-bls-W12#','S1-unknown-W01']) {
    assert.equal(seminarPassage(point), null);
  }
});
