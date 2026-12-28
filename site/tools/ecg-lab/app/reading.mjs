import { studyPoint, snapshot } from '../../../app/study/standard-actions.mjs?v=14';
import { watchNoteScope, takeReturn } from '../../../app/study/note-return.mjs?v=2';
import { monitorLocation, monitorPoint } from '../../../services/report/fixed-points.mjs?v=4';

// Menus and dialogs belong to the outer page. Only the two public exercise
// descriptions are decorated. The recording picker and patient data stay out.
const frame = document.getElementById('ecg-advanced-frame');
const active = new Map();
const source = () => frame ? frame.contentDocument : document;
let observer;

function clear() {
  for (const [part,controller] of active) {
    controller.abort();
    const text = part.querySelector('.gs-passage')?.textContent;
    if (text) part.textContent = text;
    delete part.dataset.studyPoint;
  }
  active.clear();
}

function decorate() {
  const doc = source();
  if (!doc) return;
  for (const [part,controller] of active) {
    if (!doc.contains(part)) {
      controller.abort();
      active.delete(part);
    }
  }
  for (const part of doc.querySelectorAll('#feedback > [data-ecg-key], #example-note > [data-ecg-key]')) {
    if (active.has(part)) continue;
    const point = monitorPoint(part.dataset.ecgKey);
    if (!point || (part.parentElement.id === 'feedback') !== point.rhythm) continue;
    const controller = new AbortController();
    active.set(part,controller);
    // The host scrolls to the exercise. A later note lookup must not move
    // the outer page while the reader is interacting inside the frame.
    takeReturn(point.href);
    studyPoint(part,point.id,point.label,null,snapshot(),undefined,controller.signal);
  }
}

function review() {
  const doc = source();
  const point = monitorLocation(location.hash.slice(1));
  if (!point || !doc?.getElementById('feedback')) return;
  if (point.rhythm) {
    doc.dispatchEvent(new CustomEvent('ecg:review',{detail:point.key}));
  } else {
    const select = doc.getElementById('example-recording');
    if (!select || ![...select.options].some(o=>o.value===point.key)) return;
    select.value = point.key;
    select.dispatchEvent(new Event('change'));
  }
  decorate();
  const part = doc.querySelector('[data-study-point="'+point.id+'"] .gs-passage');
  if (!part) return;
  part.tabIndex = -1;
  part.focus({preventScroll:true});
  // A new 12-lead sheet changes the frame height. Scroll after the host
  // has measured it, without overriding any subsequent user interaction.
  const show = () => {
    if (doc.activeElement === part && (!frame || document.activeElement === frame)) {
      part.scrollIntoView({block:'center',behavior:'instant'});
    }
  };
  if (frame) requestAnimationFrame(() => requestAnimationFrame(show));
  else show();
}

function connect() {
  observer?.disconnect();
  clear();
  const doc = source();
  if (!doc?.getElementById('feedback')) return;
  observer = new MutationObserver(decorate);
  for (const section of ['feedback','example-note']) observer.observe(doc.getElementById(section),{childList:true});
  decorate();
  review();
}
if (frame) frame.addEventListener('load',connect);
if (!frame || source()?.readyState === 'complete') connect();
watchNoteScope(()=>{clear();decorate()});
window.addEventListener('hashchange',review);
