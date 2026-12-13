import { test } from 'node:test';
import assert from 'node:assert/strict';
import { todaysCard, wrap, esc, dateLabel } from './build-qotd.mjs';
import { dayNumber } from '../telegram/post.mjs';

test('the question card has no answer, the answer card marks exactly one', () => {
  for (const width of ['wide', 'narrow']) {
    const w = width === 'narrow' ? 420 : 848;
    const q = todaysCard('question', w);
    const a = todaysCard('answer', w);
    assert.match(q, /^<svg [^>]*role="img"/);
    assert.equal((q.match(/✓/g) || []).length, 0);
    assert.equal((a.match(/✓/g) || []).length, 1);
    assert.doesNotMatch(q + a, /<script|on\w+=/i);
  }
});

test('every day of the rotation renders, and no line is wider than the card', () => {
  const day = dayNumber();
  for (let d = day; d < day + 260; d++) {
    for (const w of [420, 848]) {
      const svg = todaysCard('answer', w, d);
      const h = Number(svg.match(/height="(\d+)"/)[1]);
      assert.ok(h > 200 && h < 900, `day ${d} width ${w}: ${h}`);
    }
  }
  for (const line of wrap('α'.repeat(5) + ' ' + 'β '.repeat(200), 300, 16)) assert.ok(line.length <= Math.floor(300 / (16 * 0.56)));
});

test('text is escaped and the date is Greek', () => {
  assert.equal(esc('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
  assert.equal(dateLabel(20800), 'Κυριακή 13 Δεκεμβρίου');
});
