/**
 * B5: a branching practice case. The player reads one step at a time and picks what to do. A wrong choice that is not
 * dangerous gives feedback and lets the user choose again; a critical error ends the case with the reason; a safe
 * ending ends it well. Every ending shows the steps of the guideline and offers a new try. The cases are imaginary,
 * contain no patient data and are not an official protocol. The current tab retains an unfinished decision path. Only counts of tries and safe endings persist on
 * this device (key ekab.cases.v1).
 */
import { caseLocation, casePoint } from '../../services/report/case-points.mjs';
import { attachStudyPoint, snapshot } from '../study/standard-actions.mjs?v=20';
import { revealNote, takeReturn, watchNoteScope } from '../study/note-return.mjs?v=2';
const KEY = 'ekab.cases.v1';

export const startState = (kase) => ({ node: kase.start, trail: [kase.start], steps: 0, slips: 0, end: null, why: '', feedback: '' });

// One choice: returns the new state. A choice with `next` moves on, with `end` finishes, with only `feedback` stays.
export function choose(kase, state, index) {
  const node = kase.nodes[state.node];
  const pick = node?.choices?.[index];
  if (!pick || state.end) return state;
  if (pick.end) return { ...state, end: pick.end, explanationId: pick.explanationId, why: pick.why || '', feedback: '' };
  if (pick.next) return { ...state, node: pick.next, trail: [...state.trail, pick.next], explanationId: undefined, steps: state.steps + 1, feedback: '' };
  return { ...state, slips: state.slips + 1, explanationId: pick.explanationId, feedback: pick.feedback || 'Σκέψου ξανά.' };
}

// Rebuild the feedback from the current case, never from text in browser storage.
const SESSION = 'ekab.cases.session.v1';
export function resumeCase(kase, saved) {
  const initial = () => ({ state: startState(kase), path: [] });
  if (saved?.id !== kase.id || saved.revision !== kase.revision ||
      !Array.isArray(saved.path) || saved.path.length > 500) return initial();
  let state = startState(kase);
  for (const index of saved.path) {
    if (!Number.isInteger(index) || !kase.nodes[state.node].choices[index]) return initial();
    state = choose(kase, state, index);
    if (state.end) return initial();
  }
  return { state, path: saved.path.slice() };
}

function restore(kase) {
  try { return resumeCase(kase, JSON.parse(sessionStorage.getItem(SESSION))); }
  catch { return resumeCase(kase, null); }
}

function savePath(kase, path) {
  try {
    if (path.length && path.length <= 500) {
      sessionStorage.setItem(SESSION, JSON.stringify({ id: kase.id, revision: kase.revision, path }));
    } else sessionStorage.removeItem(SESSION);
  } catch { /* The case still works when storage is disabled. */ }
}

// Test both directions. A single safe path can hide dead ends on other branches.
export function checkCase(kase) {
  const problems = [];
  const nodes = Object.entries(kase.nodes);
  const parents = new Map(nodes.map(([id]) => [id, []]));
  const safe = new Set();
  for (const [id, node] of nodes) {
    for (const c of node.choices || []) {
      if ([c.next, c.end, c.feedback].filter(Boolean).length !== 1) problems.push(id + ': ambiguous or missing result');
      if (c.next) {
        if (parents.has(c.next)) parents.get(c.next).push(id);
        else problems.push(id + '→' + c.next);
      }
      if (c.end === 'safe') safe.add(id);
      else if (c.end && c.end !== 'critical') problems.push(id + ': unknown ending');
    }
  }
  if (!parents.has(kase.start)) problems.push('start');
  // Iterating a Set also visits entries added during traversal, once per node.
  const reached = new Set([kase.start]);
  for (const id of reached) {
    for (const c of kase.nodes[id]?.choices || []) if (c.next) reached.add(c.next);
  }
  for (const id of safe) for (const parent of parents.get(id)) safe.add(parent);
  for (const [id] of nodes) {
    if (!reached.has(id)) problems.push(id + ': unreachable');
    if (!safe.has(id)) problems.push(id + ': no safe ending');
  }
  return problems;
}

