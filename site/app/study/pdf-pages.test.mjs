import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pdfPages } from './pdf-pages.mjs';

const data = JSON.parse(readFileSync(new URL('../../content/library/pdf-terms.json', import.meta.url), 'utf8'));
const rows = pdfPages(data);
test('public PDF index preserves pagination and excludes cover and bibliography of the study guide', () => {
  assert.deepEqual(data.map(x => x.length), [18, 137]);
  assert.equal(rows.length, 145);
  assert.ok(rows.every(row => row.external && row.kind === 'PDF'));
  assert.equal(rows[18].href, 'original.pdf#page=2');
  assert.equal(rows.at(-1).href, 'original.pdf#page=128');
});
test('all words must occur on the same page, with either final sigma', () => {
  const links = query => rows.filter(row => row.matches(query)).map(row => row.href);
  assert.deepEqual(links('κοιλοτητων ρινικων'), ['eoppep-source.pdf#page=4']);
  assert.ok(links('επιχειλιος').includes('original.pdf#page=16'));
  assert.deepEqual(links('επιχειλιοσ'), links('επιχειλιος'));
  assert.deepEqual(links('επιχειλιος ρινικων'), []);
  assert.deepEqual(links('...'), []);
  assert.deepEqual(links('ρινικων 12'), []);
  assert.deepEqual(links('το'), []);
});
test('invalid data cannot create arbitrary links', () => {
  assert.throws(() => pdfPages([['test'], [null]]));
  assert.throws(() => pdfPages([]));
});