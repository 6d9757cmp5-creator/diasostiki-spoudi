import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';

const file = new URL('../../pages/source/saek/saek-course-07.html', import.meta.url);
const source = readFileSync(existsSync(file) ? file : new URL('../../saek-course-07.html', import.meta.url), 'utf8');
const chapters = source.split(/id="lesson-\d+"/).slice(1);
test('SAEK communication has one illustrated exercise per chapter', () => {
  assert.equal(chapters.length, 11);
  const names = new Set();
  for (const chapter of chapters) {
    assert.equal(chapter.match(/<figure class="ls-concept">/g)?.length, 1);
    assert.match(chapter, /<svg [^>]+role="img"[^>]+aria-labelledby="[^"]+"[^>]*>[\s\S]*?<desc /);
    assert.match(chapter, /class="check-question"[\s\S]*class="check-answer"[\s\S]*class="ls-acs-quiz"/);
    const groups = chapter.split('class="ls-acs-quiz">')[1].split('</div>')[0].split('<h3>').slice(1);
    assert.deepEqual(groups.slice(0, 3).map(g => g.split('</h3>')[0]), ['Θυμάμαι', 'Εξηγώ', 'Εφαρμόζω']);
    assert.match(groups[3], /href="https:\/\//);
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
        assert.equal(item.match(/<\/label><p class="ls-reason" aria-live="polite"><strong>[^<]+<\/strong> [^<]+<\/p>/g)?.length, choices.length);
      }
    }
  }
});
