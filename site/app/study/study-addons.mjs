/**
 * Study add-ons shared by the learning pages (no AI, nothing leaves the device):
 * - the local spaced-review popup,
 * - the end-of-chapter recall practice ("Σύγκριση με SOS") in the SAEK courses,
 * - links from ECG chapters and EOPPEP ECG questions to the matching part of the ECG lab.
 */
import './services/recall/popup.mjs';

const page = location.pathname.split('/').pop() || '';
const saekCourse = /^saek-course-(?:0[1-9]|1[0-9]|20)\.html$/.test(page);

if (saekCourse) {
  // The native toggle event can arrive after the next paint. Close the old
  // bibliography and select the new chapter's sources before that paint.
  const chapters = [...document.querySelectorAll('details.reader-fold[id^="lesson-"]')];
  let current = chapters.find(chapter => chapter.open);
  const sources = new MutationObserver(records => {
    const active = records.slice().reverse().find(record => record.target.open)?.target
      || chapters.find(chapter => chapter.open);
    if (active === current) return;
    current = active;
    const panel = document.querySelector('.course-sources details.compact-sources');
    if (!panel) return;
    panel.open = false;
    const id = active?.id.slice(7);
    for (const group of panel.querySelectorAll('.ls-review[data-chapter], .saek-chapter-credits[data-chapter]')) {
      group.hidden = group.dataset.chapter !== id;
    }
  });
  for (const chapter of chapters) sources.observe(chapter, {attributeFilter: ['open']});

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./atla/practice/saek-practice.css?v=3', import.meta.url).href;
  document.head.append(css);
  // Both modules can load first. The reader can move the prompt into an existing self-check.
  void Promise.all([
    import('./atla/practice/saek-practice.mjs').catch(() => null),
    import('./app/study/lesson-sync.js?v=52').catch(() => null),
    import('./app/study/lesson-report.js?v=42')
  ]).then(([,, reports]) => reports.initLessonReports()).catch(() => {});
}
if (saekCourse || page === 'theory.html') void import('./atla/practice/ecg-links.mjs?v=2').catch(() => {});
if (saekCourse) void import('./atla/practice/lab-links.mjs?v=12').catch(() => {});
if (saekCourse) void import('./app/study/lesson-news.mjs?v=7').catch(() => {});
if (saekCourse || page === 'saek.html') void import('./app/study/keep-progress.mjs?v=5').catch(() => {});
