import test from 'node:test';
import assert from 'node:assert/strict';
import { expiryLabel, LIFETIME_MS } from './hetzner-run.mjs';

test('expiry label is two hours ahead, in seconds', () => {
  assert.equal(LIFETIME_MS, 7200000);
  assert.equal(expiryLabel(1000000000000), String(1000000000 + 7200));
});
