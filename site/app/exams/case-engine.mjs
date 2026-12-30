/**
 * B5: a branching practice case. The player reads one step at a time and picks what to do. A wrong choice that is not
 * dangerous gives feedback and lets the user choose again; a critical error ends the park case or requires correction in guided practice; a safe
 * ending ends it well. Every ending shows the steps of the guideline and offers a new try. The cases are imaginary,
 * contain no patient data and are not an official protocol. The current tab retains an unfinished decision path. Only counts of tries and safe endings persist on
 * this device (key ekab.cases.v1).
 */
import { caseLocation, casePoint, caseSeminars, caseSkills } from '../../services/report/case-points.mjs?v=11';
import { attachStudyPoint, snapshot } from '../study/standard-actions.mjs?v=20';
import { forgetCase, readCaseSession, saveCaseSession } from './case-session.mjs?v=2';
import { noteScope, revealNote, takeReturn, watchNoteScope } from '../study/note-return.mjs?v=2';
const KEY = 'ekab.cases.v1';

export const startState = (kase) => ({ node: kase.start, trail: [kase.start], steps: 0, slips: 0, end: null, why: '', feedback: '' });

// One choice: returns the new state. A choice with `next` moves on, with `end` finishes, with only `feedback` stays.
export function choose(kase, state, index) {
  const node = kase.nodes[state.node];
  const pick = node?.choices?.[index];
  if (kase.guided && !state.end) {
    // A correct answer shows the reasoning first. Only the explicit
    // continuation (after the two options) can advance to the next scene.
    if (state.pending !== undefined) {
      if (index !== node.choices.length) return state;
      const correct = node.choices[state.pending];
      const next = {...state, feedback:'', pending:undefined, explanationId:undefined};
      if (correct.end) return {...next, end:correct.end};
      return {...next, node:correct.next, trail:[...state.trail, correct.next], steps:state.steps+1};
    }
    if (pick?.why) return {...state, pending:index, explanationId:pick.explanationId, feedback:pick.why};
    if (pick?.feedback) {
      const revised = [...new Set([...(state.revised || []), state.node])];
      return {...state, revised, slips:state.slips+1, explanationId:pick.explanationId, feedback:pick.feedback};
    }
  }
  if (!pick || state.end) return state;
  if (pick.end) return { ...state, end: pick.end, explanationId: pick.explanationId, why: pick.why || '', feedback: '' };
  if (pick.next) return { ...state, node: pick.next, trail: [...state.trail, pick.next], explanationId: undefined, steps: state.steps + 1, feedback: '' };
  return { ...state, slips: state.slips + 1, explanationId: pick.explanationId, feedback: pick.feedback || 'Σκέψου ξανά.' };
}

