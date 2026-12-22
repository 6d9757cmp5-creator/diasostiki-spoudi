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
  const m = /saek-course-(\d\d)\.html/.exec(location.pathname), lessonNo = /lesson-(\d+)/.exec(lesson.id);
  const badges = [];
  paragraphs.forEach((p, i) => {
    const tools = document.createElement('div');
    tools.className = 'ls-tools';
    const where = () => `${title} · ${p.classList.contains('check-question') ? 'ερώτηση' : 'παράγραφος'} ${i + 1}: «${clean(p.textContent).slice(0, 60)}»`;
    if (m && lessonNo) {
      const n = document.createElement('button');
      n.type = 'button'; n.className = 'ls-note'; n.textContent = 'Σημείωση';
      const paint = (on, marked = false) => {
        p.classList.toggle('ls-marked', marked);
        n.classList.toggle('has-note', on);
        n.textContent = marked ? 'Επισήμανση ✓' : on ? 'Η σημείωσή μου ✓' : 'Σημείωση';
        n.title = n.textContent;
        n.setAttribute('aria-label', n.textContent + ' · σημείωση και επισήμανση παραγράφου');
      };
      paint(false);
      badges.push([i + 1, paint]);
      n.addEventListener('click', () => import('./lesson-notes.mjs?v=2').then((mod) => mod.openNote({
        course: m[1], lesson: lessonNo[1], para: i + 1, chapter: title, snippet: clean(p.textContent), onChange: paint
      })).catch(() => {}));
      tools.append(n);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ls-report';
    b.textContent = 'Λάθος εδώ;';
    b.title = 'Αναφορά λάθους';
    b.setAttribute('aria-label', 'Λάθος εδώ; Αναφορά λάθους σε αυτό το σημείο');
    b.addEventListener('click', () => import('../../services/report/report.mjs').then((r) => r.openReport(where(), {lesson:Number(lessonNo?.[1]),paragraph:i+1})).catch(() => {}));
    tools.append(b);
    p.after(tools);
  });
  if (m && lessonNo) import('./lesson-notes.mjs?v=2').then((mod) => mod.notedParagraphs(m[1], lessonNo[1], paragraphs.map(p => p.textContent))).then((set) => badges.forEach(([n, paint]) => paint(set.has(n), set.get(n)))).catch(() => {});
}
const lessons = () => document.querySelectorAll('details.reader-fold[id^="lesson-"]');
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.reader-fold[id^="lesson-"]') && e.target.open) decorate(e.target); }, true);
lessons().forEach((l) => { if (l.open) decorate(l); });
