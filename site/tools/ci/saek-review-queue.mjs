import { readFileSync } from 'node:fs';
import { reviews, changes, latestGuidance, chapterReview } from '../../app/study/chapter-review.mjs';

function read(path) {
  return JSON.parse(readFileSync(new URL('../../content/' + path, import.meta.url), 'utf8'));
}

const chapters = [...'abcd'].flatMap(s => read('search/saek-semester-' + s + '-index.json').items);
const { posts } = read('enimerosi/posts.json');
const { links } = read('enimerosi/chapter-links.json');
const keyOf = chapter => Number(chapter.courseId) + ':' + chapter.chapter;
const keys = new Set(chapters.map(keyOf));
const ids = new Set(posts.map(post => post.id));
if (keys.size !== chapters.length || ids.size !== posts.length) throw Error('Duplicate chapter or post');
for (const key of [...Object.keys(reviews), ...Object.keys(changes)]) {
  if (!keys.has(key)) throw Error('Unknown chapter ' + key);
}
for (const link of links) {
  if (!keys.has(link.course + ':' + link.lesson) || !ids.has(link.post)) throw Error('Broken link ' + link.post);
  if (link.status === 'draft') continue;
  const date = new Date(link.effectiveAt + 'T00:00:00Z');
  if (link.status !== 'guidance' || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== link.effectiveAt) {
    throw Error('Check guidance date and status for ' + link.post);
  }
}

const now = new Date();
const rows = chapters.map(chapter => {
  const key = keyOf(chapter);
  const related = links.filter(link => link.course + ':' + link.lesson === key);
  const latest = latestGuidance(related, now);
  const { status, scope, comparison } = chapterReview(reviews[key], changes[key], latest, now);
  const action = status?.newer ? 'Νεότερη οδηγία' : comparison ? 'Αντιπαραβολή οδηγίας με κεφάλαιο' : status?.due ? 'Επανέλεγχος' :
    scope === 'Κεφάλαιο' ? 'Προγραμματισμένο' : scope === 'Μόνο βιβλιογραφία' ? 'Κλινική επιμέλεια' : 'Έλεγχος κεφαλαίου';
  return { key, title: chapter.chapterTitle, scope, action, checked: status?.checked.toISOString().slice(0, 10) ?? null,
    next: status?.next.toISOString().slice(0, 10), urgent: comparison || Boolean(status?.due), latestGuidance: latest || null, related };
});
const linked = new Set(links.map(link => link.post));
const unlinked = posts.filter(post => !linked.has(post.id)).map(({ id, title, kind, publishedAt }) =>
  ({ id, title, kind, publishedAt }));
console.log(JSON.stringify({ asOf: now.toISOString(), chapters: rows.sort((a,b) => Number(b.urgent) - Number(a.urgent)), unlinked }, null, 2));