// Rebuild the feedback from the current case, never from text in browser storage.
export function resumeCase(kase, saved) {
  const initial = () => ({ state: startState(kase), path: [] });
  if (saved?.id !== kase.id || saved.revision !== kase.revision ||
      !Array.isArray(saved.path) || saved.path.length > 500) return initial();
  let state = startState(kase);
  for (const index of saved.path) {
    if (!Number.isInteger(index) || index < 0) return initial();
    const next = choose(kase, state, index);
    if (next === state) return initial();
    state = next;
    if (state.end) return initial();
  }
  return { state, path: saved.path.slice() };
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

const practiceQuestions = new Set(["EOP-A-009","EOP-A-010","EOP-A-016","EOP-A-017","EOP-A-021","EOP-A-022","EOP-A-023","EOP-A-027","EOP-A-029","EOP-A-037","EOP-A-043","EOP-A-054","EOP-A-055","EOP-A-064","EOP-A-068","EOP-A-070","EOP-A-092","EOP-A-102","EOP-B-001","EOP-B-011","EOP-B-022","EOP-B-032","EOP-B-033","EOP-B-035","EOP-B-050","EOP-B-054","EOP-B-055","EOP-B-067","EOP-B-069","EOP-B-075","EOP-B-092","EOP-B-101","EOP-B-114","EOP-B-128","EOP-B-143","EOP-B-155","EOP-B-158","EOP-B-169","EOP-B-175","EOP-B-206"]);
export function lessonHref(lesson) {
  if (lesson?.question !== undefined) {
    return practiceQuestions.has(lesson.question) ? 'theory.html?question=' + lesson.question : '';
  }
  if (lesson?.skill !== undefined) {
    if (!caseSkills.includes(lesson.skill)) return '';
    const [lab,topic] = lesson.skill.split('-');
    return 'mentor-' + lab + '.html' + (topic ? '?topic=' + topic : '');
  }
  if (lesson?.seminar !== undefined) {
    const {seminar,unit} = lesson;
    return caseSeminars.includes(seminar) && Number.isSafeInteger(unit) && unit >= 1 && unit <= 12
      ? 'seminar-prep.html?section=study&unit=' + unit + '#' + seminar : '';
  }
  if (lesson?.international !== undefined) {
    const id = lesson.international;
    return typeof id === 'string' && /^(?:L1-0[1-6]|L2-0[1-9]|L[34]-0[1-4]|L5-0[1-9]|SP-0[1-5])$/.test(id)
      ? 'global-standard.html#' + id : '';
  }
  if (!Number.isSafeInteger(lesson?.course) || lesson.course < 1 ||
      !Number.isSafeInteger(lesson.chapter) || lesson.chapter < 1) return '';
  return 'saek-course-' + String(lesson.course).padStart(2, '0') + '.html#lesson-' + lesson.chapter;
}

function appendLesson(container, node) {
  const href = lessonHref(node.lesson);
  if (!href) return; // A cached copy may predate the study links.
  const link = el('a', { className: 'cs-back cs-lesson', href }, (node.lesson.question ? 'Δες την ερώτηση ' + node.lesson.question + ' · ' : node.lesson.skill ? 'Δες τη δεξιότητα · ' : node.lesson.seminar ? 'Δες την ενότητα · ' : node.lesson.international ? 'Δες το μάθημα · ' : 'Δες το κεφάλαιο · ') + node.lesson.title);
  container.append(el('div', {}, link));
  if (node.lesson.international && !node.lesson.international.startsWith('L1-')) {
    container.append(el('small', {}, 'Αν το μάθημα είναι κλειστό, θα δεις ποιο τεστ χρειάζεται.'));
  }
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

function references(kase) {
  const box = el('div', { className:'compact-sources-body cs-src' });
  if (kase.id === 'S-10') box.append(el('p', {},
    'Οι δύο περιγραφές ΗΚΓ είναι φανταστικές. Η άσκηση αφορά την αναγνώριση κινδύνου και την επικοινωνία.'));
  for (const [key, ref] of Object.entries(kase.references)) {
    const steps = Object.values(kase.nodes).flatMap((node,i)=>node.source === key ? [i+1] : []);
    const link = el('a', {href:ref.url, target:'_blank', rel:'noopener noreferrer'}, ref.label);
    box.append(el('p', {}, (steps.length === 1 ? 'Βήμα ' : 'Βήματα ') + steps.join(', ') + ' · ', link, ' · ' + ref.section));
  }
  return el('details', {className:'compact-sources'},
    el('summary', {}, 'Πηγές και όρια της άσκησης'), box);
}

function caseHref(kase) {
  return 'cases.html?case=' + encodeURIComponent(kase.id);
}

export function matchesCaseWord(terms,word,resumable = false) {
  // A topic may mention continuity even when the learner has not started it.
  if (word === 'συνεχεια') return resumable;
  // BLS and ALS are distinct from PBLS and EPALS, including in course titles.
  if (/^(?:bls|als|ils|pbls|phtls)(?:-|$)/.test(word)) {
    return terms.split(/[^\p{L}\p{N}-]+/u).some(token => token.startsWith(word));
  }
  return terms.includes(word);
}

function library(entries, current) {
  const group = k => k.subject === 'eoppep' ? 6 : k.subject === 'skill' ? 5 : k.subject === 'seminar' ? 4 : k.subject === 'international' ? 3 : k.subject === 'level' ? 2 : Number(!!k.guided);
  const cases = [...entries].sort((a,b) => group(a)-group(b) || a.id.localeCompare(b.id));
  const menu = el('details', {className:'cs-library'},
    el('summary', {}, 'Όλα τα περιστατικά (' + cases.length + ')'));
  const items = el('nav', {}, ...cases.map(kase => {
    const label = caseLabel(kase);
    const saved = readCaseSession(kase.id);
    const active = saved && saved.revision === kase.revision && (saved.paused || resumeCase(kase, saved).path.length);
    const link = el('a', {href:caseHref(kase)},
      el('small', {}, label + (active ? ' · Συνέχεια' : '')), kase.title);
    if (active) link.dataset.resumable = 'true';
    if (kase.id === current.id) link.setAttribute('aria-current', 'page');
    return link;
  }));
  items.setAttribute('aria-label','Επιλογή περιστατικού');
  const search = el('input', {type:'search', className:'cs-find', placeholder:'Μάθημα ή περιστατικό', autocomplete:'off'});
  search.setAttribute('aria-label','Αναζήτηση μαθήματος ή περιστατικού');
  const status = el('p', {className:'cs-found', role:'status'});
  const plain = s => s.normalize('NFKD').replace(/[‐‑–—−]/gu,'-').replace(/\p{M}/gu,'').toLowerCase().replaceAll('ς','σ');
  const terms = cases.map(k => {
    const course = ['eoppep','skill','international','seminar'].includes(k.subject) ? k.nodes[k.start].lesson.title : '';
    return plain([k.id, k.title, k.topic, course, k.guided ? caseLabel(k) : 'BLS Βασική υποστήριξη ζωής'].join(' '));
  });
  search.addEventListener('input', () => {
    const words = plain(search.value.trim()).split(/\s+/);
    let count = 0;
    for (const [index, link] of Array.from(items.children).entries()) {
      link.hidden = !words.every(word => matchesCaseWord(terms[index],word,link.dataset.resumable === 'true'));
      if (!link.hidden) count++;
    }
    status.textContent = !search.value.trim() ? '' : count === 0 ? 'Δεν βρέθηκε περιστατικό.' :
      count === 1 ? '1 περιστατικό' : count + ' περιστατικά';
  });
  search.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' || event.isComposing) return;
    const first = items.querySelector('a:not([hidden])');
    if (first) {
      event.preventDefault();
      first.focus();
    }
  });
  items.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    search.focus();
    search.select();
  });
  menu.append(search, status, items);
  return menu;
}

