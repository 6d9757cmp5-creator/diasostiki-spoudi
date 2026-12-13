// Only the docs/ files the app uses are published (site/tools/ci/pages-artifact.py). Every docs/ path named
// by the site must be on the list, or it would be missing on the live site; nothing else may be on it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const listed = JSON.parse(readFileSync(join(site, 'docs/public-docs.json'), 'utf8')).public;

function namedDocs() {
  const files = execFileSync('git', ['ls-files', '-z', '--', '.'], { cwd: site, encoding: 'utf8' }).split('\0')
    .filter(f => f && !f.startsWith('docs/') && !f.startsWith('tools/ci/') && !f.endsWith('.test.mjs') && /\.(html|js|mjs|json|md|css)$/.test(f));
  const found = new Set();
  for (const f of files) {
    const text = readFileSync(join(site, f), 'utf8');
    for (const m of text.matchAll(/docs\/[A-Za-z0-9_./-]+/g)) {
      const path = m[0].replace(/[.,]+$/, '');
      if (existsSync(join(site, path)) && !path.endsWith('/')) found.add(path);
    }
  }
  return found;
}

test('every docs/ file the site names is published', () => {
  const missing = [...namedDocs()].filter(p => !listed.includes(p));
  assert.deepEqual(missing, [], 'Πρόσθεσε στο site/docs/public-docs.json ή μην το αναφέρεις από τη σελίδα');
});

test('the list names only files that exist', () => {
  assert.deepEqual(listed.filter(p => !existsSync(join(site, p))), []);
});
