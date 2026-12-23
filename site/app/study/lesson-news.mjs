import { reviews, reviewStatus, newsLabel } from './chapter-review.mjs';

const date = new Intl.DateTimeFormat('el-GR', { dateStyle: 'long', timeZone: 'UTC' });
const base = new URL('../../', import.meta.url);

function information(body, record) {
  const note = document.createElement('details');
  note.className = 'ls-review';
  const label = document.createElement('summary');
  label.textContent = 'ⓘ Έλεγχος πηγών';
  const text = document.createElement('p');
  note.append(label, text);
  body.prepend(note);
  let latest;
  function paint(guidance) {
    const status = reviewStatus(record, new Date(), guidance);
    if (latest?.newer && !status?.newer) return status;
    latest = status;
    text.textContent = status
      ? 'Τελευταίος έλεγχος στις ' + date.format(status.checked) + '. ' +
        (status.due ? 'Χρειάζεται επανέλεγχος.' : 'Επανέλεγχος έως ' + date.format(status.next) + '.')
      : 'Δεν έχει καταγραφεί ακόμη έλεγχος πηγών για αυτό το κεφάλαιο.';
    if (status && record.bibliographyOnly) {
      text.textContent += ' Έγινε σύγκριση με τις πηγές με τη βοήθεια τεχνητής νοημοσύνης. Εκκρεμεί κλινική επιμέλεια.';
    }
    return status;
  }
  if (paint() && record.change) {
    const change = document.createElement('p');
    change.textContent = 'Άλλαξε: ' + record.change;
    note.after(change);
  }
  return { note, paint };
}

function related(info, item, post) {
  const status = info.paint(item.status === 'guidance' ? item.effectiveAt : '');
  const box = document.createElement('p');
  box.className = 'ls-news';
  const a = document.createElement('a');
  const url = new URL('index.html#enimerosi', base);
  url.searchParams.set('post', post.id);
  a.href = url.href;
  a.textContent = post.title;
  box.append(newsLabel(item, status) + ' · ', a);
  info.note.after(box);
}

async function setup(course) {
  const chapters = new Map();
  for (const lesson of document.querySelectorAll('details.reader-fold[id^="lesson-"]')) {
    const body = lesson.querySelector(':scope>.body');
    if (!body || body.querySelector('.ls-review')) continue;
    const id = Number(lesson.id.slice(7));
    chapters.set(id, information(body, reviews[course + ':' + id]));
  }
  const links = await (await fetch(new URL('content/enimerosi/chapter-links.json', base))).json();
  const matches = links.links.filter(item => item.course === course && chapters.has(item.lesson));
  if (!matches.length) return;
  const feed = await (await fetch(new URL('content/enimerosi/posts.json', base))).json();
  for (const item of matches) {
    const post = feed.posts.find(p => p.id === item.post);
    if (post) related(chapters.get(item.lesson), item, post);
  }
}

const match = /saek-course-(\d\d)\.html/.exec(location.pathname);
if (match) void setup(Number(match[1])).catch(() => { /* Chapter information remains available offline. */ });
