/* Διασωστική Σπουδή — lab guide, shared by every skills lab.
 * 1. "Τι κάνεις εδώ": one card under the title with the goal, three steps and a Ξεκίνα button.
 * 2. One exercise at a time (skills labs): "Άσκηση 2 από 3" with step dots, ‹ Προηγούμενη / Επόμενη ›,
 *    and at the end "Επόμενη υποενότητα ›". Nothing is removed: the exercises are the lab's own, only paced.
 * 3. A "Τώρα:" line that always says what to do next.
 * Exposes window.EkabLabGuide.show(exerciseId) for the browser checks.
 */
const page = /anatomy-3d\/(index\.html)?$/.test(location.pathname) ? 'anatomy-3d' : location.pathname.split('/').pop();
const LABS = {
  'mentor-airway.html': { goal: 'Μαθαίνεις τον αεραγωγό με ασκήσεις πάνω σε εικόνες: αντιστοίχιση δομών, σωστή σειρά και σωστό/λάθος.', steps: ['Διάλεξε υποενότητα (ξεκίνα από την 1).', 'Λύσε την άσκηση και πάτα «Έλεγχος» — βλέπεις αμέσως τι ήταν σωστό και γιατί.', 'Πάτα «Επόμενη άσκηση». Στο τέλος περνάς στην επόμενη υποενότητα.'] },
  'mentor-auscultation.html': { goal: 'Ακούς πραγματικές ηχογραφήσεις αναπνοής και καρδιάς και μαθαίνεις να τις αναγνωρίζεις.', steps: ['Βάλε ακουστικά και διάλεξε υποενότητα.', 'Άκου κάθε απόσπασμα, διάλεξε τι ακούς και πάτα «Έλεγχος».', 'Διάβασε την εξήγηση και προχώρα στην επόμενη άσκηση.'] },
  'mentor-equipment.html': { goal: 'Αναγνωρίζεις τον εξοπλισμό του ασθενοφόρου από φωτογραφίες και μαθαίνεις τον έλεγχο και τη χρήση του.', steps: ['Διάλεξε υποενότητα.', 'Δες κάθε φωτογραφία, διάλεξε τι είναι και πάτα «Έλεγχος».', 'Προχώρα στην επόμενη άσκηση· στο τέλος στην επόμενη υποενότητα.'] },
  'mentor-vitals.html': { goal: 'Μετράς και ερμηνεύεις ζωτικά σημεία πάνω σε εκπαιδευτικό monitor με συνθετικά δεδομένα.', steps: ['Διάλεξε ζωτικό σημείο (π.χ. Σφυγμός).', 'Λύσε την άσκηση (π.χ. μέτρα τους παλμούς στη λωρίδα) και πάτα τον έλεγχο· το monitor δείχνει τα δεδομένα.', 'Συνέχισε στο «Έλεγχος» και στην «Παράδοση».'], start: '#vs-workspace .b-stepbar' },
  'mentor-handover.html': { start: '.b-stepbar', goal: 'Διαβάζεις ένα συνθετικό περιστατικό και εξασκείσαι στη σωστή καταγραφή και παράδοση του ασθενή.', steps: ['Διάλεξε περιστατικό και υποενότητα (ξεκίνα από την 1).', 'Διάβασε την αφήγηση και συμπλήρωσε τα στοιχεία· πάτα «Έλεγχος».', 'Προχώρα στην επόμενη υποενότητα, ως τη μεταβίβαση ευθύνης.'] },
  'anatomy-3d': { goal: 'Εξερευνάς το ανθρώπινο σώμα σε 3D και ελέγχεις τι θυμάσαι, με ελληνικές ονομασίες.', steps: ['Σύρε για να γυρίσεις το σώμα και πάτα ένα μέρος: βλέπεις το όνομα και τα σημαντικά.', 'Με «Άνοιγμα» ή δύο γρήγορα πατήματα ανοίγει σε κομμάτια· με «Κατηγορίες» βρίσκεις όποιο θέλεις.', 'Η «Ξενάγηση» σου τα λέει με φωνή και η «Εξάσκηση» σε ρωτά.'], start: '#whole-body' },
  'mentor-ecg.html': { goal: 'Αναγνωρίζεις καρδιακούς ρυθμούς σε εκπαιδευτικό monitor και μετράς συχνότητα σε λωρίδα ΗΚΓ.', steps: ['Πάτα «Επόμενο περιστατικό» — εμφανίζεται ένας ρυθμός στο monitor.', 'Διάλεξε τον ρυθμό από τη λίστα και πάτα «Έλεγχος απάντησης».', 'Πιο κάτω: μέτρησε τα QRS στη λωρίδα 6 δευτερολέπτων.'], start: '#next-case,#ecg-advanced-frame' }
};
const cfg = LABS[page];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const INTRO_KEY = 'ekab.lab.intro.' + page;