export function lessonHref(lesson) {
  if (!Number.isSafeInteger(lesson?.course) || lesson.course < 1 ||
      !Number.isSafeInteger(lesson.chapter) || lesson.chapter < 1) return '';
  return 'saek-course-' + String(lesson.course).padStart(2, '0') + '.html#lesson-' + lesson.chapter;
}

function appendLesson(container, node) {
  const href = lessonHref(node.lesson);
  if (!href) return; // A cached copy may predate the study links.
  const link = el('a', { className: 'cs-back cs-lesson', href }, 'Δες το κεφάλαιο · ' + node.lesson.title);
  container.append(el('div', {}, link));
}

const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const put = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage may be blocked */ } };

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

function recordEnding(kase, state) {
  const all = get();
  const mine = all[kase.id] || { tries: 0, safe: 0 };
  mine.tries += 1;
  if (state.end === 'safe') mine.safe += 1;
  all[kase.id] = mine;
  put(all);
}

function source(kase) {
  const reference = el('a', { href: kase.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, kase.source);
  return el('details', { className: 'compact-sources' },
    el('summary', {}, 'Πηγή του περιστατικού'),
    el('div', { className: 'compact-sources-body cs-src' }, reference));
}

// Show only observations that have already appeared in this attempt.
// The existing session path reconstructs the list on return from a lesson.
function finishLayout(root, kase, state) {
  const events = state.trail.map(id => kase.nodes[id].observation);
  if (events.every(Boolean)) {
    const list = el('ol');
    for (const text of events) list.append(el('li', {}, text));
    const label = state.end ? 'Τελευταίο βήμα' : 'Τώρα';
    list.lastElementChild.prepend(el('strong', {}, label));
    const timeline = el('aside', { className: 'cs-timeline' }, el('h3', {}, 'Εξέλιξη περιστατικού'), list);
    const question = el('div', { className: 'cs-decision' }, ...root.childNodes);
    root.append(el('div', { className: 'cs-round' }, question, timeline));
  }
  root.append(source(kase));
}

function debrief(kase, passage) {
  const rows = kase.debrief.map((text, i) => {
    const id = 'L-park-' + String(i + 8).padStart(2, '0');
    return el('li', {}, passage(id, text));
  });
  return el('div', { className: 'cs-debrief' },
    el('h3', {}, 'Απολογισμός: τα βήματα της οδηγίας'), el('ul', {}, ...rows));
}

// All explanations are public reading material. Revisiting one does not replay
// any decision or present it as a choice the reader made.
function reviewCase(root, kase, passage) {
  root.append(el('a', { className: 'cs-back', href: 'cases.html' }, 'Επιστροφή στο περιστατικό'),
    passage('L-park-07', kase.intro, 'cs-intro'));
  for (const [step, node] of Object.entries(kase.nodes)) {
    const id = casePoint(kase.id, step);
    const group = el('details', { className: 'cs-group' },
      el('summary', {}, caseLocation(id).label), passage(id, node.text, 'cs-text'));
    for (const choice of node.choices) {
      const outcome = choice.next ? 'Συνέχεια' : choice.end === 'safe' ? 'Ασφαλές τέλος'
        : choice.end === 'critical' ? 'Κρίσιμο λάθος' : 'Νέα προσπάθεια';
      const option = el('div', { className:'cs-option' },
        el('strong', {}, outcome), el('div', {}, '«' + choice.label + '»'));
      if (choice.explanationId) option.append(passage(choice.explanationId, choice.feedback || choice.why));
      group.append(option);
    }
    appendLesson(group, node);
    root.append(group);
  }
  root.append(debrief(kase, passage), source(kase));
}

export async function mountCases(root, dataUrl) {
  let data;
  try { data = await (await fetch(dataUrl)).json(); } catch { root.textContent = 'Δεν φορτώθηκαν τα περιστατικά. Δοκίμασε ξανά.'; return; }
  const kase = data.cases[0];
  let { state, path } = restore(kase);
  let controller;

  const select = i => {
    state = choose(kase, state, i);
    if (state.end) {
      path = [];
      recordEnding(kase, state);
    } else if (path.length <= 500) path.push(i);
    savePath(kase, path);
    paint();
    root.querySelector('h2').focus();
  };

  function paint() {
    controller?.abort();
    controller = new AbortController();
    const notes = snapshot();
    const target = caseLocation(location.hash.slice(1));
    const reading = !!target || location.hash === '#review';
    const passage = (id, text, className = '') => {
      const row = el('p', { className }, text);
      if (className === 'cs-feedback') row.setAttribute('role','alert');
      const point = caseLocation(id);
      if (!point) return row;
      row.id = point.id;
      row.classList.add('training-text');
      attachStudyPoint(row, id, point.label, {
        section:'Περιστατικά', notes, signal:controller.signal,
        returning:target === point ? takeReturn(point.href) : null
      });
      return row;
    };
    root.replaceChildren(el('h2', { tabIndex: -1 }, kase.title));
    root.dataset.subject = kase.subject || '';
    const lead = document.getElementById('caseLead');
    if (lead) lead.textContent = reading ? 'Ανασκόπηση περιστατικού' : 'Διάλεξε τι κάνεις σε κάθε βήμα.';
    if (reading) {
      reviewCase(root, kase, passage);
      return;
    }
    if (!state.end) {
      if (state.steps === 0 && !state.feedback) root.append(passage('L-park-07', kase.intro, 'cs-intro'));
      const node = kase.nodes[state.node];
      root.append(el('p', { className: 'cs-step', role: 'status' }, 'Βήμα ' + (state.steps + 1)));
      root.append(passage(casePoint(kase.id, state.node), node.text, 'cs-text'));
      if (state.feedback) {
        root.append(passage(state.explanationId, state.feedback, 'cs-feedback'));
        appendLesson(root, node);
      }
      const list = el('div', { className: 'cs-choices' });
      node.choices.forEach((c, i) => {
        const b = el('button', { type: 'button', textContent: c.label });
        b.addEventListener('click', () => select(i), {signal:controller.signal});
        list.append(b);
      });
      root.append(list);
      finishLayout(root, kase, state);
      return;
    }
    const safe = state.end === 'safe';
    root.append(el('p', { className: 'cs-end ' + (safe ? 'safe' : 'critical'), role: 'status' }, safe ? 'Ασφαλές τέλος' : 'Κρίσιμο λάθος'));
    root.append(passage(state.explanationId, state.why));
    appendLesson(root, kase.nodes[state.node]);
    if (state.slips) root.append(el('p', { className: 'cs-slips' }, 'Διόρθωσες ' + state.slips + (state.slips === 1 ? ' επιλογή' : ' επιλογές') + ' στη διαδρομή.'));
    const again = el('button', { type: 'button', className: 'cs-again', textContent: 'Δοκίμασε ξανά' });
    again.addEventListener('click', () => {
      state = startState(kase);
      path = [];
      savePath(kase, path);
      paint();
      root.querySelector('h2').focus();
    }, {signal:controller.signal});
    root.append(debrief(kase, passage),
      el('a', { className:'cs-back', href:'#review' }, 'Εξηγήσεις ανά βήμα'),
      again, el('a', { className: 'cs-back', href: 'practice.html' }, 'Πίσω στην Εξάσκηση'));
    finishLayout(root, kase, state);
  }

  function navigate() {
    paint();
    const target = caseLocation(location.hash.slice(1));
    if (target) revealNote(root.querySelector('#' + target.id + ' .gs-passage'));
    else if (location.hash === '#review') root.querySelector('h2').focus();
  }
  navigate();
  window.addEventListener('hashchange', navigate);
  function refresh() {
    // The local note editor paints its own change. Keep the open step and focus.
    if (document.querySelector('#lsNoteSheet[open]')) return;
    const expanded = [...root.querySelectorAll('.cs-group')].map(group => group.open);
    paint();
    root.querySelectorAll('.cs-group').forEach((group, i) => { group.open = !!expanded[i]; });
  }
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  window.addEventListener('ekab:progress-changed', refresh);
  watchNoteScope(paint);
}