function readings(node) {
  const list = el('dl', {className:'cs-readings'});
  for (const [label,text] of node.readings) {
    list.append(el('div', {}, el('dt', {}, label), el('dd', {}, text)));
  }
  return list;
}

function stepText(kase, node) {
  return kase.guided ? node.observation + ' ' + node.text : node.text;
}

function caseLabel(kase) {
  if (kase.subject === 'eoppep') return 'ΕΟΠΠΕΠ · ' + kase.nodes[kase.start].lesson.title;
  if (kase.subject === 'skill') return 'Δεξιότητες · ' + kase.nodes[kase.start].lesson.title;
  if (kase.subject === 'seminar') {
    const {seminar,unit} = kase.nodes[kase.start].lesson;
    const name = seminar === 'bls' ? 'BLS/AED' : seminar.toUpperCase();
    return 'Σεμινάρια · ' + name + ' · Ενότητα ' + unit;
  }
  if (kase.subject === 'international') return 'Διεθνές πρότυπο · Μάθημα ' + kase.id;
  if (kase.subject === 'level') {
    const name = kase.id === 'LV-specialist' ? 'Εξειδίκευση' : 'Επίπεδο ' + kase.id.slice(3);
    return 'Διεθνές πρότυπο · ' + name;
  }
  return kase.guided ? 'ΣΑΕΚ ' + kase.id.slice(2) : 'Βασική υποστήριξη ζωής';
}

function guidedDebrief(root, kase, state) {
  const list = el('ol');
  for (const id of state.trail) {
    const node = kase.nodes[id];
    const retry = state.revised?.includes(id);
    const correction = node.choices.some(c=>c.critical) ? 'Διορθώθηκε κρίσιμο λάθος' : 'Μετά από διόρθωση';
    const right = node.choices.find(c=>c.why);
    const row = el('li', {}, el('h4', {}, node.title),
      el('strong', {className:retry ? 'cs-revised' : ''}, retry ? correction : 'Με την πρώτη'),
      el('p', {}, right.label));
    if (retry) {
      row.append(el('p', {}, node.choices.find(c=>c.feedback).feedback));
      appendLesson(row,node);
    }
    list.append(row);
  }
  root.append(el('section', {className:'cs-debrief'}, el('h3', {}, 'Απολογισμός'), list));
}

