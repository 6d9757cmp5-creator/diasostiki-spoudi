import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../../', import.meta.url);
const { assets, courses, placements } = JSON.parse(readFileSync(new URL('content/saek/image-review-2026.json', root), 'utf8'));

test('SAEK artwork matches the local registry, including credits', () => {
  assert.ok(Object.keys(assets).length);
  for (const [id, asset] of Object.entries(assets)) {
    assert.match(asset.localPath, /^assets\/education\/[a-z0-9-]+\.(?:png|svg|jpg)$/, id);
    for (const field of ['title', 'author', 'license']) {
      assert.ok(asset[field]?.trim(), id + ' missing ' + field);
    }
    assert.equal(new URL(asset.page).protocol, 'https:', id);
    if (asset.licenseUrl) assert.equal(new URL(asset.licenseUrl).protocol, 'https:', id);
    const bytes = readFileSync(new URL(asset.localPath, root));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, id);
  }
});

test('Image credits load before both readers and remain available offline', () => {
  const helper = 'app/exams/saek-image-credits.js?';
  const sw = readFileSync(new URL('workers/offline/service-worker.js', root), 'utf8');
  for (const course of [...courses, null]) {
    const path = course ? 'saek/saek-course-' + String(course.course).padStart(2, '0') + '.html' : 'study/saek-images.html';
    const html = readFileSync(new URL('pages/source/' + path, root), 'utf8');
    const renderer = course ? 'app/exams/saek-reviewed-image-ui.js?' : 'app/exams/saek-images.js?';
    const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
    const index = scripts.findIndex(src => src.startsWith(helper));
    const after = scripts.findIndex(src => src.startsWith(renderer));
    assert.ok(index >= 0 && after > index, path);
    for (const src of [scripts[index], scripts[after]]) assert.ok(sw.includes('"./' + src + '"'), src);
    for (const chapter of course?.chapters || []) {
      for (const id of chapter.images || []) assert.ok(Object.hasOwn(assets, id), path + ' ' + id);
    }
  }
});

test('Gallery and library include the same placements as the lesson reader', () => {
  const keys = new Set();
  for (const course of courses) {
    for (const [index, chapter] of course.chapters.entries()) {
      const key = String(course.course).padStart(2, '0') + '-' + String(index + 1).padStart(2, '0');
      keys.add(key);
      assert.equal(chapter.anchor, '#lesson-' + (index + 1));
      assert.ok(chapter.images.length > 0, key);
      assert.equal(new Set(chapter.images).size, chapter.images.length, key);
      assert.deepEqual(chapter.images, placements[key], key);
      if (Number(course.course) === 1) assert.ok(chapter.images.every(id => !id.startsWith('sem_a_1_')), key);
    }
  }
  assert.deepEqual(keys, new Set(Object.keys(placements)));
  assert.ok(placements['01-02'].includes('spine'));
  assert.ok(placements['01-08'].includes('brain_medial'));
});
