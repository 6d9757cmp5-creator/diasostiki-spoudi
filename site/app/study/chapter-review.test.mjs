import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPageRoutes } from '../../tools/ci/page-layout.mjs';
import assert from 'node:assert/strict';
import { changes, chapterReview, latestGuidance, needsComparison, newsLabel, reviewStatus, reviews } from './chapter-review.mjs';

test('the 10/7 source record stays distinct from a clinical review', () => {
  const record = reviews['10:7'];
  assert.equal(record.bibliographyOnly, true);
  const root = new URL('../../', import.meta.url);
  const index = JSON.parse(readFileSync(new URL('content/search/saek-semester-b-index.json', root), 'utf8'));
  const entry = index.items.find(item => item.courseId === '10' && item.chapter === 7);
  const page = readFileSync(new URL('pages/source/saek/saek-course-10.html', root), 'utf8');
  const date = record.checkedAt.split('-').reverse().join('/');
  for (const text of [entry.searchText, page.split('id="lesson-7"')[1].split('id="lesson-8"')[0]]) {
    assert.ok(text.includes('Βιβλιογραφικός έλεγχος στις ' + date));
    assert.ok(text.includes('Εκκρεμεί κλινική επιμέλεια.'));
  }
  const next = reviewStatus(record, new Date('2026-12-23T12:00:00Z')).next;
  assert.equal(next.toISOString().slice(0, 10), '2027-12-23');
  assert.ok(reviewStatus(record, next).due);
});

test('a change to an individual BLS point does not complete a chapter review', () => {
  const evidence = readFileSync(new URL('../../docs/saek-source-review.md', import.meta.url), 'utf8');
  for (const key of ['16:7', '17:2', '17:8', '17:9']) {
    const point = changes[key];
    assert.ok(evidence.includes('## ' + key.replace(':','/') + ' ·'));
    assert.ok(point.change && evidence.includes(point.source));
    assert.equal(reviews[key], undefined);
    const before = new Date('2027-06-22T23:59:59Z');
    assert.equal(reviewStatus(point, before).due, false);
    assert.equal(reviewStatus(point, new Date('2027-06-23')).due, true);
    assert.equal(reviewStatus(point, before, '2027-01-02').newer, true);
  }
});

const now = new Date('2026-03-01T10:00:00Z');
const checked = { checkedAt: '2025-08-31' };
test('only a full chapter review clears the first comparison with effective guidance', () => {
  const day = '2025-03-04';
  for (const [record, point, scope] of [
    [undefined, undefined, 'Χωρίς έλεγχο'],
    [undefined, checked, 'Μόνο σημείο'],
    [{ ...checked, bibliographyOnly: true }, undefined, 'Μόνο βιβλιογραφία']
  ]) {
    const review = chapterReview(record, point, day, now);
    assert.equal(review.scope, scope);
    assert.equal(review.comparison, true);
    assert.ok(!review.status?.newer);
    for (const date of ['', '2026-02-29', '2026-03-02']) {
      assert.equal(chapterReview(record, point, date, now).comparison, false);
    }
  }
  const full = chapterReview(checked, undefined, day, now);
  assert.equal(full.scope, 'Κεφάλαιο');
  assert.equal(full.comparison, false);
  assert.equal(full.status.due, false);
});

test('a later guideline triggers recheck without promoting a partial review', () => {
  const update = '2026-02-20';
  const partial = chapterReview(undefined, checked, update, now);
  assert.equal(partial.status.newer, true);
  assert.equal(partial.comparison, true);
  assert.equal(partial.scope, 'Μόνο σημείο');
  const full = chapterReview(checked, { checkedAt: '2026-02-24' }, update, now);
  assert.equal(full.status.newer, true);
  assert.equal(full.status.due, true);
  assert.equal(full.comparison, false);
});

test('no review is inferred from missing, impossible or future dates', () => {
  for (const checkedAt of [undefined, '2026-02-29', '2027-01-01', '2025-01']) {
    assert.equal(reviewStatus({ checkedAt }, now), null);
  }
});
test('review windows clamp to month end', () => {
  for (const topic of ['medication', 'resuscitation']) {
    const status = reviewStatus({ ...checked, topic }, now);
    assert.equal(status.next.toISOString().slice(0, 10), '2026-02-28');
    assert.equal(status.due, true);
  }
  assert.equal(reviewStatus(checked, now).due, false);
  assert.equal(reviewStatus({ checkedAt: '2024-02-29' }, now).next.toISOString().slice(0, 10), '2025-02-28');
});
test('the latest effective guidance survives reordering and excludes drafts and future dates', () => {
  const today = new Date('2026-03-01T00:00:00Z');
  const items = ['2026-03-01', '2025-11-30', '2026-03-02', '2026-02-30']
    .map(effectiveAt => ({ status: 'guidance', effectiveAt }));
  const draft = { status: 'draft', effectiveAt: '2026-03-01' };
  assert.equal(latestGuidance(items, today), '2026-03-01');
  assert.equal(latestGuidance(items.reverse(), today), '2026-03-01');
  assert.equal(latestGuidance([draft, ...items.slice(0, 2)], today), '');
  assert.equal(latestGuidance([draft, { status: 'guidance', effectiveAt: '2026-02-30' }], new Date('2026-05-01')), '');
});

test('new guidance triggers immediate review, drafts remain distinct', () => {
  const update = reviewStatus(checked, now, '2026-02-02');
  assert.equal(update.due, true);
  assert.equal(newsLabel({ status: 'guidance' }, update), 'Υπάρχει νεότερη οδηγία');
  assert.equal(newsLabel({ status: 'draft' }, update), 'Σχέδιο σε διαβούλευση');
  for (const day of ['2025-01-01', '2027-01-01', undefined]) {
    assert.equal(newsLabel({ status: 'guidance' }, reviewStatus(checked, now, day)), 'Σχετική ενημέρωση');
  }
});

