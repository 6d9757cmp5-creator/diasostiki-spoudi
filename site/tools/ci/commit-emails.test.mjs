import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedEmail, exposedEmails } from './commit-emails.mjs';

test('private GitHub, web and assistant addresses pass', () => {
  for (const e of ['312213822+someone@users.noreply.github.com', '49699333+dependabot[bot]@users.noreply.github.com', 'noreply@github.com', 'noreply@anthropic.com', '6d9757cmp5@privaterelay.appleid.com']) assert.ok(allowedEmail(e), e);
});

test('real, relay and placeholder addresses are rejected', () => {
  for (const e of ['someone@example.com', 'relay@test.invalid', 'automation@example.org', '', undefined]) assert.ok(!allowedEmail(e), String(e));
});

test('both author and committer are checked', () => {
  const commits = [{ sha: 'a'.repeat(40), commit: { author: { email: 'x@users.noreply.github.com' }, committer: { email: 'me@example.com' } } }];
  assert.deepEqual(exposedEmails(commits), ['aaaaaaaa committer: me@example.com']);
});

import { metadataIssues as foreignCommits } from './commit-emails.mjs';

const c = (login, email, message = 'msg') => ({ sha: 'abcdef1234', author: login ? { login } : null, commit: { author: { name: login || 'x', email }, message } });

test('owner metadata passes', () => {
  assert.deepEqual(foreignCommits([c('6d9757cmp5-creator', 'x@privaterelay.appleid.com'), c(null, '312213822+6d9757cmp5-creator@users.noreply.github.com')]), []);
});

test('other metadata fails', () => {
  assert.equal(foreignCommits([c('claude', 'noreply@anthropic.com')]).length, 1);
  assert.equal(foreignCommits([c('dependabot[bot]', '49699333+dependabot[bot]@users.noreply.github.com')]).length, 1);
  assert.equal(foreignCommits([c('6d9757cmp5-creator', 'a@b', 'Title\n\nCo-Authored-By: Claude <noreply@anthropic.com>')]).length, 1);
});
