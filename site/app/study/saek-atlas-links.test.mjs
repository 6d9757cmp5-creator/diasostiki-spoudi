import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {selectLibraryModels} from '../../tools/anatomy-library/nih3d-learning-surface.mjs';
import {sharedRegistryAssets} from '../../tools/anatomy-library/model-preview-catalog.mjs';
import {atlasRole,studentAtlasAssets} from '../../tools/anatomy-library/anatomy-curation.mjs';
import {viewerHref, safeReturnHref, LIBRARY_PATH} from '../../tools/anatomy-library/nih3d-library.mjs';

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
  const targets = new Set(studentAtlasAssets(cat,sharedRegistryAssets(cat,{dataset:'all'})).map(item=>item.details.accession));
  const rootUrl = 'https://example.org/study/';
  const chapters = links.split('const chaptersWithModels = new Set([')[1].split(']);')[0];
  for (const [,courseId,chapterId] of chapters.matchAll(/'(\d{2})\/(\d+)'/g)) {
    const models = selectLibraryModels(cat, {surface:'lesson',courseId,chapterId});
    const from = '/study/saek-course-' + courseId + '.html#lesson-' + chapterId;
    assert.ok(models.length, from);
    for (const model of models) {
      assert.ok(targets.has(model.accession), model.accession + ' not selectable in the student atlas');
      assert.ok(atlasRole(model).role, model.accession + ' excluded from the student atlas');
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

test('lesson recommendations exclude rejected and duplicate models before ranking', () => {
  const cat = JSON.parse(read(LIBRARY_PATH));
  const ids = chapterId => selectLibraryModels(cat, {surface:'lesson',courseId:'01',chapterId}).map(m=>m.accession);
  assert.ok(!ids('8').includes('3DPX-004655'));
  assert.ok(!ids('7').includes('3DPX-020988'));
  assert.ok(ids('7').includes('3DPX-021018'));
  assert.ok(!ids('3').includes('3DPX-013408'));
  assert.ok(ids('3').includes('3DPX-003379'));
});
