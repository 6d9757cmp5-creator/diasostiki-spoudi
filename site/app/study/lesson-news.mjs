import { changes, reviews, reviewStatus, newsLabel, latestGuidance, needsComparison } from './chapter-review.mjs?v=3';

const date = new Intl.DateTimeFormat('el-GR', { dateStyle: 'long', timeZone: 'UTC' });
const base = new URL('../../', import.meta.url);

function information(body, record, point) {
  const note = document.createElement('details');
  note.className = 'ls-review';
  const label = document.createElement('summary');
  label.textContent = 'ⓘ Έλεγχος πηγών';
  const text = document.createElement('p');
  note.append(label, text);
  body.prepend(note);
  const pointStatus = reviewStatus(point);
  if (pointStatus) {
    label.textContent += ' · Άλλαξε';
    const line = document.createElement('p');
    line.textContent = point.change;
    const link = document.createElement('a');
    link.href = point.source;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = point.label || 'ERC 2025 · σελ. 2–4 (PDF)';
    label.after(line);
    note.append(link);
  }
  const caption = label.textContent;
  function paint(guidance) {
    const status = reviewStatus(record || point, new Date(), guidance);
    label.textContent = caption;
    if (needsComparison(status, guidance)) {
      label.textContent += ' · Σχετική οδηγία';
    } else if (status?.newer) {
      label.textContent += ' · Υπάρχει νεότερη οδηγία';
    } else if (status?.due) {
      label.textContent += ' · Χρειάζεται επανέλεγχος';
    }
    const reason = status?.newer ? ' Νεότερη οδηγία στις ' + date.format(new Date(guidance)) + '.' : '';
    if (!record && status && pointStatus) {
      text.textContent = 'Ελέγχθηκε μόνο αυτό το σημείο στις ' + date.format(status.checked) +
        ' με τη βοήθεια τεχνητής νοημοσύνης. Εκκρεμεί ο έλεγχος του κεφαλαίου. ' +
        (status.due ? 'Χρειάζεται επανέλεγχος του σημείου.' : 'Επανέλεγχος του σημείου έως ' + date.format(status.next) + '.') + reason;
      return status;
    }
    text.textContent = status
      ? 'Τελευταίος έλεγχος στις ' + date.format(status.checked) + '. ' +
        (status.due ? 'Χρειάζεται επανέλεγχος.' : 'Επανέλεγχος έως ' + date.format(status.next) + '.') + reason
      : 'Δεν έχει καταγραφεί ακόμη έλεγχος πηγών για αυτό το κεφάλαιο.';
    if (needsComparison(status, guidance)) {
      text.textContent += ' Σχετική οδηγία στις ' + date.format(new Date(guidance)) + '. Εκκρεμεί η αντιπαραβολή με το κεφάλαιο.';
    }
    if (status && record.bibliographyOnly) {
      text.textContent += ' Έγινε σύγκριση με τις πηγές με τη βοήθεια τεχνητής νοημοσύνης. Εκκρεμεί κλινική επιμέλεια.';
    }
    return status;
  }
  if (paint() && record?.change) {
    const change = document.createElement('p');
    change.textContent = 'Άλλαξε: ' + record.change;
    note.after(change);
  }
  return { note, paint, record: record || point };
}

function related(info, item, post) {
  const status = reviewStatus(info.record, new Date(), item.status === 'guidance' ? item.effectiveAt : '');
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
    const key = course + ':' + id;
    chapters.set(id, information(body, reviews[key], changes[key]));
  }
  const links = await (await fetch(new URL('content/enimerosi/chapter-links.json', base))).json();
  const matches = links.links.filter(item => item.course === course && chapters.has(item.lesson));
  if (!matches.length) return;
  // The guidance date comes from the curated index even when the feed is unavailable.
  for (const [id, info] of chapters) {
    const guidance = latestGuidance(matches.filter(item => item.lesson === id));
    if (guidance) info.paint(guidance);
  }
  const feed = await (await fetch(new URL('content/enimerosi/posts.json', base))).json();
  // Each box goes immediately after the note. Insert the most relevant one last.
  const now = new Date();
  const ordered = matches.map(item => ({ item, date: latestGuidance([item], now) }));
  ordered.sort((a, b) => a.date.localeCompare(b.date));
  for (const { item } of ordered) {
    const post = feed.posts.find(p => p.id === item.post);
    if (post) related(chapters.get(item.lesson), item, post);
  }
}

const match = /saek-course-(\d\d)\.html/.exec(location.pathname);
if (match) void setup(Number(match[1])).catch(() => { /* Chapter information remains available offline. */ });
