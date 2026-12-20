/**
 * R4-57: a small «Λάθος εδώ;» button after every paragraph of a lesson. It opens the existing report form already
 * pointing at the exact place (chapter, paragraph number, first words). Nothing else about the user is sent.
 */
const KEY = 'lsReportDone';
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
function decorate(lesson) {
  if (!lesson || lesson.dataset[KEY]) return;
  lesson.dataset[KEY] = '1';
  const index = clean(lesson.querySelector(':scope>summary .chapter-index')?.textContent);
  const heading = lesson.querySelector(':scope>summary .chapter-heading');
  const name = clean([...(heading?.childNodes || [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
  const title = clean(`Κεφάλαιο ${index} ${name}`).slice(0, 80);
  const paragraphs = [...lesson.querySelectorAll('.reader-paragraph, .lesson-more>p, .check-question')];
  paragraphs.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ls-report';
    b.textContent = 'Λάθος εδώ;';
    b.setAttribute('aria-label', 'Αναφορά λάθους σε αυτό το σημείο');
    const where = () => `${title} · ${p.classList.contains('check-question') ? 'ερώτηση' : 'παράγραφος'} ${i + 1}: «${clean(p.textContent).slice(0, 60)}»`;
    b.addEventListener('click', () => import('../../services/report/report.mjs').then((m) => m.openReport(where())).catch(() => {}));
    p.after(b);
  });
}
const lessons = () => document.querySelectorAll('details.reader-fold[id^="lesson-"]');
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.reader-fold[id^="lesson-"]') && e.target.open) decorate(e.target); }, true);
lessons().forEach((l) => { if (l.open) decorate(l); });
