import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {selectLibraryModels, viewerHref, safeReturnHref, LIBRARY_PATH} from '../../tools/anatomy-library/nih3d-library.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const links = read('tools/anatomy-3d/saek-jumps.js');

test('only lessons with available supplementary models request the extra library', () => {
  const cat = JSON.parse(read(LIBRARY_PATH));
  const index = links.split('const chaptersWithModels = new Set([')[1].split(']);')[0];
  const listed = [...index.matchAll(/'(\d{2}\/\d+)'/g)].map(m => m[1]);
  const expected = [];
  for (let i = 1; i <= 20; i++) {
    const courseId = String(i).padStart(2, '0');
    const page = read('pages/source/saek/saek-course-' + courseId + '.html');
    assert.doesNotMatch(page, /src="[^"]*nih3d-learning-surface/);
    const lessonScript = page.includes('saek-jumps.js?');
    for (const [,chapterId] of page.matchAll(/id="lesson-(\d+)"/g)) {
      if (!selectLibraryModels(cat, {surface:'lesson',courseId,chapterId}).length) continue;
      assert.ok(lessonScript, courseId);
      expected.push(courseId + '/' + chapterId);
    }
  }
  assert.ok(expected.length);
  assert.deepEqual(listed.sort(), expected.sort());
});

test('supplementary lesson links select a local model and return to the same chapter under Pages', () => {
  const cat = JSON.parse(read(LIBRARY_PATH));
  const rootUrl = 'https://example.org/study/';
  const chapters = links.split('const chaptersWithModels = new Set([')[1].split(']);')[0];
  for (const [,courseId,chapterId] of chapters.matchAll(/'(\d{2})\/(\d+)'/g)) {
    const models = selectLibraryModels(cat, {surface:'lesson',courseId,chapterId});
    const from = '/study/saek-course-' + courseId + '.html#lesson-' + chapterId;
    assert.ok(models.length, from);
    for (const model of models) {
      const url = new URL(viewerHref(model,{rootUrl,from}), rootUrl);
      assert.equal(url.pathname, '/study/ui-tools/anatomy-3d/index.html');
      assert.equal(url.hash, '#models');
      assert.equal(url.searchParams.get('model'), model.accession);
      assert.equal(safeReturnHref(url.searchParams.get('from'),url.href,''), from);
      const file = new URL('../../' + model.delivery.path, import.meta.url);
      assert.equal(statSync(file).size, model.delivery.bytes, model.accession);
    }
  }
});
