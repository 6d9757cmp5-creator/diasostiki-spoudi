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
  // A disclosure opened for one chapter should not expose the next one's references.
  // Only watch chapter folds, never quizzes or other disclosures inside a lesson.
  for (const chapter of document.querySelectorAll('details.reader-fold[id^="lesson-"]')) {
    chapter.addEventListener('toggle', () => {
      if (chapter.open) document.querySelector('.course-sources details.compact-sources[open]')?.removeAttribute('open');
    });
  }

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./atla/practice/saek-practice.css?v=3', import.meta.url).href;
  document.head.append(css);
  // Both modules can load first. The reader can move the prompt into an existing self-check.
  void Promise.all([
    import('./atla/practice/saek-practice.mjs').catch(() => null),
    import('./app/study/lesson-sync.js?v=43').catch(() => null),
    import('./app/study/lesson-report.js?v=35')
  ]).then(([,, reports]) => reports.initLessonReports()).catch(() => {});
}
if (saekCourse || page === 'theory.html') void import('./atla/practice/ecg-links.mjs?v=2').catch(() => {});
if (saekCourse) void import('./atla/practice/lab-links.mjs?v=12').catch(() => {});
if (saekCourse) void import('./app/study/lesson-news.mjs?v=6').catch(() => {});
if (saekCourse || page === 'saek.html') void import('./app/study/keep-progress.mjs?v=3').catch(() => {});
