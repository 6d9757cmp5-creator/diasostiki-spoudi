import {attachStudyPoint, snapshot} from './standard-actions.mjs?v=14';
import {watchNoteScope, revealNote, takeReturn} from './note-return.mjs?v=2';
import {fixedLocation} from '../../services/report/fixed-points.mjs?v=12';

// Shared notices use a public text slot. Never read a telephone number, the
// search input, the selected option or any geolocation result.
const directory = document.getElementById('hospitalResults');
const entries = [...directory.querySelectorAll('[data-directory-notice]')].map(row => {
  const point = fixedLocation(row.dataset.directoryNotice);
  return {row,point,text:row.textContent,panel:row.closest('[data-hospital-area]')};
});
const returnPanel = document.createElement('section');
returnPanel.hidden = true;
returnPanel.className = 'training-text';
directory.prepend(returnPanel);
let returning;

function hide(entry) {
  entry.controller?.abort();
  entry.controller = null;
  entry.row.textContent = entry.text;
  delete entry.row.dataset.studyPoint;
}

function draw(refresh = false) {
  let notes;
  const paint = entry => {
    if (!refresh && entry.controller) return;
    hide(entry);
    entry.controller = new AbortController();
    notes ??= snapshot();
    const {row,point} = entry;
    attachStudyPoint(row,point.id,point.label,{
      section:'Χρήσιμα τηλέφωνα', notes, signal:entry.controller.signal,
      returning:entry===returning ? takeReturn(point.href) : null
    });
  };
  for (const entry of entries) {
    if (!entry.panel.hidden) paint(entry);
    else if (entry.controller) hide(entry);
  }
  if (returning && !returning.panel) paint(returning);
}

function clearReturn() {
  if (!returning) return;
  returning.row.removeAttribute('id');
  if (!returning.panel) hide(returning);
  returning = undefined;
  returnPanel.replaceChildren();
  returnPanel.hidden = true;
}

function updateDirectory() {
  if (returning && location.hash === '#' + returning.point.id) {
    history.replaceState(history.state,'',location.pathname + location.search);
  }
  clearReturn();
  draw();
}

function follow() {
  clearReturn();
  const id = location.hash.slice(1);
  const entry = entries.find(item=>item.point.id===id);
  if (!entry) return draw();
  returning = entries.find(item=>item.point.id===id && !item.panel.hidden);
  // A return link never selects a different area. If the matching passage
  // is outside the current results, show its title and text separately.
  if (!returning) {
    const title = document.createElement('h2');
    title.textContent = entry.point.label;
    returning = {row:document.createElement('p'),point:entry.point,text:entry.text};
    returnPanel.replaceChildren(title,returning.row);
    returnPanel.hidden = false;
  }
  const {row} = returning;
  row.id = entry.point.id;
  draw(true);
  revealNote(row.querySelector('.gs-passage') || row);
}

follow();
window.addEventListener('hashchange',follow);
window.addEventListener('pageshow',e=>{ if (e.persisted) follow(); });
document.getElementById('areaSelect').addEventListener('change',updateDirectory);
document.getElementById('hospitalFilter').addEventListener('input',updateDirectory);
window.addEventListener('ekab:progress-changed',()=>draw(true));
watchNoteScope(()=>draw(true));
