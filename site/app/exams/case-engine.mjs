/**
 * B5: a branching practice case. The player reads one step at a time and picks what to do. A wrong choice that is not
 * dangerous gives feedback and lets the user choose again; a critical error ends the case with the reason; a safe
 * ending ends it well. Every ending shows the steps of the guideline and offers a new try. The cases are imaginary,
 * contain no patient data and are not an official protocol. The current tab retains an unfinished decision path. Only counts of tries and safe endings persist on
 * this device (key ekab.cases.v1).
 */
import { casePoint } from '../../services/report/lab-points.mjs';
import { exerciseButton } from '../../services/report/lab-button.mjs?v=3';
const KEY = 'ekab.cases.v1';

export const startState = (kase) => ({ node: kase.start, steps: 0, slips: 0, end: null, why: '', feedback: '' });

// One choice: returns the new state. A choice with `next` moves on, with `end` finishes, with only `feedback` stays.
export function choose(kase, state, index) {
  const node = kase.nodes[state.node];
  const pick = node?.choices?.[index];
  if (!pick || state.end) return state;
  if (pick.end) return { ...state, end: pick.end, why: pick.why || '', feedback: '' };
  if (pick.next) return { ...state, node: pick.next, steps: state.steps + 1, feedback: '' };
  return { ...state, slips: state.slips + 1, feedback: pick.feedback || 'Σκέψου ξανά.' };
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

// Every node that a choice points at exists, and every node can reach an ending (used by the test).
export function checkCase(kase) {
  const problems = [];
  const ids = new Set(Object.keys(kase.nodes));
  if (!ids.has(kase.start)) problems.push('start');
  for (const [id, node] of Object.entries(kase.nodes)) {
    for (const c of node.choices || []) {
      if (c.next && !ids.has(c.next)) problems.push(`${id}→${c.next}`);
      if (!c.next && !c.end && !c.feedback) problems.push(`${id}: choice without result`);
    }
  }
  const reach = (id, seen = new Set()) => {
    if (seen.has(id)) return false; seen.add(id);
    return (kase.nodes[id]?.choices || []).some((c) => c.end === 'safe' || (c.next && reach(c.next, seen)));
  };
  if (!reach(kase.start)) problems.push('no safe ending');
  return problems;
}

const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const put = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage may be blocked */ } };

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export async function mountCases(root, dataUrl) {
  let data;
  try { data = await (await fetch(dataUrl)).json(); } catch { root.textContent = 'Δεν φορτώθηκαν τα περιστατικά. Δοκίμασε ξανά.'; return; }
  const kase = data.cases[0];
  let { state, path } = restore(kase);
  const paint = () => {
    root.replaceChildren();
    root.append(el('h2', { tabIndex: -1 }, kase.title));
    root.dataset.subject = kase.subject || '';
    const point = casePoint(kase.id, state.node);
    const flag = () => {
      if (point) exerciseButton(root.lastElementChild, point, kase.title);
    };
    if (!state.end) {
      if (state.steps === 0 && !state.feedback) root.append(el('p', { className: 'cs-intro' }, kase.intro));
      const node = kase.nodes[state.node];
      root.append(el('p', { className: 'cs-step', role: 'status' }, `Βήμα ${state.steps + 1}`));
      root.append(el('p', { className: 'cs-text' }, node.text));
      if (state.feedback) root.append(el('p', { className: 'cs-feedback', role: 'alert' }, state.feedback));
      flag();
      const list = el('div', { className: 'cs-choices' });
      node.choices.forEach((c, i) => {
        const b = el('button', { type: 'button', textContent: c.label });
        b.addEventListener('click', () => {
          state = choose(kase, state, i);
          if (state.end) path = [];
          else if (path.length <= 500) path.push(i);
          savePath(kase, path);
          paint();
          root.querySelector('h2').focus();
        });
        list.append(b);
      });
      root.append(list);
      return;
    }
    const safe = state.end === 'safe';
    root.append(el('p', { className: `cs-end ${safe ? 'safe' : 'critical'}`, role: 'status' }, safe ? 'Ασφαλές τέλος' : 'Κρίσιμο λάθος'));
    root.append(el('p', {}, state.why));
    flag();
    if (state.slips) root.append(el('p', { className: 'cs-slips' }, `Διόρθωσες ${state.slips} ${state.slips === 1 ? 'επιλογή' : 'επιλογές'} στη διαδρομή.`));
    const deb = el('div', { className: 'cs-debrief' }, el('h3', {}, 'Απολογισμός: τα βήματα της οδηγίας'));
    deb.append(el('ul', {}, ...kase.debrief.map((t) => el('li', {}, t))));
    root.append(deb);
    const again = el('button', { type: 'button', className: 'cs-again', textContent: 'Δοκίμασε ξανά' });
    again.addEventListener('click', () => { state = startState(kase); path = []; savePath(kase, path); paint(); root.querySelector('h2').focus(); });
    root.append(again, el('a', { className: 'cs-back', href: 'practice.html' }, 'Πίσω στην Εξάσκηση'));
    const reference = el('a', { href: kase.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, kase.source);
    root.append(el('details', { className: 'compact-sources' },
      el('summary', {}, 'Πηγή του περιστατικού'),
      el('div', { className: 'compact-sources-body cs-src' }, reference)));
    const all = get(); const mine = all[kase.id] || { tries: 0, safe: 0 };
    mine.tries += 1; if (safe) mine.safe += 1; all[kase.id] = mine; put(all);
  };
  paint();
}