test('each news item leads back to an existing chapter and guidance has a publication date', () => {
  const root = new URL('../../', import.meta.url);
  const read = name => JSON.parse(readFileSync(new URL('content/enimerosi/' + name + '.json', root), 'utf8'));
  const { links } = read('chapter-links');
  const posts = new Map(read('posts').posts.map(post => [post.id, post]));
  const pages = new Map(readPageRoutes(fileURLToPath(root)).map(route => [route.publicPath, route.bytes]));
  assert.equal(new Set(links.map(item => item.post)).size, links.length);
  for (const item of links) {
    assert.ok(posts.has(item.post), item.post);
    const page = 'saek-course-' + String(item.course).padStart(2, '0') + '.html';
    const html = pages.get(page)?.toString('utf8') ?? readFileSync(new URL(page, root), 'utf8');
    const chapter = html.split('id="lesson-' + item.lesson + '"')[1]?.split('</summary>')[0];
    assert.ok(chapter?.includes(item.chapter), item.post);
    if (item.status === 'guidance') {
      const status = reviewStatus({checkedAt:'2000-01-01'}, new Date('2100-01-01'), item.effectiveAt);
      assert.equal(status.newer, true, item.post);
      assert.equal(reviewStatus(undefined, now, item.effectiveAt), null);
    }
  }
});

for (const [course, semester, count] of [
  ['13','c',11], ['14','c',14], ['15','c',13], ['16','c',13],
  ['17','d',13], ['18','d',13], ['19','d',13], ['20','d',13]
]) {
  test('SAEK ' + course + ' has distinct examples and tasks mirrored in search', () => {
    const root = new URL('../../', import.meta.url);
    const page = readFileSync(new URL('pages/source/saek/saek-course-' + course + '.html', root), 'utf8');
    const index = JSON.parse(readFileSync(new URL('content/search/saek-semester-' + semester + '-index.json', root), 'utf8'));
    assert.doesNotMatch(page, /το σημείο εφαρμογής είναι|Σενάριο κεφαλαίου:/);
    assert.equal(page.split('class="specific-study-case"').length - 1, count);
    const samples = new Set(), tasks = new Set();
    for (let i=1; i<=count; i++) {
      const lesson = page.split('id="lesson-' + i + '"')[1].split('id="lesson-')[0];
      const entry = index.items.find(item => item.courseId === course && item.chapter === i);
      const example = lesson.split('<p class="specific-study-case">')[1].split('</p>')[0];
      const task = lesson.split('<strong>Στην πράξη</strong><br> ')[1].split('</p>')[0].replaceAll(/<[^>]+>/g,'');
      assert.ok(entry.searchText.includes(example) && entry.searchText.includes(task), String(i));
      assert.equal(lesson.split('class="ls-check"').length-1, 6);
      samples.add(example);
      assert.ok(task.includes('Πρόκειται για εκπαιδευτική άσκηση'));
      tasks.add(task.split('Τι να προσέξεις')[0].trim());
    }
    assert.equal(samples.size, count);
    assert.equal(tasks.size, count);
  });
}

test('Semester B takeaways are unique and searchable in the corresponding chapter', () => {
  const root = new URL('../../', import.meta.url);
  const index = JSON.parse(readFileSync(new URL('content/search/saek-semester-b-index.json', root), 'utf8'));
  const seen = new Set(), openings = new Set();
  for (const [course,count] of [['08',11],['09',11],['10',17],['11',11],['12',12]]) {
    const page = readFileSync(new URL('pages/source/saek/saek-course-' + course + '.html', root), 'utf8');
    assert.doesNotMatch(page, /Η σωστή απάντηση απαιτεί να εξηγήσεις/);
    const chapters = page.split(/id="lesson-\d+"/).slice(1);
    assert.equal(chapters.length,count);
    for (const [i,chapter] of chapters.entries()) {
      if (course === '10' && i === 6) continue;
      const text = chapter.split('<h3>Εκπαιδευτικό συμπέρασμα</h3><p>')[1].split('</p>')[0].replaceAll(/<[^>]+>/g,'');
      const entry = index.items.find(item => item.courseId === course && item.chapter === i + 1);
      assert.ok(text && entry.searchText.includes(text), course + '/' + (i + 1));
      const example = chapter.split('<p class="specific-study-case">')[1].split('</p>')[0];
      const plain = example.replaceAll(/<[^>]+>/g,'');
      assert.doesNotMatch(plain, /Σε υποθετικό περιστατικό που σχετίζεται/);
      assert.ok(entry.searchText.includes(plain), course + '/' + (i + 1));
      if (course === '11') assert.match(example, /<span lang="en">/);
      openings.add(plain.slice(0, 40));
      seen.add(text);
    }
  }
  assert.equal(openings.size,61);
  assert.equal(seen.size,61);
});

test('an unchecked chapter with effective guidance needs comparison without claiming a review', () => {
  const today = new Date('2026-03-01T00:00:00Z');
  const current = { status: 'guidance', effectiveAt: '2026-03-01' };
  const missing = reviewStatus(undefined, today, current.effectiveAt);
  assert.equal(missing, null);
  assert.equal(needsComparison(missing, latestGuidance([current], today), today), true);
  assert.equal(needsComparison(reviewStatus(checked, today), current.effectiveAt, today), false);
  assert.equal(needsComparison(missing, latestGuidance([{ ...current, status: 'draft' }], today), today), false);
  for (const date of ['2026-03-02', '2026-02-29', '', undefined]) {
    assert.equal(needsComparison(missing, date, today), false);
  }
});
