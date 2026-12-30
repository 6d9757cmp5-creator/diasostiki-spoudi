import { snapshot, studyPoint } from './standard-actions.mjs?v=13';
import { watchNoteScope, revealNote, takeReturn } from './note-return.mjs?v=2';
import { fixedLocation } from '../../services/report/fixed-points.mjs?v=3';

const rows = new Map();
for (const row of document.querySelectorAll('[data-fixed-point]')) {
  const point = fixedLocation(row.dataset.fixedPoint);
  if (!point || !location.pathname.endsWith('/' + point.page) || rows.has(point.id)) continue;
  const title = row.closest('.ph-lesson')?.querySelector('h3')?.textContent;
  const label = title ? title + ' · ' + point.label : point.label;
  // Preserve links to the original practical skill anchors.
  row.id ||= point.id;
  rows.set(point.id, {row, label, href:point.href, original:row.cloneNode(true)});
}

function follow() {
  const entry = rows.get(location.hash.slice(1));
  if (!entry) return;
  const key = entry.row.closest('#ecg-key');
  if (key?.hidden) document.getElementById('ecg-toggle-key')?.click();
  revealNote(entry.row.querySelector('.gs-passage') || entry.row);
}
let current;
function paint() {
  current?.abort();
  current = new AbortController();
  const notes = snapshot();
  for (const [id, {row,label,href,original}] of rows) {
    if (row.dataset.studyPoint) {
      if (row.matches('summary') && row.nextElementSibling?.matches('.gs-actions')) row.nextElementSibling.remove();
      row.replaceChildren(...original.cloneNode(true).childNodes);
    }
    studyPoint(row, id, label, takeReturn(href), notes, undefined, current.signal);
    // Keep controls outside the native disclosure, including for keyboard users.
    const menu = row.querySelector(':scope > .gs-actions');
    if (menu && row.matches('summary')) row.after(menu);
  }
}
paint();
follow();
window.addEventListener('hashchange', follow);
watchNoteScope(paint);
