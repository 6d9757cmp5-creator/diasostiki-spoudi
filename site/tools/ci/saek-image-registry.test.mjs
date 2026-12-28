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

test('SAEK captions and term pairs retain separate public correction addresses', () => {
  // Review existing receipt mappings before accepting a new placement snapshot.
  // Never reuse a retired slot for a different illustration.
  const snapshot = createHash('sha256').update(JSON.stringify(Object.entries(placements).sort())).digest('hex');
  assert.equal(snapshot, 'b952ab51874ce92fba6fe3203210473741b7c008307667856d27373677a49324');
  const seen = new Set();
  for (const {course, chapters} of courses) {
    const code = String(course).padStart(2, '0');
    const page = readFileSync(new URL('pages/source/saek/saek-course-' + code + '.html', root), 'utf8');
    const parts = page.split(/<details[^>]+id="lesson-\d+"/).slice(1);
    assert.equal(parts.length, chapters.length);
    for (const [i, chapter] of chapters.entries()) {
      const pairs = Array.from(parts[i].matchAll(/data-term-point="(\d+)"><dt lang="en">/g), m => Number(m[1]));
      assert.equal(pairs.length, parts[i].match(/<dt lang="en">/g)?.length || 0);
      assert.deepEqual(pairs.sort(), ['06','11'].includes(code) ? [191,192,193] : []);
      assert.ok(chapter.images.length <= 10);
      const positions = placements[code + '-' + String(i + 1).padStart(2, '0')];
      const captions = chapter.images.map(id => 181 + positions.indexOf(id));
      assert.ok(captions.every(p => p > 180 && p <= 190));
      for (const point of [...pairs, ...captions]) {
        const key = [code, i + 1, point].join('/');
        assert.ok(!seen.has(key), key);
        seen.add(key);
      }
    }
  }
  assert.equal(seen.size, 517);
});

test('gallery links and reports follow the published chapter placement, even after filtering', async () => {
  const {galleryMaterial} = await import('../../app/exams/saek-gallery-visit.mjs');
  const {galleryReportPage} = await import('../../services/report/report.mjs');
  const {projectReport} = await import('../../services/report/report-fields.mjs');
  const seen = new Set();
  for (const [key, ids] of Object.entries(placements)) {
    const [imageCourse, number] = key.split('-');
    const lesson = Number(number);
    for (const asset of [...ids].reverse()) {
      const {point, href} = galleryMaterial(placements, imageCourse, lesson, asset);
      assert.equal(point,181 + ids.indexOf(asset));
      const page = galleryReportPage('/diasostiki-spoudi/saek-images.html',{imageCourse, lesson, paragraph:point});
      assert.equal(page,'saek-course-' + imageCourse + '.html');
      assert.equal(href,page + '?review=material-' + point + '#lesson-' + lesson);
      const report = projectReport({page, lesson, paragraph:point, category:'content'});
      assert.ok(report.body.includes(href));
      seen.add(href);
    }
  }
  assert.equal(seen.size,454);
  assert.deepEqual(galleryMaterial(placements, '01', 1, 'missing'), {point:null, href:'saek-course-01.html#lesson-1'});
  const valid = {imageCourse:'11', lesson:2, paragraph:181};
  for (const change of [{imageCourse:'21'},{imageCourse:['11']},{imageCourse:'11?query'},{lesson:0},
    {lesson:2.1},{paragraph:180},{paragraph:191},{paragraph:'181'}]) {
    assert.equal(galleryReportPage('saek-images.html',{...valid,...change}),'');
  }
  assert.equal(galleryReportPage('theory.html',valid),'');
});