function guidedStep(root, kase, state, passage, select, signal) {
  const node = kase.nodes[state.node];
  const ready = state.pending !== undefined;
  const number = state.steps + 1;
  const total = Object.keys(kase.nodes).length;
  const progress = el('progress', {max:total, value:state.steps + Number(ready)});
  progress.setAttribute('aria-label','Ολοκληρωμένα βήματα');
  root.append(el('div', {className:'cs-stage'},
    el('span', {className:'cs-step'}, 'Βήμα ' + number + ' από ' + total), progress),
    el('h3', {}, node.title));
  if (node.readings.length) root.append(readings(node));
  root.append(passage(casePoint(kase.id,state.node), stepText(kase,node), 'cs-text'));
  const list = el('div', {className:'cs-choices'});
  if (ready) {
    list.append(el('p', {className:'cs-picked'}, node.choices[state.pending].label));
  } else {
    node.choices.forEach((choice,i)=>{
      const button = el('button', {type:'button'}, choice.label);
      button.addEventListener('click',()=>select(i),{signal});
      list.append(button);
    });
  }
  root.append(list);
  if (state.feedback) {
    const critical = node.choices.some(c=>c.critical && c.explanationId === state.explanationId);
    const message = el('div', {className:ready ? 'cs-result' : 'cs-result cs-retry', tabIndex:-1},
      el('strong', {}, ready ? 'Σωστά' : critical ? 'Κρίσιμο λάθος · Δοκίμασε ξανά' : 'Δοκίμασε ξανά'), passage(state.explanationId,state.feedback));
    root.append(message);
    if (!ready) {
      appendLesson(message,node);
      const retry = el('button',{type:'button',className:'cs-reconsider'},'Πίσω στις επιλογές');
      retry.addEventListener('click',()=>list.querySelector('button').focus(),{signal});
      message.append(retry);
    } else {
      const next = el('button',{type:'button',className:'cs-again'},number===total ? 'Απολογισμός' : 'Συνέχεια');
      next.addEventListener('click',()=>select(node.choices.length),{signal});
      root.append(next);
    }
  }
  if (kase.id==='S-10') root.append(el('a',{className:'cs-back',href:'mentor-ecg.html#ecg-heading'},'Εργαστήριο ΗΚΓ'));
  finishLayout(root,kase,state);
}

function source(kase) {
  if (kase.guided) return references(kase);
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
    // Keep the latest observation beside the question on long level cases.
    list.reversed = kase.subject === 'level';
    for (const text of events) {
      const row = el('li', {}, text);
      if (list.reversed) list.prepend(row);
      else list.append(row);
    }
    const label = state.end ? 'Τελευταίο βήμα' : 'Τώρα';
    const latest = list.reversed ? list.firstElementChild : list.lastElementChild;
    latest.prepend(el('strong', {}, label));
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
  root.append(el('a', { className:'cs-back', href:caseHref(kase) }, 'Επιστροφή στο περιστατικό'));
  if (!kase.guided) root.append(passage('L-park-07', kase.intro, 'cs-intro'));
  for (const [step, node] of Object.entries(kase.nodes)) {
    const id = casePoint(kase.id, step);
    const group = el('details', { className: 'cs-group' },
      el('summary', {}, caseLocation(id).label + (node.title ? ' · ' + node.title : '')),
      passage(id, stepText(kase,node), 'cs-text'));
    if (node.readings?.length) group.append(readings(node));
    for (const choice of node.choices) {
      const outcome = choice.next ? 'Συνέχεια' : choice.end === 'safe' ? 'Ασφαλές τέλος'
        : choice.end === 'critical' || choice.critical ? 'Κρίσιμο λάθος' : 'Νέα προσπάθεια';
      const option = el('div', { className:'cs-option' },
        el('strong', {}, outcome), el('div', {}, '«' + choice.label + '»'));
      if (choice.explanationId) option.append(passage(choice.explanationId, choice.feedback || choice.why));
      group.append(option);
    }
    appendLesson(group, node);
    root.append(group);
  }
  if (!kase.guided) root.append(debrief(kase, passage));
  root.append(source(kase));
}

