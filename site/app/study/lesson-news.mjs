import { changes, reviews, reviewStatus, newsLabel, latestGuidance, chapterReview } from './chapter-review.mjs?v=4';

const date = new Intl.DateTimeFormat('el-GR', { dateStyle: 'long', timeZone: 'UTC' });
const base = new URL('../../', import.meta.url);

// Keep the sources in their authored chapter in the HTML. Move only citation
// nodes into the course bibliography, never a question, illustration or answer.
function collectReferences(body, note) {
  for (const heading of body.querySelectorAll('.ls-acs-quiz h3')) {
    if (heading.textContent.trim() !== 'Πηγές για την άσκηση') continue;
    const refs = [heading];
    let row = heading.nextElementSibling;
    while (row?.matches('p') && row.querySelector(':scope > a[href]')) {
      refs.push(row);
      row = row.nextElementSibling;
    }
    if (refs.length > 1) note.append(...refs);
  }
  // Keep the names and telephone number in the prose. The source URL is
  // available from the active chapter, even when it also supports a quiz item.
  for (const link of body.querySelectorAll('a[data-chapter-reference]')) {
    const caption = link.closest('figcaption');
    link.replaceWith(caption ? '' : link.textContent);
    const row = document.createElement('p');
    if (caption) row.append('Σχήμα · ');
    row.append(link);
    const heading = note.querySelector('h3:not(:first-child)');
    if (heading) heading.before(row);
    else note.append(row);
  }
  const details = body.querySelector('.lesson-info');
  if (!details) return;
  for (const link of body.querySelectorAll('.ls-concept figcaption a[aria-label^="Πηγή για"]')) {
    const before = link.previousSibling;
    if (before?.nodeType === Node.TEXT_NODE) before.textContent = before.textContent.replace(/\s*·\s*$/, '');
    const row = document.createElement('p');
    const caption = link.closest('figcaption');
    link.remove();
    row.append(caption.textContent.trim() + ' · ', link);
    note.append(row);
  }
  note.append(...details.querySelectorAll(':scope > p, :scope > ul'));
  if (!details.querySelector(':scope > :not(summary)')) details.remove();
}

// Keep each printed page, article and exercise label with its original
// link. The same document can be cited for different points in a chapter.
function attachChapterNotes(panel, note, id) {
  const group = panel.querySelector('[data-course-notes="' + id + '"]');
  if (!group) return;
  const heading = group.querySelector('h3');
  heading.textContent = 'Πηγές κεφαλαίου';
  const programme = group.querySelector('.chapter-source-note');
  if (programme) heading.after(programme);
  const firstQuiz = note.querySelector('h3:not(:first-child)');
  if (firstQuiz) firstQuiz.before(group);
  else note.append(group);
}

function sourcePanel(lesson, body, id) {
  const panel = document.querySelector('.course-sources .compact-sources-body');
  const note = document.createElement(panel ? 'div' : 'details');
  note.className = 'ls-review';
  note.dataset.chapter = id;
  const label = document.createElement(panel ? 'h3' : 'summary');
  const text = document.createElement('p');
  note.append(label, text);
  if (panel) {
    panel.prepend(note);
    const sync = () => { note.hidden = !lesson.open; };
    lesson.addEventListener('toggle', sync);
    sync();
  } else {
    body.append(note);
  }
  collectReferences(body, note);
  label.textContent = 'Κεφάλαιο ' + id + ' · Έλεγχος πηγών';
  return { note, label, text };
}

function updateNotice(label, caption, notice, status, comparison, change) {
  label.textContent = caption;
  if (status?.newer) {
    label.textContent += ' · Υπάρχει νεότερη οδηγία';
  } else if (comparison) {
    label.textContent += ' · Σχετική οδηγία';
  } else if (status?.due) {
    label.textContent += ' · Χρειάζεται επανέλεγχος';
  }
  const messages = [];
  if (change && status) messages.push('Άλλαξε · ' + change);
  if (status?.newer) messages.push('Υπάρχει νεότερη οδηγία.');
  else if (comparison) messages.push('Σχετική οδηγία · Εκκρεμεί πλήρης έλεγχος του κεφαλαίου.');
  if (status?.due && !status.newer) messages.push('Χρειάζεται επανέλεγχος.');
  notice.textContent = messages.join(' ');
  notice.hidden = !messages.length;
}

function reviewText(record, status, reason, bibliography) {
  if (!status) return 'Δεν έχει καταγραφεί ακόμη έλεγχος πηγών για αυτό το κεφάλαιο.' + reason;
  const next = (status.due ? 'Χρειάζεται επανέλεγχος.' : 'Επανέλεγχος έως ' + date.format(status.next) + '.') + reason;
  // The authored paragraph already states the date, method and review limits.
  if (record?.bibliographyOnly && bibliography) return next;
  return 'Τελευταίος έλεγχος στις ' + date.format(status.checked) + '. ' + next +
    (record?.bibliographyOnly ? ' Εκκρεμεί κλινική επιμέλεια.' : '');
}

