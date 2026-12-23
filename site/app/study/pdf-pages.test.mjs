import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pdfPages, handbookPages } from './pdf-pages.mjs';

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
test('handbook terms open the actual ministry page, including its bibliography',()=>{
  const index=JSON.parse(readFileSync(new URL('../../content/library/handbook-terms.json',import.meta.url),'utf8'));
  const chapters=[{name:'Ανατομία',href:'https://gsvetlly.minedu.gov.gr/example.pdf#page=23'}];
  const pages=handbookPages(index,chapters);
  assert.equal(pages.length,193);
  const hits=term=>pages.filter(row=>row.matches(term));
  assert.deepEqual(hits('ανατομια αναπνευστικου').map(row=>new URL(row.href).hash),['#page=23','#page=27','#page=115']);
  assert.equal(hits('antoniades atls')[0].kind,'Βιβλιογραφία');
  assert.equal(hits('antoniades atls')[0].href,'https://gsvetlly.minedu.gov.gr/example.pdf#page=188');
  assert.throws(()=>handbookPages(index,[{name:'',href:'https://example.org/file.pdf'}]));
  assert.throws(()=>handbookPages({999:'abc'},chapters));
});
