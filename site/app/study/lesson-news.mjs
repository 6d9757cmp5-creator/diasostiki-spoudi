/**
 * R4-31: every chapter says when its content was last checked by a reviewer, or that it has not been checked yet.
 * Dates are filled in only by the reviewer (never invented): REVIEWS['<course>:<lesson>'] = 'YYYY-MM-DD'.
 * R4-48 (chapter side): a SAEK chapter that has a newer guidance post in «Ενημέρωση» says so, with a link to the post.
 * Links come from content/enimerosi/chapter-links.json (certain matches only).
 */
const REVIEWS = {};
const MONTHS = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
const reviewText = (iso) => {
  const d = /^(\d{4})-(\d{2})/.exec(iso || '');
  return d ? 'Ελέγχθηκε: ' + MONTHS[Number.parseInt(d[2], 10) - 1] + ' ' + d[1] : 'Το περιεχόμενο δεν έχει ελεγχθεί ακόμη από ειδικό.';
};
const m = /saek-course-(\d\d)\.html/.exec(location.pathname);
if (m) {
  for (const lesson of document.querySelectorAll('details.reader-fold[id^="lesson-"]')) {
    const body = lesson.querySelector(':scope>.body');
    if (!body || body.querySelector('.ls-review')) continue;
    const note = document.createElement('p');
    note.className = 'ls-review';
    note.textContent = reviewText(REVIEWS[Number(m[1]) + ':' + lesson.id.slice(7)]);
    body.prepend(note);
  }
  const base = new URL('../../', import.meta.url).href;
  Promise.all([
    fetch(base + 'content/enimerosi/chapter-links.json').then((r) => r.json()),
    fetch(base + 'content/enimerosi/posts.json').then((r) => r.json()),
  ]).then(([links, feed]) => {
    const course = Number(m[1]);
    for (const item of (links.links || []).filter((x) => x.course === course)) {
      const post = (feed.posts || []).find((p) => p.id === item.post);
      const lesson = document.getElementById('lesson-' + item.lesson);
      if (!post || !lesson || lesson.querySelector('.ls-news')) continue;
      const box = document.createElement('p');
      box.className = 'ls-news';
      const a = document.createElement('a');
      a.href = base + 'index.html#enimerosi';
      a.textContent = 'Υπάρχει νεότερη οδηγία: ' + post.title;
      box.append(a);
      const first = lesson.querySelector('.reader-paragraph, .lesson-more>p') || lesson.lastElementChild;
      first.parentNode.insertBefore(box, first);
    }
  }).catch(() => {});
}
