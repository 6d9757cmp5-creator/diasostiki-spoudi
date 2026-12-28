import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selectLibraryModels, LIBRARY_PATH} from '../../tools/anatomy-library/nih3d-library.mjs';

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