function intro() {
  if (!cfg || document.querySelector('.b-labintro')) return;
  const title = document.querySelector('main .b-page-title, main h1'); if (!title) return;
  const card = el('section', 'b-labintro'); card.setAttribute('aria-label', 'Τι κάνεις εδώ');
  const head = el('div', 'b-labintro-head'); head.append(el('h2', '', 'Τι κάνεις εδώ'));
  const toggle = el('button', 'b-labintro-toggle', 'Απόκρυψη'); toggle.type = 'button'; head.append(toggle);
  const body = el('div', 'b-labintro-body');
  body.id = 'labGuideSteps';
  toggle.setAttribute('aria-controls', body.id);
  const goal = el('p', 'b-labintro-goal', cfg.goal);
  const ol = el('ol', 'b-labintro-steps');
  const paintSteps = steps => ol.replaceChildren(...steps.map(s => el('li', '', s)));
  paintSteps(cfg.steps);
  body.append(goal, ol);
  // The atlas can arrive before the guide or later, after WebGL fails.
  const atlas = () => page === 'anatomy-3d' && document.getElementById('anatomy-fallback');
  if (page === 'anatomy-3d') {
    const observer = new MutationObserver(syncAtlas);
    function syncAtlas() {
      if (!atlas()) return;
      observer.disconnect();
      goal.textContent = 'Μελέτησε το σώμα με τις εικόνες του άτλαντα 2D.';
      paintSteps(['Γράψε στην αναζήτηση το όνομα μιας δομής ή δες τη λίστα.',
        'Διάβασε πού βρίσκεται η δομή και πάτησε την εικόνα.',
        'Πάτησε «Μεγέθυνση» για λεπτομέρειες και «Κλείσιμο» για να επιστρέψεις.']);
    }
    observer.observe(document.getElementById('base-anatomy') || document.body, { childList: true });
    syncAtlas();
  }
  const go = el('button', 'b-btn b-labintro-go', 'Ξεκίνα'); go.type = 'button'; body.append(go);
  card.append(head, body);
  (title.closest('header') || title).after(card);
  // Closed until the student asks for it («Πώς δουλεύει»); «Απόκρυψη» closes it again and the choice is remembered.
  let collapsed = true; try { collapsed = localStorage.getItem(INTRO_KEY) !== 'shown'; } catch {}
  const set = c => {
    card.classList.toggle('collapsed', c);
    toggle.setAttribute('aria-expanded', String(!c));
    toggle.textContent = c ? (page === 'anatomy-3d' ? 'Οδηγός σε 3 βήματα' : 'Πώς δουλεύει') : 'Απόκρυψη';
    try { localStorage.setItem(INTRO_KEY, c ? 'hidden' : 'shown'); } catch { /* Optional preference. */ }
  };
  set(collapsed);
  toggle.addEventListener('click', () => set(!card.classList.contains('collapsed')));
  go.addEventListener('click', () => {
    set(true);
    const target = (page === 'anatomy-3d' && document.querySelector('#anatomy-fallback input')) || (cfg.start && document.querySelector(cfg.start)) || document.querySelector('.b-labnow') || document.querySelector('#sl-exercise,#hl-exercise,#vs-workspace,.vs-content');
    target?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    if (!target) { toggle.focus(); return; }
    const controls = target.querySelectorAll('select,input,button:not(.b-labstep):not(.lab-report):not(.gs-more):not(.ls-note),textarea,a[href]');
    const first = Array.from(controls).find(e => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility === 'visible');
    if (!first && target.tabIndex < 0 && !target.hasAttribute('tabindex')) target.tabIndex = -1;
    (first || target).focus({ preventScroll: true });
  });
}

