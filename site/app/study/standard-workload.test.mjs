import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {remaining} from './standard-workload.mjs';

test('workload reserves time for a case and revision separately from reading and practice', () => {
  assert.deepEqual(remaining(50), {study:50, practice:50, low:150, high:190});
  assert.deepEqual(remaining(50,{study:125,exam:63}), {study:48, practice:49, low:147, high:187});
  assert.deepEqual(remaining(50,{study:9999,exam:0}), {study:0, practice:50, low:100, high:140});
  assert.deepEqual(remaining(50,{study:0,exam:9999}), {study:50, practice:0, low:100, high:140});
  assert.deepEqual(remaining(50,{study:NaN,exam:-60}),remaining(50));
  for (const absent of [0,null,undefined,-10,'50']) assert.equal(remaining(absent),null);
});

test('missing lesson durations stay unspecified across the international programme', () => {
  const data = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json',import.meta.url)));
  for (const lesson of data.levels.flatMap(level=>level.lessons)) {
    const plan = remaining(lesson.minutes);
    if (!lesson.minutes) assert.equal(plan,null);
    else {
      assert.equal(plan.low,lesson.minutes*2+50);
      assert.equal(plan.high,lesson.minutes*2+90);
    }
  }
});
