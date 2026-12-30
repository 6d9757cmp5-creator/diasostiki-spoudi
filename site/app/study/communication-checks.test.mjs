import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';

for (const [course, count] of [['01', 14], ['02', 13], ['03', 10], ['04', 10], ['05', 14], ['06', 10], ['07', 11], ['08', 11], ['09', 11], ['10', 17], ['11', 11], ['12', 12], ['13', 11], ['14', 14], ['15', 13], ['16', 13], ['17', 13], ['18', 13], ['19', 13], ['20', 13]]) {
  const page = 'saek-course-' + course + '.html';
  const file = new URL('../../pages/source/saek/' + page, import.meta.url);
  const source = readFileSync(existsSync(file) ? file : new URL('../../' + page, import.meta.url), 'utf8');
  const chapters = source.split(/id="lesson-\d+"/).slice(1);
  test('SAEK ' + course + ' has three exercise levels per chapter', () => {
    assert.equal(chapters.length, count);
    assert.match(source, /href="styles\/saek-reader\.css(?:\?[^"]*)?"/);
    const names = new Set();
    const figureIds = new Set();
    const englishCourse = ['06', '11'].includes(course);
    for (const [index, chapter] of chapters.entries()) {
      const coronaryExample = course === '10' && index === 6;
      assert.equal(chapter.match(/<figure class="ls-concept">/g)?.length, 1);
      const figure = chapter.split('<figure class="ls-concept">')[1].split('</figure>')[0];
      const refs = figure.match(/<svg [^>]+role="img"[^>]+aria-labelledby="([^"]+)"[^>]*>/);
      assert.ok(refs);
      const labels = [...figure.matchAll(/<(title|desc) id="([^"]+)">([^<]+)</g)];
      for (const [, , text] of labels) {
        assert.doesNotMatch(text, /#[0-9a-f]{6}\b/i, 'Accessible figure labels must contain words, not color codes');
      }
      assert.deepEqual(labels.map(m => m[1]), coronaryExample ? ['title'] : ['title', 'desc']);
      assert.deepEqual(labels.map(m => m[2]), refs[1].split(' '));
      for (const [, , id, label] of labels) {
        assert.ok(!figureIds.has(id), id);
        figureIds.add(id);
        assert.ok(label.trim());
        assert.doesNotMatch(label, /[.;!?]\./, 'Read each sentence ending once');
      }
      assert.match(chapter, /class="reader-paragraph\b/);
      assert.match(chapter, /<details class="lesson-more"(?: id="deep-\d+")?>/);
      assert.equal(chapter.match(/class="(?:ls-acs-case|study-dialogue)"/g)?.length, 1);
      if (course === '07') {
        assert.match(chapter, /<h3 class="ls-focus">[^<]+;<\/h3><p class="reader-paragraph">/);
        assert.match(chapter, /<\/figure><div class="ls-acs-case"><p>[^<]+<\/p><details><summary>Δες το σκεπτικό<\/summary><p>[^<]+<\/p>/);
      }
      if (englishCourse) {
        assert.match(figure, /<text lang="en"/);
        assert.match(figure, /<text [^>]+>[^<]*[Α-ω]/);
        assert.equal(chapter.match(/class="study-pair" lang="en"/g)?.length, 1);
        assert.equal(chapter.match(/<dt lang="en">/g)?.length, 3);
        assert.equal(chapter.match(/class="study-terms"/g)?.length, 1);
        assert.equal(chapter.match(/class="study-meaning"/g)?.length, 1);
      }
      if (coronaryExample) assert.match(chapter, /class="ls-acs-quiz"[\s\S]*class="check-question"[\s\S]*class="check-answer"/);
      else assert.match(chapter, /class="check-question"[\s\S]*class="check-answer"[\s\S]*class="ls-acs-quiz"/);
      const groups = chapter.split('class="ls-acs-quiz">')[1].split('</div>')[0].split('<h3>').slice(1);
      assert.deepEqual(groups.slice(0, 3).map(g => g.split('</h3>')[0]), ['Θυμάμαι', 'Εξηγώ', 'Εφαρμόζω']);
      if (!englishCourse) assert.match(coronaryExample ? chapter : groups[3], /href="https:\/\//);
      for (const group of groups.slice(0, 3)) {
        const checks = group.split('<details class="ls-check">').slice(1);
        assert.equal(checks.length, 2);
        for (const item of checks) {
          const choices = [...item.matchAll(/type="radio" name="([^"]+)"/g)];
          assert.equal(choices.length, coronaryExample ? 3 : 2);
          const name = choices[0][1];
          assert.ok(choices.every(choice => choice[1] === name));
          assert.ok(!names.has(name), name);
          names.add(name);
          assert.equal(item.match(/<strong>Σωστά\.<\/strong>/g)?.length, 1);
          const plain = item.replaceAll('<span lang="en">', '').replaceAll('</span>', '');
          assert.equal(plain.match(/<\/label><p class="ls-reason"(?: data-retry)? aria-live="polite"><strong>[^<]+<\/strong> [^<]+<\/p>/g)?.length, choices.length);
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

test('every SAEK exam link has a unique source question with a revealable answer', () => {
  const local = new URL('../../content/saek/exam-bank.json', import.meta.url);
  const bank = JSON.parse(readFileSync(existsSync(local) ? local : new URL('../../saek-exams-bank.json', import.meta.url), 'utf8'));
  const pages = new Map();
  const links = new Set();
  for (const q of bank.items) {
    const page = 'saek-course-' + q.courseId + '.html';
    assert.equal(q.href, page + '#lesson-' + q.chapter);
    assert.ok(!links.has(q.href));
    links.add(q.href);
    if (!pages.has(page)) {
      const file = new URL('../../pages/source/saek/' + page, import.meta.url);
      pages.set(page, readFileSync(existsSync(file) ? file : new URL('../../' + page, import.meta.url), 'utf8'));
    }
    const chapter = pages.get(page).split('id="lesson-' + q.chapter + '"')[1].split('id="lesson-')[0];
    const exercise = chapter.split('<details class="knowledge-check">')[1];
    assert.equal(exercise.match(/class="check-question"/g)?.length, 1, q.id);
    assert.equal(exercise.match(/class="check-answer"/g)?.length, 1, q.id);
    assert.match(exercise, /class="check-question"[\s\S]*?<details[^>]*><summary>[\s\S]*?class="check-answer"/, q.id);
  }
  assert.ok(links.size >= 247);
});

test('English lessons explain vocabulary before optional details and include it in search', () => {
  const root = new URL('../../', import.meta.url);
  for (const [course, semester] of [['06', 'a'], ['11', 'b']]) {
    const source = readFileSync(new URL('pages/source/saek/saek-course-' + course + '.html', root), 'utf8');
    const index = JSON.parse(readFileSync(new URL('content/search/saek-semester-' + semester + '-index.json', root), 'utf8'));
    for (const [i,chapter] of source.split(/id="lesson-\d+"/).slice(1).entries()) {
      if (course === '06' && i === 5) continue;
      const core = chapter.split('class="ls-acs-core"')[1].split('<dl class="study-terms"')[0];
      const text = core.split('<p class="study-language">')[1].split('</p>')[0];
      assert.match(text, /<span lang="en">/);
      const entry = index.items.find(item => item.courseId === course && item.chapter === i + 1);
      const plain = text.replaceAll(/<[^>]+>/g,' ').replaceAll(/\s+/g,' ').trim();
      assert.ok(entry.searchText.includes(plain), course + '/' + (i + 1));
      if (course === '11' && i === 7) {
        for (const part of ['situation', 'background', 'assessment', 'recommendation']) assert.ok(plain.includes(part));
      }
    }
  }
});

test('Dispatch concepts precede the exercises and match the right search entry', () => {
  const root = new URL('../../', import.meta.url);
  const source = readFileSync(new URL('pages/source/saek/saek-course-08.html', root), 'utf8');
  const index = JSON.parse(readFileSync(new URL('content/search/saek-semester-b-index.json', root), 'utf8'));
  const chapters = source.split(/id="lesson-\d+"/).slice(1);
  for (let n=1; n<=chapters.length; n++) {
    // The new paragraph must follow the numbered case and its answer to preserve saved notes.
    const caseBlock = chapters[n-1].split('class="ls-acs-case">')[1].split('</div>')[0];
    const text = caseBlock.split('</details><p class="study-communication">')[1].split('</p>')[0];
    const entry = index.items.find(item => item.courseId === '08' && item.chapter === n);
    assert.ok(text && entry.searchText.includes(text), String(n));
  }
});