export async function mountCases(root, dataUrl) {
  let data;
  try { data = await (await fetch(dataUrl)).json(); } catch { root.textContent = 'Δεν φορτώθηκαν τα περιστατικά. Δοκίμασε ξανά.'; return; }
  const targetCase = point => point?.caseId || (point ? data.cases[0].id : null);
  const selected = new URLSearchParams(location.search).get('case');
  const requested = targetCase(caseLocation(location.hash.slice(1))) || selected ||
    (location.hash === '#review' ? data.cases[0].id : readCaseSession()?.id);
  const kase = data.cases.find(item=>item.id === requested) || data.cases[0];
  // Make a resumed exercise stable across reloads, even after it ends.
  if (!selected && kase.guided && !location.hash) {
    history.replaceState(history.state,'',caseHref(kase));
  }
  let scope = noteScope();
  const saved = readCaseSession(kase.id);
  let { state, path } = resumeCase(kase, saved);
  let paused = saved?.paused === true && saved.revision === kase.revision && path.length === saved.path.length;
  if (saved && !path.length && !paused) forgetCase(kase.id);
  let controller;

  function resetCase() {
    scope = noteScope();
    state = startState(kase);
    path = [];
    paused = false;
    forgetCase(kase.id);
    paint();
  }

  const select = i => {
    // The other tab may have switched account before its storage event arrives.
    if (scope !== noteScope()) return resetCase();
    state = choose(kase, state, i);
    if (state.end) {
      path = [];
      recordEnding(kase, state);
    } else if (path.length <= 500) path.push(i);
    saveCaseSession(kase, path);
    paint();
    (root.querySelector('.cs-result') || root.querySelector('h2')).focus();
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
    const current = data.cases.find(item=>item.id === targetCase(target)) || kase;
    const heading = el('h2', {className:'cs-title',tabIndex:-1}, current.title);
    const head = el('div', {className:'cs-heading'}, heading);
    root.replaceChildren(head);
    if (!reading) {
      const tools = el('div',{className:'cs-tools'}, library(data.cases,kase));
      if (!state.end) {
        const pause = el('button',{type:'button',className:'cs-pause'}, paused ? 'Συνέχεια' : 'Παύση');
        pause.addEventListener('click',()=>{
          if (scope !== noteScope()) return resetCase();
          paused = !paused;
          saveCaseSession(kase,path,paused);
          paint();
          (paused ? root.querySelector('.cs-pause') : root.querySelector('h2')).focus();
        },{signal:controller.signal});
        tools.append(pause);
      }
      root.prepend(tools);
    }
    if (current.guided) head.prepend(el('p',{className:'cs-topic'},caseLabel(current) + ' · ' + current.topic));
    root.dataset.subject = current.subject || '';
    const lead = document.getElementById('caseLead');
    if (lead) lead.textContent = current.guided
      ? 'Φανταστική άσκηση. Στο πεδίο ισχύουν τα πρωτόκολλα της υπηρεσίας σου.'
      : reading ? 'Ανασκόπηση περιστατικού' : 'Διάλεξε τι κάνεις σε κάθε βήμα.';
    if (reading) {
      reviewCase(root, current, passage);
      return;
    }
    if (paused) {
      root.append(el('p',{role:'status'},'Η άσκηση είναι σε παύση.'), source(kase));
      return;
    }
    if (kase.guided && !state.end) {
      guidedStep(root,kase,state,passage,select,controller.signal);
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
    root.append(el('p', { className: 'cs-end ' + (safe ? 'safe' : 'critical'), role: 'status' }, safe ? (kase.guided ? 'Ολοκλήρωσες την άσκηση' : 'Ασφαλές τέλος') : 'Κρίσιμο λάθος'));
    if (kase.guided) guidedDebrief(root,kase,state);
    else {
      root.append(passage(state.explanationId, state.why));
      appendLesson(root, kase.nodes[state.node]);
    }
    if (!kase.guided && state.slips) root.append(el('p', { className: 'cs-slips' }, 'Διόρθωσες ' + state.slips + (state.slips === 1 ? ' επιλογή' : ' επιλογές') + ' στη διαδρομή.'));
    const again = el('button', { type: 'button', className: 'cs-again', textContent: 'Δοκίμασε ξανά' });
    again.addEventListener('click', () => {
      resetCase();
      root.querySelector('h2').focus();
    }, {signal:controller.signal});
    if (!kase.guided) root.append(debrief(kase, passage));
    root.append(el('a', { className:'cs-back', href:'#review' }, 'Εξηγήσεις ανά βήμα'),
      again, el('a', { className: 'cs-back', href: 'practice.html' }, 'Πίσω στην Εξάσκηση'));
    finishLayout(root, kase, state);
  }

  function navigate() {
    paint();
    const target = caseLocation(location.hash.slice(1));
    if (target) {
      const row = root.querySelector('#' + target.id + ' .gs-passage');
      const group = row?.closest('.cs-group');
      if (group) group.open = true;
      if (row) revealNote(row);
    }
    else if (location.hash === '#review') root.querySelector('h2').focus();
  }
  navigate();
  window.addEventListener('hashchange', navigate);
  function refresh() {
    // The local note editor paints its own change. Keep the open step and focus.
    if (document.querySelector('#lsNoteSheet[open]')) return;
    const expanded = [...root.querySelectorAll('details')].map(group => group.open);
    paint();
    root.querySelectorAll('details').forEach((group, i) => { group.open = !!expanded[i]; });
  }
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  window.addEventListener('ekab:progress-changed', refresh);
  watchNoteScope(resetCase);
}
