import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foreignCommits } from './commit-authors.mjs';

const c = (login, email, message = 'msg') => ({ sha: 'abcdef1234', author: login ? { login } : null, commit: { author: { name: login || 'x', email }, message } });

test('owner commits pass', () => {
  assert.deepEqual(foreignCommits([c('6d9757cmp5-creator', 'x@privaterelay.appleid.com'), c(null, '312213822+6d9757cmp5-creator@users.noreply.github.com')]), []);
});

test('other authors and co-author lines fail', () => {
  assert.equal(foreignCommits([c('claude', 'noreply@anthropic.com')]).length, 1);
  assert.equal(foreignCommits([c('dependabot[bot]', '49699333+dependabot[bot]@users.noreply.github.com')]).length, 1);
  assert.equal(foreignCommits([c('6d9757cmp5-creator', 'a@b', 'Title\n\nCo-Authored-By: Claude <noreply@anthropic.com>')]).length, 1);
});