/* --- one exercise at a time (skills labs: #sl-exercise > section.sl-ex) --- */
let current = 0;
function exercises() { return [...document.querySelectorAll('#sl-exercise > section.sl-ex')]; }
function topicButtons() { return [...document.querySelectorAll('#sl-topic-nav button')]; }
function show(i) {
  const list = exercises(); if (!list.length) return;
  current = Math.max(0, Math.min(list.length - 1, i));
  list.forEach((s, k) => { s.hidden = k !== current; });
  renderBar();
}
function labRecords() { try { return JSON.parse(localStorage.getItem('ekab.labs.v1') || '{}') || {}; } catch { return {}; } }
function selectStep(index) {
  show(index);
  const bar = document.querySelector('#sl-exercise > .b-labnow');
  bar?.querySelector('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
  bar?.scrollIntoView({ block: 'start', behavior: 'instant' });
}
function stepKey(event, index, length) {
  const keys = { ArrowRight: (index + 1) % length, ArrowLeft: (index + length - 1) % length, Home: 0, End: length - 1 };
  if (event.altKey || event.ctrlKey || event.metaKey || !Object.hasOwn(keys, event.key)) return;
  event.preventDefault();
  selectStep(keys[event.key]);
}
function renderBar() {
  const box = document.getElementById('sl-exercise'), list = exercises(); if (!box || !list.length) return;
  let top = box.querySelector(':scope > .b-labnow'), bottom = box.querySelector(':scope > .b-labnav');
  if (!top) { top = el('div', 'b-labnow'); box.prepend(top); }
  if (!bottom) { bottom = el('div', 'b-labnav'); box.append(bottom); }
  const sec = list[current], h = sec.querySelector('h3'), done = !!sec.querySelector('.sl-verdict');
  const topics = topicButtons(), ti = topics.findIndex(b => b.getAttribute('aria-current') === 'true');
  top.replaceChildren();
  const line = el('p', 'b-labnow-line');
  line.append(el('span', 'b-labnow-k', 'Άσκηση ' + (current + 1) + ' από ' + list.length), el('span', '', ti >= 0 ? ' · Υποενότητα ' + (ti + 1) + ' από ' + topics.length : ''));
  const dots = el('div', 'b-labsteps'); dots.setAttribute('role', 'tablist'); dots.setAttribute('aria-label', 'Ασκήσεις');
  const rec = labRecords();
  list.forEach((section, k) => {
    const record = rec[page + '#' + section.dataset.exercise];
    const completed = section.querySelector('.sl-verdict') || record?.last === 1;
    const tab = el('button', 'b-labstep', String(k + 1));
    tab.type = 'button';
    tab.classList.toggle('on', k === current);
    tab.classList.toggle('done', !!completed);
    tab.classList.toggle('weak', !completed && !!record);
    tab.tabIndex = k === current ? 0 : -1;
    tab.id = 'lab-step-' + k;
    section.id ||= 'lab-panel-' + k;
    section.setAttribute('role', 'tabpanel');
    section.setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', section.id);
    tab.setAttribute('aria-selected', String(k === current));
    tab.setAttribute('aria-label', 'Άσκηση ' + (k + 1));
    tab.dataset.exercise = section.dataset.exercise || '';
    tab.addEventListener('click', () => selectStep(k));
    tab.addEventListener('keydown', event => stepKey(event, k, list.length));
    dots.append(tab);
  });
  const now = el('p', 'b-labnow-do'); now.append(el('b', '', 'Τώρα: '), document.createTextNode(done ? 'δες την εξήγηση και πάτα «Επόμενη».' : (h ? h.textContent.replace(/^\d+\.\s*/, '') : 'λύσε την άσκηση') + ' Μετά πάτα «Έλεγχος».'));
  top.append(line, dots);
  // The skills reader keeps a selectable prompt with each exercise.
  if (done || !h?.closest('.sl-reading')) top.append(now);
  bottom.replaceChildren();
  const prev = el('button', 'b-labnav-prev', '‹ Προηγούμενη'); prev.type = 'button'; prev.disabled = current === 0; prev.addEventListener('click', () => selectStep(current - 1));
  let next;
  if (current < list.length - 1) { next = el('button', 'b-btn' + (done ? '' : ' ghost'), 'Επόμενη άσκηση ›'); next.addEventListener('click', () => selectStep(current + 1)); }
  else if (ti >= 0 && ti < topics.length - 1) { next = el('button', 'b-btn' + (done ? '' : ' ghost'), 'Επόμενη υποενότητα ›'); next.addEventListener('click', () => { topics[ti + 1].click(); }); }
  else { next = el('span', 'b-labnav-end', done ? 'Ολοκλήρωσες το εργαστήριο.' : ''); }
  if (next.tagName === 'BUTTON') next.type = 'button';
  bottom.append(prev, next);
}
function watchSkills(tries = 0) {
  const box = document.getElementById('sl-exercise');
  if (!box) { if (tries < 60 && document.querySelector('#sl-app,#sl-topic-nav,[id^="sl-"]')) setTimeout(() => watchSkills(tries + 1), 100); else if (tries < 60) setTimeout(() => watchSkills(tries + 1), 100); return; }
  if (box.dataset.guided) return; box.dataset.guided = '1';
  compactTopics(document.getElementById('sl-topic-nav'));
  let last = null;
  const sync = () => {
    const list = exercises(); const sig = list[0];
    if (sig && sig !== last) { last = sig; const requested = box.dataset.resumeExercise || want; want = ''; delete box.dataset.resumeExercise; let k = requested ? list.findIndex(x => x.dataset.exercise === requested) : -1;
      // adaptive start: the first exercise never done, else the one with the weakest last score (below 100%)
      if (k < 0) { const rec = labRecords(); const score = x => { const r = rec[page + '#' + x.dataset.exercise]; return r ? r.last : -1; };
        const order = list.map((x, i) => [i, score(x)]).filter(([, v]) => v < 1).sort((a, b) => a[1] - b[1]); k = order.length ? order[0][0] : 0; }
      current = 0; show(k); }
    else if (list.length) renderBar();
  };
  // Loading a sound graph also changes text inside an exercise. Replacing
  // the buttons for that update would discard focus or an in-progress tap.
  const affectsSteps = mutation => [...mutation.addedNodes, ...mutation.removedNodes].some(node =>
    node.matches?.('section.sl-ex, .sl-verdict') || node.querySelector?.('.sl-verdict'));
  new MutationObserver(changes => {
    if (changes.some(affectsSteps)) sync();
  }).observe(box, { childList: true, subtree: true });
  sync();
}


/* --- Ζωτικά and Παράδοση: they already show one step / one subsection at a time; add the same 'Τώρα' bar and a
   clear next button (step → next step → next subsection). --- */
function stepBar({ host, before, label, now, next, nextLabel, done }) {
  let bar = host.querySelector(':scope > .b-labnow.b-stepbar');
  if (!bar) { bar = el('div', 'b-labnow b-stepbar'); before ? before.before(bar) : host.prepend(bar); }
  bar.replaceChildren();
  const line = el('p', 'b-labnow-line'); line.append(el('span', 'b-labnow-k', label)); bar.append(line);
  const n = el('p', 'b-labnow-do'); n.append(el('b', '', 'Τώρα: '), document.createTextNode(now)); bar.append(n);
  let nav = host.querySelector(':scope > .b-labnav.b-stepnav');
  if (!nav) { nav = el('div', 'b-labnav b-stepnav'); host.append(nav); }
  nav.replaceChildren(el('span', ''));
  if (next) { const b = el('button', 'b-btn', nextLabel); b.type = 'button'; b.addEventListener('click', () => { next(); host.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); nav.append(b); }
  else nav.append(el('span', 'b-labnav-end', done || ''));
}
const VS_NOW = { practice: 'λύσε την άσκηση και έλεγξε την απάντηση.', quiz: 'απάντησε στις ερωτήσεις και πάτα «Έλεγχος επιλογών».', handover: 'συμπλήρωσε την καταγραφή και την παράδοση και πάτα τον έλεγχο.' };
function watchVitals() {
  const ws = document.getElementById('vs-workspace'); if (!ws || ws.dataset.guided) return; ws.dataset.guided = '1';
  const sync = () => {
    const steps = [...document.querySelectorAll('[data-vs-step]')], cur = ws.dataset.step || 'practice', k = steps.findIndex(b => b.dataset.vsStep === cur);
    const topics = [...document.querySelectorAll('#vs-topic-nav button')], ti = topics.findIndex(b => b.getAttribute('aria-current') === 'true');
    const nextStep = steps[k + 1], nextTopic = topics[ti + 1];
    stepBar({ host: ws, before: ws.querySelector('.vs-step-nav')?.nextElementSibling, label: `Βήμα ${k + 1} από ${steps.length} · ${(topics[ti]?.textContent || '').trim()}${ti >= 0 ? ` (${ti + 1} από ${topics.length})` : ''}`,
      now: VS_NOW[cur] || 'λύσε την άσκηση.', next: nextStep ? () => nextStep.click() : nextTopic ? () => nextTopic.click() : null,
      nextLabel: nextStep ? 'Επόμενο βήμα ›' : 'Επόμενο ζωτικό σημείο ›', done: 'Ολοκλήρωσες το εργαστήριο.' });
  };
  new MutationObserver(sync).observe(ws, { attributes: true, attributeFilter: ['data-step', 'data-topic'] });
  sync();
}
function watchHandover() {
  const box = document.getElementById('hl-exercise'); if (!box || box.dataset.guided) return; box.dataset.guided = '1';
  const panel = box.closest('.vs-panel') || box.parentElement;
  const sync = () => {
    const topics = [...document.querySelectorAll('#hl-topic-nav button')], ti = topics.findIndex(b => b.getAttribute('aria-current') === 'true'), nt = topics[ti + 1];
    const goal = (document.getElementById('hl-goal')?.textContent || '').trim();
    stepBar({ host: panel, before: panel.querySelector('.vs-panel-heading')?.nextElementSibling, label: `Υποενότητα ${ti + 1} από ${topics.length}`,
      now: (goal ? goal.replace(/\.$/, '') + '. ' : '') + 'Συμπλήρωσε και πάτα τον μπλε έλεγχο.', next: nt ? () => nt.click() : null, nextLabel: 'Επόμενη υποενότητα ›', done: 'Ολοκλήρωσες το εργαστήριο.' });
  };
  new MutationObserver(ms => { if (ms.some(m => m.target.id === 'hl-index' || m.target.parentElement?.id === 'hl-index')) sync(); }).observe(document.getElementById('hl-index') || box, { childList: true, characterData: true, subtree: true });
  sync();
}
function watchOthers(tries = 0) { if (document.getElementById('vs-workspace')) watchVitals(); if (document.getElementById('hl-exercise')) watchHandover(); else if (tries < 40) setTimeout(() => watchOthers(tries + 1), 100); }
let want = '';
window.EkabLabGuide = Object.freeze({ show(id) { want = id; const k = exercises().findIndex(s => s.dataset.exercise === id); if (k >= 0) show(k); } });
function compactTopics(nav) {
  const panel = nav.closest('.vs-aside');
  const layout = panel.closest('.vs-layout');
  const progress = panel.querySelector('.vs-session');
  if (!progress || !layout) return;
  const narrow = matchMedia('(max-width: 999px)');
  function alignTopic() {
    if (!narrow.matches || !nav.offsetWidth) return;
    const active = nav.querySelector('[aria-current="true"]');
    if (!active) return;
    const item = active.getBoundingClientRect();
    const row = nav.getBoundingClientRect();
    // Move only the topic row, never the reader's vertical position.
    if (item.left < row.left || item.right > row.right) {
      const scale = row.width / nav.offsetWidth;
      nav.scrollLeft += (item.left + item.right - row.left - row.right) / (2 * scale);
    }
  }
  function placeProgress() {
    const focused = document.activeElement;
    const restore = progress.contains(focused);
    (narrow.matches ? layout : panel).append(progress);
    if (restore) focused.focus({ preventScroll: true });
    alignTopic();
  }
  narrow.addEventListener('change', placeProgress);
  placeProgress();
  if ('ResizeObserver' in window) new ResizeObserver(alignTopic).observe(nav);
  new MutationObserver(alignTopic).observe(nav, { subtree: true, childList: true, attributeFilter: ['aria-current'] });
}

const start = () => {
  intro(); watchSkills(); watchOthers();
  const nav = document.querySelector('#vs-topic-nav,#hl-topic-nav');
  if (nav) compactTopics(nav);
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
setTimeout(intro, 900); // after the shell marks the page title
