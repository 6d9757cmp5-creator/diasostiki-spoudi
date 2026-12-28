import test from 'node:test';
import assert from 'node:assert/strict';
import {showPrompt, showFeedback} from './round-focus.mjs';

function control(top, bottom = top) {
  return {
    getBoundingClientRect: () => ({top, bottom}),
    focus(options) { this.focused = options; },
    scrollIntoView(options) { this.scrolled = options; }
  };
}

function layout(t, start, end, rowEnd) {
  const page = globalThis.document;
  const height = globalThis.innerHeight;
  t.after(() => {
    if (page === undefined) delete globalThis.document;
    else globalThis.document = page;
    if (height === undefined) delete globalThis.innerHeight;
    else globalThis.innerHeight = height;
  });
  globalThis.innerHeight = 568;
  globalThis.document = {querySelector: selector =>
    selector === '.b-top' ? control(0, 56) : control(496, 558)};
  const feedback = control(start);
  const next = control(end - 44, end);
  next.parentElement = control(end - 44, rowEnd);
  showFeedback(feedback, next);
  return {feedback, next, row: next.parentElement};
}

test('return to the question number and focus the new question', () => {
  const count = control(-136);
  const prompt = control(-108);
  showPrompt(prompt, count);
  assert.deepEqual(prompt.focused, {preventScroll: true});
  assert.deepEqual(count.scrolled, {block: 'start', behavior: 'instant'});
});

test('include the report action when the row fits', t => {
  const {next, row} = layout(t, 290, 463, 515);
  assert.ok(next.focused);
  assert.equal(row.scrolled?.block, 'end');
  assert.equal(next.scrolled, undefined);
});

test('keep the next action in view if the full row would hide the feedback', t => {
  const {next, row} = layout(t, 150, 540, 595);
  assert.ok(next.focused);
  assert.equal(next.scrolled?.block, 'end');
  assert.equal(row.scrolled, undefined);
});

test('read a long explanation from the start before moving on', t => {
  const {feedback, next} = layout(t, 280, 945, 995);
  assert.ok(feedback.focused);
  assert.equal(feedback.scrolled?.block, 'start');
  assert.equal(next.focused, undefined);
});

test('do not scroll an already visible answer', t => {
  const {feedback, next, row} = layout(t, 170, 395, 460);
  assert.ok(next.focused);
  assert.equal(feedback.scrolled ?? next.scrolled ?? row.scrolled, undefined);
});
