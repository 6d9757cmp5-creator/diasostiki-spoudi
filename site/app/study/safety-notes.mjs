import {attachStudyPoint, snapshot} from './standard-actions.mjs?v=18';
import {watchNoteScope, revealNote, takeReturn} from './note-return.mjs?v=2';
import {fixedLocation} from '../../services/report/fixed-points.mjs?v=14';

// A safety notice belongs to the whole page, even while a chapter or a
// filtered result is open. Keep the original markup and text visible.
const entries = [];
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
  const entry = entries.find(({point})=>location.hash==='#'+point.id);
  if (entry) revealNote(entry.row.querySelector('.gs-passage') || entry.row);
}
if (entries.length) {
  paint();
  follow();
  window.addEventListener('hashchange',follow);
  window.addEventListener('pageshow',e=>{ if (e.persisted) paint(); });
  window.addEventListener('ekab:progress-changed',paint);
  watchNoteScope(paint);
}
