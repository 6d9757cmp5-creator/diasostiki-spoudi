import test from 'node:test';
import assert from 'node:assert/strict';
import { band, eoppepMock } from './encouragement.mjs';

test('every percentage gets a message with its percentage', () => {
  for (const p of [0, 15, 30, 49, 50, 69, 70, 89, 90, 99, 100]) assert.ok(band(p).text.includes(p + '%'), String(p));
  assert.equal(band(100).level, 'top');
  assert.equal(band(150).pct, 100);
  assert.equal(band(-5).pct, 0);
});

test('ΕΟΠΠΕΠ mock estimate uses the 1–20 scale with pass from 10', () => {
  assert.deepEqual([eoppepMock(10, 0, 20).mark, eoppepMock(10, 0, 20).pass], [10, true]);
  assert.equal(eoppepMock(9, 0, 20).pass, false);
  assert.equal(eoppepMock(8, 4, 20).mark, 10);
  assert.equal(eoppepMock(0, 0, 20).mark, 1);
  assert.equal(eoppepMock(20, 0, 20).mark, 20);
  assert.equal(eoppepMock(0, 0, 0).mark, 1);
});

test('rounding cannot turn a below-target or incomplete attempt into a pass or perfect result', () => {
  for (const [yes,part,total] of [[9,1,20],[156,1,314],[0,0,0]]) {
    const r=eoppepMock(yes,part,total);
    assert.equal(r.pass,false);
    assert.ok(r.mark<10 && r.pct<50);
  }
  assert.equal(eoppepMock(9,1,20).mark,9.5);
  const r=eoppepMock(313,1,314);
  assert.ok(r.pass && r.pct<100 && r.mark<20);
  assert.doesNotMatch(r.text,/πραγματική εξέταση/);
});
