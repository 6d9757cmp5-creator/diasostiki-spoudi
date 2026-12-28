import {attachStudyPoint, snapshot} from '../../app/study/standard-actions.mjs?v=17';
import {watchNoteScope, revealNote, takeReturn} from '../../app/study/note-return.mjs?v=2';
import {planPoint} from '../report/method-points.mjs';

export function enableMethods(panel) {
  const rows = new Map();
  for (const row of panel.querySelectorAll('li[data-method]')) {
    const point = planPoint(row.dataset.method);
    if (!point || rows.has(point.id)) continue;
    const label = row.querySelector('strong').textContent.trim().replace(/:$/, '');
    rows.set(point.id, {row, point, label, original:row.cloneNode(true)});
  }
  let controller;
  function paint() {
    controller?.abort();
    controller = new AbortController();
    const notes = snapshot();
    for (const {row, point, label, original} of rows.values()) {
      row.replaceChildren(...original.cloneNode(true).childNodes);
      row.classList.add('training-text');
      attachStudyPoint(row, point.id, label, {section:'Πλάνο μελέτης', notes, signal:controller.signal});
    }
  }
  function follow() {
    const item = rows.get(location.hash.slice(1));
    if (!item) return;
    takeReturn(item.point.href);
    panel.open = true;
    revealNote(item.row.querySelector('.gs-passage'));
  }
  paint();
  follow();
  watchNoteScope(paint);
  window.addEventListener('hashchange', follow);
}
