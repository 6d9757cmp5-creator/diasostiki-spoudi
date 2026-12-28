import { attachStudyPoint, snapshot } from '../../app/study/standard-actions.mjs?v=15';
import { takeReturn, revealNote } from '../../app/study/note-return.mjs?v=2';
import { skillLocation, skillPoint } from '../../services/report/skill-points.mjs';

let session;
export function beginTopic(topic) {
  session?.controller.abort();
  session = {topic, controller:new AbortController(), notes:snapshot()};
}

function caption(topic, exercise, point, text) {
  const {key} = point;
  if (key === 'goal') return topic.title + ' · Στόχος';
  const index = topic.exercises.findIndex(e=>e.id===exercise.id) + 1;
  const title = topic.title + ' · Άσκηση ' + index;
  if (key === null) return title;
  if (point.explanation) {
    const n = Number(key.slice(3));
    return title + ' · Επεξήγηση' + (n ? ' ' + n : '');
  }
  return title + ' · ' + (exercise.type === 'order' ? text : 'Σημείο ' + key);
}

// The selectable prompt is separate from the answer, even when it doubles as
// a field label or a location selector. Controls are its siblings.
export function reading(exercise, key, text, tag = 'span') {
  const point = skillPoint(exercise.id,key);
  const host = document.createElement(tag === 'h3' ? 'div' : 'span');
  host.className = 'sl-reading';
  const passage = document.createElement(tag);
  passage.textContent = text;
  host.append(passage);
  if (!point) return host;
  const {topic,controller,notes} = session;
  const label = caption(topic,exercise,point,text);
  attachStudyPoint(passage, point.id, label, {
    notes, signal:controller.signal, section:'Δεξιότητες', actionsHost:host
  });
  return host;
}

export function field(exercise, number, text, input) {
  const group = document.createElement('div');
  group.className = 'sl-field';
  const row = reading(exercise,number,text,'label');
  input.id = 'sl-input-' + exercise.id + '-' + number;
  row.querySelector('label').htmlFor = input.id;
  group.append(row,input);
  return group;
}

export function requested() {
  const point = skillLocation(location.hash.slice(1));
  if (point?.page === location.pathname.split('/').pop() && point.topic === session.topic.id) return point;
}

// The only way to open an explanation without checking answers is a direct
// review link. Render that public text alone, without replaying a submission.
function review(section, point) {
  const exercise = session.topic.exercises.find(e=>e.id===point.exercise);
  const n = Number(point.key.slice(3));
  const text = n ? exercise.notes?.[n] || exercise.items?.[n-1]?.why : exercise.why;
  if (!text) return;
  const card = document.createElement('aside');
  card.className = 'sl-explain sl-review';
  const title = document.createElement('strong');
  title.textContent = 'Επεξήγηση' + (n ? ' · Σημείο ' + n : '');
  session.notes = snapshot();
  const line = reading(exercise,point.key,text);
  card.append(title,line);
  section.querySelector('.sl-result').append(card);
  return line.querySelector('.gs-passage');
}

export function connectReading() {
  const box = document.getElementById('sl-exercise');
  const app = document.getElementById('sl-app');
  let opened;
  function open() {
    const point = requested();
    opened = point;
    box.querySelector('.sl-review')?.remove();
    if (!point) return;
    const section = box.querySelector('[data-exercise="' + point.exercise + '"].sl-ex');
    if (!section) return;
    const text = app.querySelector('[data-study-point="' + point.id + '"] .gs-passage');
    const target = text || (point.explanation && review(section,point));
    if (!target) return;
    takeReturn(point.href);
    // The guide may still be loading. Its first render consumes this hint.
    if (!box.dataset.guided) box.dataset.resumeExercise = point.exercise;
    else if (section.hidden) window.EkabLabGuide.show(point.exercise);
    revealNote(target);
  }
  window.addEventListener('hashchange',open);
  window.addEventListener('ekab:progress-changed',()=>{ session.notes = snapshot(); });
  // Manual tab changes replace the draft target. A pending hash navigation
  // has its own target and must not be discarded by an unrelated redraw.
  new MutationObserver(() => {
    if (!opened || opened !== skillLocation(location.hash.slice(1))) return;
    const current = box.querySelector('section.sl-ex:not([hidden])');
    if (opened.topic !== session.topic.id || (box.dataset.guided && current && opened.exercise !== current.dataset.exercise)) {
      box.querySelector('.sl-review')?.remove();
      const url = new URL(location.href);
      opened = undefined;
      url.hash = '';
      history.replaceState(history.state,'',url);
    }
  }).observe(box,{subtree:true,attributes:true,attributeFilter:['hidden']});
  open();
}
