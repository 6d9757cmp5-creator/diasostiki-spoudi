import { readFileSync } from 'node:fs';
import { reviews, changes, latestGuidance, needsComparison, reviewStatus } from '../../app/study/chapter-review.mjs';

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
  const record = reviews[key] || changes[key];
  const status = reviewStatus(record, now, latest);
  const scope = !status ? 'Χωρίς έλεγχο' : !reviews[key] ? 'Μόνο σημείο' :
    record.bibliographyOnly ? 'Μόνο βιβλιογραφία' : 'Κεφάλαιο';
  const uncheckedGuidance = needsComparison(status, latest, now);
  const action = uncheckedGuidance ? 'Αντιπαραβολή οδηγίας με κεφάλαιο' : status?.newer ? 'Νεότερη οδηγία' : status?.due ? 'Επανέλεγχος' :
    !reviews[key] || !status ? 'Έλεγχος κεφαλαίου' : record.bibliographyOnly ? 'Κλινική επιμέλεια' : 'Προγραμματισμένο';
  return { key, title: chapter.chapterTitle, scope, action, checked: status ? record.checkedAt : null,
    next: status?.next.toISOString().slice(0, 10), urgent: uncheckedGuidance || Boolean(status?.due), latestGuidance: latest || null, related };
});
const linked = new Set(links.map(link => link.post));
const unlinked = posts.filter(post => !linked.has(post.id)).map(({ id, title, kind, publishedAt }) =>
  ({ id, title, kind, publishedAt }));
console.log(JSON.stringify({ asOf: now.toISOString(), chapters: rows.sort((a,b) => Number(b.urgent) - Number(a.urgent)), unlinked }, null, 2));
