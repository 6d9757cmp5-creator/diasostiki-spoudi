import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// PDF page numbers include the cover. The visible printed number is one lower.
const semesters = [[25,26,27,28,29,30],[30,31,32,33,34,34],[35,36,37,38],[38,39,40,41]];
const parts = ['Α','Β','Γ','Δ','Ε','ΣΤ'];

test('every SAEK chapter cites its own curriculum section and page', () => {
  let course = 0, chapters = 0, archived = 0;
  semesters.forEach((pages, semester) => pages.forEach((page, index) => {
    const num = String(++course).padStart(2,'0');
    const html = readFileSync(new URL('../../pages/source/saek/saek-course-' + num + '.html', import.meta.url), 'utf8');
    const lessons = html.split(/id="lesson-\d+"/).slice(1);
    assert.ok(lessons.length, num);
    const panel = html.split('class="panel course-sources">')[1];
    const primary = panel.match(/href="([^"]+)"/)[1];
    for (const lesson of lessons) {
      const note = lesson.match(/<p class="small muted chapter-source-note">(.*?)<\/p>/s)?.[1];
      assert.ok(note, num);
      const urls = Array.from(note.matchAll(/href="([^"]+)"/g), m => new URL(m[1]));
      const guide = urls[0];
      assert.equal(primary, guide.href);
      assert.equal(guide.origin, 'https://www.ekab.gr');
      assert.ok(guide.pathname.startsWith('/files/2024/10/'));
      assert.ok(guide.pathname.endsWith('7.10.2024.pdf'));
      assert.equal(guide.hash, '#page=' + page);
      assert.ok(note.includes('2.' + (semester + 1) + '.' + parts[index] + ' · σελ. ' + (page - 1)));
      if (semester === 3) {
        assert.equal(urls[1].href, 'https://www.ekab.gr/files/2019/09/77234.pdf');
        archived++;
      }
      chapters++;
    }
  }));
  assert.equal(chapters, 247);
  assert.equal(archived, 52);
});
