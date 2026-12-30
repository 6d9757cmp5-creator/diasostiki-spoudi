import test from 'node:test';
import assert from 'node:assert/strict';
import { seminarPoints, seminarTarget } from '../../services/report/seminar-points.mjs';
import { seminarPrompt } from './seminar-prompt.mjs';
import { seminarPassage } from './seminar-passage.mjs';

test('each seminar prompt has a stable key separate from the 240 model answers', () => {
  const keys = new Set();
  for (const point of seminarPoints()) {
    const prompt = seminarPrompt(point);
    assert.equal(prompt.seminar, seminarTarget(point).course);
    assert.equal(prompt.course,'seminar');
    assert.ok(prompt.chapter.includes('Σεμινάριο · ' + point + ' · '));
    keys.add(prompt.lesson);
    const solution = seminarPrompt(point,true);
    if (seminarPassage(point)) {
      assert.equal(solution.lesson,point);
      assert.equal(solution.seminar,prompt.seminar);
      assert.ok(prompt.chapter.startsWith('Εκφώνηση · '));
      assert.notEqual(prompt.lesson,solution.lesson);
      keys.add(solution.lesson);
    } else {
      assert.equal(solution,undefined);
      assert.equal(prompt.lesson,point);
    }
  }
  assert.equal(keys.size,684);
  for (const id of ['S1-bls-M22','S1-ils-P08','S1-als-C00','S1-bls-W01-prompt','S1-ils-W48?']) {
    assert.equal(seminarPrompt(id),undefined);
  }
});
