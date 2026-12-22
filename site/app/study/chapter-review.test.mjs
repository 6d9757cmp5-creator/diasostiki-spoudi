import test from 'node:test';
import assert from 'node:assert/strict';
import { newsLabel, reviewStatus } from './chapter-review.mjs';

const now = new Date('2026-03-01T10:00:00Z');
const checked = { checkedAt: '2025-08-31' };
test('no review is inferred from missing, impossible or future dates', () => {
  for (const checkedAt of [undefined, '2026-02-29', '2027-01-01', '2025-01']) {
    assert.equal(reviewStatus({ checkedAt }, now), null);
  }
});
test('review windows clamp to month end', () => {
  for (const topic of ['medication', 'resuscitation']) {
    const status = reviewStatus({ ...checked, topic }, now);
    assert.equal(status.next.toISOString().slice(0, 10), '2026-02-28');
    assert.equal(status.due, true);
  }
  assert.equal(reviewStatus(checked, now).due, false);
  assert.equal(reviewStatus({ checkedAt: '2024-02-29' }, now).next.toISOString().slice(0, 10), '2025-02-28');
});
test('new guidance triggers immediate review, drafts remain distinct', () => {
  const update = reviewStatus(checked, now, '2026-02-02');
  assert.equal(update.due, true);
  assert.equal(newsLabel({ status: 'guidance' }, update), 'Υπάρχει νεότερη οδηγία');
  assert.equal(newsLabel({ status: 'draft' }, update), 'Σχέδιο σε διαβούλευση');
  for (const day of ['2025-01-01', '2027-01-01', undefined]) {
    assert.equal(newsLabel({ status: 'guidance' }, reviewStatus(checked, now, day)), 'Σχετική ενημέρωση');
  }
});
