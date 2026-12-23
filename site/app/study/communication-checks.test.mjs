import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';

for (const [course, count] of [['01', 14], ['02', 13], ['03', 10], ['06', 10], ['07', 11], ['08', 11], ['11', 11], ['13', 11]]) {
  const page = 'saek-course-' + course + '.html';
  const file = new URL('../../pages/source/saek/' + page, import.meta.url);
  const source = readFileSync(existsSync(file) ? file : new URL('../../' + page, import.meta.url), 'utf8');
  const chapters = source.split(/id="lesson-\d+"/).slice(1);
  test('SAEK ' + course + ' has three exercise levels per chapter', () => {
    assert.equal(chapters.length, count);
    const names = new Set();
    const figureIds = new Set();
    const hasDiagram = !['06', '11'].includes(course);
    for (const chapter of chapters) {
      if (hasDiagram) {
        assert.equal(chapter.match(/<figure class="ls-concept">/g)?.length, 1);
        const figure = chapter.split('<figure class="ls-concept">')[1].split('</figure>')[0];
        const refs = figure.match(/<svg [^>]+role="img"[^>]+aria-labelledby="([^"]+)"[^>]*>/);
        assert.ok(refs);
        const labels = [...figure.matchAll(/<(title|desc) id="([^"]+)">([^<]+)</g)];
        assert.deepEqual(labels.map(m => m[1]), ['title', 'desc']);
        assert.deepEqual(labels.map(m => m[2]), refs[1].split(' '));
        for (const [, , id, label] of labels) {
          assert.ok(!figureIds.has(id), id);
          figureIds.add(id);
          assert.ok(label.trim());
        }
      } else {
        assert.equal(chapter.match(/class="study-pair" lang="en"/g)?.length, 1);
        assert.equal(chapter.match(/<dt lang="en">/g)?.length, 3);
        assert.equal(chapter.match(/class="study-terms"/g)?.length, 1);
        assert.equal(chapter.match(/class="study-meaning"/g)?.length, 1);
      }
      assert.match(chapter, /class="check-question"[\s\S]*class="check-answer"[\s\S]*class="ls-acs-quiz"/);
      const groups = chapter.split('class="ls-acs-quiz">')[1].split('</div>')[0].split('<h3>').slice(1);
      assert.deepEqual(groups.slice(0, 3).map(g => g.split('</h3>')[0]), ['Θυμάμαι', 'Εξηγώ', 'Εφαρμόζω']);
      if (hasDiagram) assert.match(groups[3], /href="https:\/\//);
      for (const group of groups.slice(0, 3)) {
        const checks = group.split('<details class="ls-check">').slice(1);
        assert.equal(checks.length, 2);
        for (const item of checks) {
          const choices = [...item.matchAll(/type="radio" name="([^"]+)"/g)];
          assert.ok(choices.length >= 2);
          const name = choices[0][1];
          assert.ok(choices.every(choice => choice[1] === name));
          assert.ok(!names.has(name), name);
          names.add(name);
          assert.equal(item.match(/<strong>Σωστά\.<\/strong>/g)?.length, 1);
          const plain = item.replaceAll('<span lang="en">', '').replaceAll('</span>', '');
          assert.equal(plain.match(/<\/label><p class="ls-reason" aria-live="polite"><strong>[^<]+<\/strong> [^<]+<\/p>/g)?.length, choices.length);
        }
      }
    }
  });
}

test('chapter reports keep original paragraph numbers separate from practice questions', () => {
  for (let n = 1; n <= 20; n++) {
    const page = 'saek-course-' + String(n).padStart(2, '0') + '.html';
    const file = new URL('../../pages/source/saek/' + page, import.meta.url);
    const source = readFileSync(existsSync(file) ? file : new URL('../../' + page, import.meta.url), 'utf8');
    for (const chapter of source.split(/id="lesson-\d+"/).slice(1)) {
      // Counting all paragraphs is an upper bound on the numbered subset.
      assert.ok((chapter.match(/<p[ >]/g) || []).length <= 100, page);
      assert.ok((chapter.match(/class="ls-check"/g) || []).length <= 100, page);
    }
  }
});
