import {attachStudyPoint, snapshot} from './standard-actions.mjs?v=19';
import {watchNoteScope, revealNote, takeReturn} from './note-return.mjs?v=2';
import {fixedLocation} from '../../services/report/fixed-points.mjs?v=15';

// A safety notice belongs to the whole page, even while a chapter or a
// filtered result is open. Keep the original markup and text visible.
// A seminar may change without reloading. Keep the source paragraph and
// its original position, including when its results pane is still locked.
const programme = [...document.querySelectorAll('main p[data-course-notice]')].map(row => {
  const marker = document.createComment('course notice');
  row.before(marker);
  return {row, original:row.cloneNode(true), marker};
});
const entries = [];
function selectCourse() {
  for (const entry of entries) entry.controller?.abort();
  entries.length = 0;
  const notice = new URLSearchParams(location.search).get('notice');
  for (const {row,original,marker} of programme) {
    const point = fixedLocation('L-safe-' + row.dataset.courseNotice + location.hash.slice(1));
    if (!point?.safety || point.page !== 'seminar-prep.html') continue;
    if (notice === row.dataset.courseNotice && point.href === 'seminar-prep.html' + location.search + location.hash) {
      // The exact disclaimer can be read without opening an exam or generating a run.
      document.querySelector('#seminarCourse .seminar-tabs').before(row);
    } else marker.after(row);
    row.classList.add('training-text');
    row.id = row.dataset.safetyId = point.id;
    entries.push({row,point,original});
  }
}
for (const row of document.querySelectorAll('main p[data-safety-id]')) {
  const point = fixedLocation(row.dataset.safetyId);
  if (!point?.safety || !location.pathname.endsWith('/' + point.page)) continue;
  row.classList.add('training-text');
  row.id ||= point.id;
  entries.push({row, point, original:row.cloneNode(true)});
}
function paint() {
  const notes = snapshot();
  for (const entry of entries) {
    const {row,point,original} = entry;
    entry.controller?.abort();
    entry.controller = new AbortController();
    row.replaceChildren(...original.cloneNode(true).childNodes);
    attachStudyPoint(row,point.id,point.label,{
      section:'Επισημάνσεις ασφάλειας',notes,signal:entry.controller.signal,
      returning:takeReturn(point.href)
    });
    // Preserve legacy links such as #phApprovalNotice as well as the report link.
    if (row.id !== point.id) row.querySelector('.gs-passage').id = point.id;
  }
}
function follow() {
  const entry = entries.find(({point})=>location.hash==='#'+point.id ||
    point.href === point.page + location.search + location.hash);
  if (entry) revealNote(entry.row.querySelector('.gs-passage') || entry.row);
}
if (programme.length) selectCourse();
if (entries.length || programme.length) {
  paint();
  follow();
  if (programme.length) {
    window.addEventListener('ekab:seminar-course',()=>{ selectCourse(); paint(); follow(); });
  } else window.addEventListener('hashchange',follow);
  window.addEventListener('pageshow',e=>{ if (e.persisted) paint(); });
  window.addEventListener('ekab:progress-changed',paint);
  watchNoteScope(paint);
}