function information(lesson, body, id, record, point) {
  const { note, label, text } = sourcePanel(lesson, body, id);
  // Notices and news stay at the start of the lesson, including offline.
  const notice = document.createElement('p');
  notice.className = 'ls-change';
  notice.hidden = true;
  body.prepend(notice);
  const pointStatus = reviewStatus(point);
  if (pointStatus) {
    label.textContent += ' · Άλλαξε';
    const link = document.createElement('a');
    link.href = point.source;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = point.label || 'ERC 2025 · σελ. 2–4 (PDF)';
    text.after(link);
  }
  const panel = note.closest('.compact-sources-body');
  if (panel) attachChapterNotes(panel, note, id);
  const caption = label.textContent;
  const change = point?.change || record?.change;
  const bibliography = note.querySelector('.lesson-bibliography');
  if (bibliography) text.before(bibliography);
  function paint(guidance) {
    const { status, comparison, scope } = chapterReview(record, point, guidance);
    updateNotice(label, caption, notice, status, comparison, change);
    let reason = '';
    if (status?.newer || comparison) {
      reason = (status?.newer ? ' Νεότερη' : ' Σχετική') + ' οδηγία στις ' + date.format(new Date(guidance)) + '.';
      if (comparison) reason += ' Εκκρεμεί η αντιπαραβολή με το κεφάλαιο.';
    }
    if (scope === 'Μόνο σημείο') {
      text.textContent = 'Ελέγχθηκε μόνο αυτό το σημείο στις ' + date.format(status.checked) +
        ' με τη βοήθεια τεχνητής νοημοσύνης. Εκκρεμεί ο έλεγχος του κεφαλαίου. ' +
        (status.due ? 'Χρειάζεται επανέλεγχος του σημείου.' : 'Επανέλεγχος του σημείου έως ' + date.format(status.next) + '.') + reason;
      return status;
    }
    text.textContent = reviewText(record, status, reason, bibliography);
    return status;
  }
  paint();
  return { notice, paint, record: record || point };
}

function related(info, item, post) {
  const status = reviewStatus(info.record, new Date(), item.status === 'guidance' ? item.effectiveAt : '');
  const box = document.createElement('p');
  box.className = 'ls-news';
  box.dataset.relatedPost = post.id;
  const a = document.createElement('a');
  const url = new URL('index.html#enimerosi', base);
  url.searchParams.set('post', post.id);
  a.href = url.href;
  a.textContent = post.title;
  box.append(newsLabel(item, status) + ' · ', a);
  info.notice.after(box);
}

async function setup(course) {
  const chapters = new Map();
  for (const lesson of document.querySelectorAll('details.reader-fold[id^="lesson-"]')) {
    const body = lesson.querySelector(':scope>.body');
    if (!body || body.querySelector('.ls-change')) continue;
    const id = Number(lesson.id.slice(7));
    const key = course + ':' + id;
    chapters.set(id, information(lesson, body, id, reviews[key], changes[key]));
  }
  // A programme guide is shared by the course, including the printed and
  // PDF page numbers. Keep the general link available with no lesson open.
  const panel = document.querySelector('.course-sources .compact-sources-body');
  const guide = panel?.querySelector(':scope > a[href]');
  if (guide) {
    const syncGuide = () => {
      guide.hidden = [...panel.querySelectorAll('.ls-review:not([hidden]) .chapter-source-note a')].some(a => a.href === guide.href);
    };
    for (const lesson of document.querySelectorAll('details.reader-fold')) lesson.addEventListener('toggle', syncGuide);
    syncGuide();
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
  // Each box goes immediately after the notice. Insert the most relevant one last.
  const now = new Date();
  const ordered = matches.map(item => ({ item, date: latestGuidance([item], now) }));
  ordered.sort((a, b) => a.date.localeCompare(b.date));
  for (const { item } of ordered) {
    const post = feed.posts.find(p => p.id === item.post);
    if (post) related(chapters.get(item.lesson), item, post);
  }
}

const match = /saek-course-(\d\d)\.html/.exec(location.pathname);
if (match) void setup(Number(match[1])).catch(() => {
  // The change notice is still useful if the related feed is unavailable.
}).finally(() => {
  for (const lesson of document.querySelectorAll('details.reader-fold[id^="lesson-"]')) {
    lesson.dataset.noticesReady = '1';
    lesson.dispatchEvent(new Event('saek:notices-ready'));
  }
});
