/**
 * R4-33…R4-37: step-by-step guide for the final assignment. Draft saved on this device after every change
 * (`ekab.assignment.v1`). Three suggestions (easy / medium / demanding), tasks not given before first (duplicates are allowed).
 * Submission by e-mail with a ready subject and a code; the user attaches the file himself.
 * The review arrives separately by email and opens locally. Only the student can declare dispatch. Opening mail never confirms receipt.
 */
// The project's own assignments inbox (owner decision R4-36). Written in two parts so scrapers do not pick it up from the source.
export const TO = ['diasostikii+ergasies', 'gmail.com'].join('@');
const KEY = 'ekab.assignment.v1';
export const STEPS = ['Θέμα', 'Ερώτημα', 'Πηγές', 'Κείμενο', 'Παραπομπές', 'Έλεγχος', 'Υποβολή'];

export const LEVELS = { easy: 'Εύκολη', medium: 'Μέτρια', hard: 'Απαιτητική' };

/** One suggestion per difficulty; tasks not given before come first, a repeat is allowed when all were given. */
export function suggest(data, given = [], n = 3, rnd = Math.random, seen = new Set()) {
  const used = new Set(given);
  return Object.keys(LEVELS).slice(0, n).flatMap(diff => {
    const pool = data.tasks.filter(t => t.difficulty === diff);
    if (!pool.length) return [];
    const fresh = pool.filter(t => !used.has(t.id));
    const candidates = fresh.length ? fresh : pool;
    const unseen = candidates.filter(t => !seen.has(t.id));
    const choices = unseen.length ? unseen : candidates;
    return [choices[Math.floor(rnd() * choices.length)]];
  });
}

/** Keep the selected topic in view on reopening. Browsing does not mark a topic as assigned. */
export function topicChoices(data, draft, rnd = Math.random) {
  const seen = new Set();
  const selected = data.tasks.find(t => t.id === draft.taskId);
  let current = suggest(data, draft.given, 3, rnd).map(t =>
    t.difficulty === selected?.difficulty ? selected : t);
  return function choices(rotate = false) {
    if (rotate) {
      for (const t of current) seen.add(t.id);
      for (const task of current) {
        const pool = data.tasks.filter(t => t.difficulty === task.difficulty);
        const fresh = pool.filter(t => !draft.given.includes(t.id));
        const active = fresh.length ? fresh : pool;
        if (active.every(t => seen.has(t.id))) {
          for (const t of pool) seen.delete(t.id);
          seen.add(task.id);
        }
      }
      current = suggest(data, draft.given, 3, rnd, seen);
    }
    return current;
  };
}

export function selectTopic(draft, task, approve) {
  if (draft.taskId === task.id) return false;
  if ((draft.topic.trim() || draft.question.trim() || draft.confirmed) && !approve()) return false;
  draft.taskId = task.id;
  draft.topic = task.title;
  draft.question = task.group ? task.group + ' · ' + task.brief : task.brief;
  draft.code = '';
  draft.confirmed = false;
  draft.checks = {};
  if (!draft.given.includes(task.id)) draft.given.push(task.id);
  return true;
}

export function makeCode(now = Date.now(), rnd = Math.random) {
  const a = now.toString(36).slice(-4).toUpperCase(), b = Math.floor(rnd() * 36 ** 4).toString(36).toUpperCase().padStart(4, '0');
  return `ΕΡ-${a}-${b}`;
}

export const subject = ({ path, level, topic, code }) => `[Εργασία] ${path}, ${level}, ${topic}, ${code}`;

export function mailtoLink(d) {
  const body = `Στέλνω την εργασία μου.\n\nΔιαδρομή: ${d.path}\nΕπίπεδο: ${d.level}\nΘέμα: ${d.topic}\nΕρώτημα: ${d.question}\nΚωδικός: ${d.code}\n\nΠροσοχή: επισύναψε το αρχείο της εργασίας πριν στείλεις το μήνυμα.`;
  return `mailto:${TO}?subject=${encodeURIComponent(subject(d))}&body=${encodeURIComponent(body)}`;
}

export const wordCount = (s) => (String(s).trim().match(/\S+/g) || []).length;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export function readyForEmail(d, checklist) {
  return Boolean(d.topic.trim() && d.question.trim() && checklist.length && checklist.every((_, i) => d.checks[i] === true));
}

export function readDraft(raw) {
  const d = { revision: '', step: 0, path: 'ΣΑΕΚ', level: 'Επίπεδο 1', topic: '', taskId: '', question: '', sources: '', text: '', refs: '', checks: {}, code: '', confirmed: false, given: [] };
  if (!raw) return d;
  const saved = JSON.parse(raw);
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Invalid draft');
  if (fields.some(key => key in saved && typeof saved[key] !== 'string')) throw new Error('Invalid draft field');
  for (const key of Object.keys(d)) {
    if (typeof d[key] === 'string' && typeof saved[key] === 'string') d[key] = saved[key];
  }
  if (Number.isInteger(saved.step) && STEPS[saved.step]) d.step = saved.step;
  if (Array.isArray(saved.given)) d.given = saved.given.filter(id => typeof id === 'string');
  if (saved.checks && typeof saved.checks === 'object') d.checks = { ...saved.checks };
  d.confirmed = saved.confirmed === true;
  return d;
}

export function printSections(d) {
  return [['Ερώτημα', d.question], ['Κείμενο', d.text], ['Πηγές', d.sources], ['Παραπομπές', d.refs]].filter(([, v]) => v.trim());
}

function printPaper(d) {
  const paper = el('article', 'as-paper');
  paper.append(el('small', '', 'Διασωστική Σπουδή   /   ' + d.path + '   /   ' + d.level + '   /   ' + d.code),
    el('h1', '', d.topic || 'Πρόχειρο εργασίας'));
  for (const [label, value] of printSections(d)) paper.append(el('h2', '', label), el('p', '', value));
  document.body.append(paper);
  const title = document.title;
  document.title = 'Εργασία ' + d.code;
  try { window.print(); } finally { document.title = title; paper.remove(); }
}

import { accountButton, checkSession, rememberStudyPage } from '../account/study-access.mjs';

import { feedbackPanel } from './assignment-feedback.mjs?v=1';

function reviewList(stage, d, checklist, pdfButton, save) {
  const count = el('p', 'as-help');
  count.setAttribute('role', 'status');
  const update = () => {
    const done = checklist.filter((_, i) => d.checks[i] === true).length;
    count.textContent = 'Έλεγχος πριν την υποβολή · ' + done + ' από ' + checklist.length;
  };
  update();
  stage.append(count);
  if (d.text.trim()) stage.append(pdfButton());
  for (const [i, text] of checklist.entries()) {
    const label = el('label', 'as-check');
    const box = el('input');
    box.type = 'checkbox';
    box.checked = d.checks[i] === true;
    box.addEventListener('change', () => {
      d.checks[i] = box.checked;
      d.confirmed = false;
      save();
      update();
    });
    label.append(box, el('span', '', text));
    stage.append(label);
  }
}

function reviewGap(d, checklist) {
  if (!d.topic.trim()) return [1, 'input[type=text]', 'Συμπλήρωσε το θέμα'];
  if (!d.question.trim()) return [1, '[data-field=question]', 'Συμπλήρωσε το ερώτημα'];
  const missing = checklist.findIndex((_, i) => d.checks[i] !== true);
  return [5, 'input:not(:checked)', 'Συνέχισε τον έλεγχο από το σημείο ' + (missing + 1)];
}

export function prepareEmail(stage, d, current, verify = checkSession) {
  const view = new AbortController();
  const options = {signal:view.signal};
  let generation = 0;
  let link;
  function reset() {
    generation++;
    const focused = link && document.activeElement === link;
    link?.replaceWith(request);
    link = null;
    request.disabled = false;
    login.remove();
    status.textContent = current() ? 'Πάτησε ξανά «Προετοιμασία email» για έλεγχο σύνδεσης.'
      : 'Το πρόχειρο άλλαξε αλλού. Κράτησε αντίγραφο σε PDF πριν ανανεώσεις τη σελίδα.';
    if (focused) request.focus();
  }
  const request = el('button','b-btn','Προετοιμασία email');
  request.type = 'button';
  const status = el('p','as-state','Για την υποβολή χρειάζεται σύνδεση. Το πρόχειρό σου μένει στη συσκευή.');
  status.setAttribute('role','status');
  const login = el('button','b-btn','Σύνδεση για υποβολή');
  login.type = 'button';
  accountButton(login,status);
  window.addEventListener('ekab:study-context',reset,options);
  window.addEventListener('pagehide',reset,options);
  window.addEventListener('storage',event => {
    if ([null, KEY, 'ekab.gs.context.v1', 'ekab.sync.owner.v1', 'ekab.account.session-hint'].includes(event.key)) reset();
  },options);
  request.addEventListener('click',async()=>{
    if (!current()) return reset();
    const attempt = ++generation;
    login.remove();
    request.disabled = true;
    status.textContent = 'Έλεγχος σύνδεσης…';
    try {
      const signedIn = await verify();
      if (attempt !== generation || !request.isConnected) return;
      if (!current()) return reset();
      if (!signedIn) {
        status.textContent = 'Συνδέσου και πάτησε ξανά «Προετοιμασία email».';
        status.after(login);
        return;
      }
      link = el('a','b-btn','Άνοιγμα email');
      link.href = mailtoLink(d);
      request.replaceWith(link);
      status.textContent = 'Το email είναι έτοιμο. Επισύναψε το αρχείο πριν από την αποστολή.';
      link.focus();
    } catch {
      if (attempt !== generation) return;
      status.textContent = 'Δεν επιβεβαιώθηκε η σύνδεση. Έλεγξε το διαδίκτυο και δοκίμασε ξανά.';
    } finally { if (attempt === generation) request.disabled = false; }
  });
  stage.append(request,status);
  return () => { generation++; view.abort(); };
}

const PLACE_KEY = KEY + '.positions';
const fields = ['topic', 'question', 'sources', 'text', 'refs'];

export function readPositions(raw, draft) {
  if (!raw || !draft.revision) return {};
  const positions = {};
  try {
    const saved = JSON.parse(raw);
    if (saved?.revision !== draft.revision) return {};
    for (const field of fields) {
      const row = saved.positions?.[field];
      if (!Array.isArray(row)) continue;
      const [start, end, direction, top, length] = row;
      if (length !== draft[field].length || !Number.isInteger(start) || !Number.isInteger(end)
        || start < 0 || end < start || end > length || !Number.isFinite(top) || top < 0
        || !['none', 'forward', 'backward'].includes(direction)) continue;
      positions[field] = [start, end, direction, top, length];
    }
  } catch { /* Optional tab state. */ }
  return positions;
}

function editingPlaces(draft) {
  let positions = {};
  try { positions = readPositions(sessionStorage.getItem(PLACE_KEY), draft); } catch { /* Memory only. */ }
  function persist() {
    try {
      if (draft.revision) sessionStorage.setItem(PLACE_KEY, JSON.stringify({ revision: draft.revision, positions }));
      else sessionStorage.removeItem(PLACE_KEY);
    } catch { /* Memory only. */ }
  }
  function bind(node, field) {
    const row = positions[field];
    if (row && row[4] === node.value.length) {
      node.setSelectionRange(row[0], row[1], row[2]);
      node.scrollTop = row[3];
    }
    function remember() {
      if (!node.isConnected) return;
      positions[field] = [node.selectionStart, node.selectionEnd, node.selectionDirection, node.scrollTop, node.value.length];
      persist();
    }
    for (const type of ['input', 'select', 'selectionchange', 'scroll', 'blur']) node.addEventListener(type, remember);
  }
  return { bind, persist, reset() { positions = {}; persist(); } };
}

const keywords = {
  'who-triage': 'διαλογή ΠΟΥ', 'who-bec': 'ΠΟΥ βασική επείγουσα φροντίδα',
  'who-toolkit': 'ΠΟΥ επείγουσα φροντίδα', 'who-prehospital-pocket-2026': 'ΠΟΥ προνοσοκομειακή φροντίδα',
  'who-ambulance-operations-2025': 'ΠΟΥ ασθενοφόρο διακομιδή προνοσοκομειακή φροντίδα',
  'erc-2025': 'ανάνηψη αναζωογόνηση ΚΑΡΠΑ', 'ekab-saek': 'ΕΚΑΒ ΣΑΕΚ οδηγός σπουδών',
  'phtls-10': 'τραύμα προνοσοκομειακή', 'openrn-pharm': 'φαρμακολογία',
  'openstax-anatomy-physiology-2e': 'ανατομία φυσιολογία', 'z-anatomy-3d': 'ανατομία 3D',
  'physionet-ptb-xl-103': 'ΗΚΓ ηλεκτροκαρδιογράφημα', 'openstax-microbiology': 'μικροβιολογία',
  'guyton-hall-15': 'φυσιολογία', 'bates-examination-14': 'κλινική εξέταση ιστορικό',
  'robbins-pathology-11': 'παθολογία', 'wistech-emr-2025': 'διασώστης'
};
const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ς', 'σ').trim();

function validRecord(row) {
  if (!['id', 'title', 'publisher', 'source_url'].every(k => typeof row?.[k] === 'string' && row[k].trim())) return false;
  try {
    const url = new URL(row.source_url);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

export function searchSources(rows, query) {
  const words = normalize(query).split(/\s+/);
  if (!words[0]) return [];
  return rows.filter(row => {
    const text = normalize([row.title, row.publisher, row.id, keywords[row.id]].join(' '));
    return words.every(word => text.includes(word));
  });
}

export function addSource(text, row) {
  if (!validRecord(row) || text.split(/\s+/).includes(row.source_url)) return text;
  const separator = text && !text.endsWith('\n') ? '\n' : '';
  return text + separator + [row.publisher, row.title, row.source_url].join(' — ');
}

function sourceResult(row, notes, status) {
  const item = el('li');
  const link = el('a', '', row.title);
  link.href = row.source_url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const add = el('button', 'b-btn ghost', 'Προσθήκη');
  add.type = 'button';
  add.setAttribute('aria-label', 'Προσθήκη πηγής ' + row.title);
  add.addEventListener('click', () => {
    const next = addSource(notes.value, row);
    if (next === notes.value) {
      status.textContent = 'Η πηγή υπάρχει ήδη στο πρόχειρο.';
      return;
    }
    notes.value = next;
    notes.dispatchEvent(new Event('input', { bubbles: true }));
    status.textContent = 'Προστέθηκε στο πρόχειρο. Συμπλήρωσε το έτος από την έκδοση που διάβασες.';
  });
  const label = el('div');
  label.append(link, el('small', '', row.publisher));
  item.append(label, add);
  return item;
}

function sourceFinder(notes) {
  const box = el('details', 'as-find');
  const label = el('label', 'as-field', 'Τίτλος, φορέας ή λέξη κλειδί');
  const query = el('input');
  query.type = 'search';
  query.autocomplete = 'off';
  query.placeholder = 'π.χ. ανατομία, ERC, ΕΚΑΒ';
  label.append(query);
  const status = el('p', 'as-state');
  status.setAttribute('role', 'status');
  const list = el('ul');
  box.append(el('summary', '', 'Αναζήτηση στη βιβλιοθήκη'), label,
    el('p', 'as-help', 'Άνοιξε τον τίτλο σε νέα καρτέλα και έλεγξε την έκδοση. Ο κατάλογος βοηθά στην αναζήτηση. Ορισμένα έργα απαιτούν πρόσβαση.'), status, list);
  let rows, loading = false;
  function show() {
    if (!rows) return;
    const matches = searchSources(rows, query.value);
    status.textContent = !normalize(query.value) ? '' : matches.length ? 'Αποτελέσματα · ' + matches.length : 'Δεν βρέθηκε πηγή. Δοκίμασε άλλη λέξη ή γράψε την πηγή σου παρακάτω.';
    list.replaceChildren(...matches.map(row => sourceResult(row, notes, status)));
  }
  query.addEventListener('input', show);
  box.addEventListener('toggle', async () => {
    if (!box.open || rows || loading) return;
    loading = true;
    status.textContent = 'Ανοίγει η βιβλιοθήκη…';
    const data = await loadJSON('mentor/library/source-index.json');
    loading = false;
    const records = Array.isArray(data?.sources) ? data.sources.filter(validRecord) : [];
    if (!records.length) {
      status.textContent = 'Η βιβλιοθήκη δεν φορτώθηκε. Γράψε την πηγή σου παρακάτω ή κλείσε και άνοιξε ξανά την αναζήτηση.';
      return;
    }
    rows = records;
    show();
  });
  return box;
}

async function loadJSON(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return await response.json();
  } catch { return null; }
  finally { clearTimeout(timer); }
}

async function loadGuide(url) {
  const data = await loadJSON(url);
  if (!Array.isArray(data?.tasks) || !data.tasks.every(task =>
    task && ['id', 'difficulty', 'title', 'brief'].every(key => typeof task[key] === 'string' && task[key].trim()))
    || !Object.keys(LEVELS).every(level => data.tasks.some(t => t.difficulty === level))
    || new Set(data.tasks.map(t => t.id)).size !== data.tasks.length
    || !Array.isArray(data.checklist) || !data.checklist.length
    || !data.checklist.every(item => typeof item === 'string' && item.trim())) return null;
  return data;
}

function recoveryOptions(root, raw, replace) {
  const panel = el('div', 'as-stage');
  const copy = el('button', 'b-btn ghost', 'Λήψη παλιού προχείρου ως αρχείο κειμένου');
  const start = el('button', 'b-btn ghost', 'Αποθήκευση νέου προχείρου');
  copy.type = start.type = 'button';
  copy.addEventListener('click', () => {
    const link = el('a');
    link.href = URL.createObjectURL(new Blob([raw], { type: 'text/plain;charset=utf-8' }));
    link.download = 'ergasia-backup.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  });
  start.addEventListener('click', () => {
    if (window.confirm('Κράτησες το παλιό αρχείο; Η τωρινή εργασία θα αντικαταστήσει οριστικά το παλιό πρόχειρο στη συσκευή. Κανένα κείμενο δεν θα προστεθεί αυτόματα.')) {
      if (replace()) panel.remove();
    }
  });
  panel.append(el('p', 'as-help', 'Κατέβασε πρώτα το παλιό πρόχειρο και έλεγξε αν περιέχει κείμενο που χρειάζεσαι. Φύλαξε το αρχείο σε ασφαλές σημείο.'), copy, start);
  root.append(panel);
}

export async function mountAssignment(root, dataUrl) {
  rememberStudyPage('assignment');
  const guideData = await loadGuide(dataUrl);
  const notice = el('p', 'as-warning');
  notice.setAttribute('role', 'alert');
  const backup = el('button', 'b-btn ghost', 'Αποθήκευση αντιγράφου PDF');
  backup.type = 'button';
  root.append(notice, backup);
  const warn = msg => { notice.textContent = msg; backup.hidden = !msg; };
  warn('');
  const options = el('details', 'as-help');
  const remove = el('button', 'b-btn ghost', 'Διαγραφή προχείρου');
  remove.type = 'button';
  remove.dataset.eraseDraft = '';
  const statusText = el('p','as-help');
  statusText.setAttribute('role','status');
  let d, previous, unreadable;
  try { previous = localStorage.getItem(KEY); d = readDraft(previous); }
  catch {
    d = readDraft(null);
    unreadable = previous;
    previous = undefined;
    warn(unreadable === undefined ? 'Η τοπική αποθήκευση δεν είναι διαθέσιμη. Κράτησε αντίγραφο σε PDF.' : 'Το πρόχειρο δεν διαβάστηκε. Η αυτόματη αποθήκευση σταμάτησε για να μη χαθεί η παλιά έκδοση.');
  }
  let places = editingPlaces(d);
  const pendingEdit = event => {
    event.preventDefault();
    event.returnValue = true;
  };
  const save = () => {
    window.addEventListener('beforeunload', pendingEdit);
    if (previous === undefined) return;
    try {
      if (localStorage.getItem(KEY) !== previous) {
        warn('Το πρόχειρο άλλαξε αλλού. Κράτησε αντίγραφο σε PDF πριν ανανεώσεις τη σελίδα.');
        return;
      }
      const revision = String(Math.random());
      const raw = JSON.stringify({ ...d, revision });
      localStorage.setItem(KEY, raw);
      previous = raw;
      d.revision = revision;
      places.persist();
      options.hidden = false;
      statusText.textContent = '';
      window.removeEventListener('beforeunload', pendingEdit);
      warn('');
    } catch { warn('Οι αλλαγές δεν αποθηκεύτηκαν στη συσκευή. Κράτησε αντίγραφο σε PDF πριν φύγεις.'); }
  };
  if (unreadable) recoveryOptions(root, unreadable, () => {
    previous = unreadable;
    save();
    if (previous !== unreadable) return true;
    previous = undefined;
    return false;
  });
  const data = guideData || { tasks: [], checklist: [] };
  if (!guideData) {
    const message = el('p', 'as-help', 'Δεν φορτώθηκαν οι προτάσεις και η λίστα ελέγχου. Μπορείς να γράψεις και να κρατήσεις PDF. Για έλεγχο και υποβολή, ανανέωσε τη σελίδα όταν συνδεθείς.');
    message.setAttribute('role', 'status');
    root.append(message);
  }
  let undoDraft, disposeEmail;
  function currentDraft() {
    // Preserve the PDF and email fallback when device storage is unavailable.
    try { return previous === undefined || localStorage.getItem(KEY) === previous; }
    catch { return true; }
  }
  const changed = (identity = false) => {
    undoDraft = null;
    if (identity) d.code = '';
    d.confirmed = false;
    d.checks = {};
    save();
  };
  const print = () => { if (!d.code) { d.code = makeCode(); save(); } printPaper(d); };
  backup.addEventListener('click', print);
  const pdfButton = () => {
    const b = el('button', 'b-btn ghost', 'Εκτύπωση ή αποθήκευση PDF');
    b.type = 'button';
    b.addEventListener('click', print);
    return b;
  };
  const nav = el('ol', 'as-steps'); const stage = el('div', 'as-stage'); const bar = el('div', 'as-bar');
  options.append(el('summary', '', 'Το πρόχειρό μου'),
    el('p', '', 'Η διαγραφή αφαιρεί την εργασία και το ιστορικό επιλογής θεμάτων από αυτόν τον φυλλομετρητή. Τα αρχεία PDF και τα email μένουν.'), pdfButton(), remove);
  options.hidden = !previous;
  root.append(nav, stage, bar, options, statusText);
  window.addEventListener('pagehide', () => {
    const reply = stage.querySelector('.as-feedback');
    if (reply) reply.open = false;
  });
  remove.addEventListener('click', () => {
    if (!previous || !window.confirm('Να διαγραφεί οριστικά το πρόχειρο μαζί με το ιστορικό θεμάτων στη συσκευή;')) return;
    try {
      if (localStorage.getItem(KEY) !== previous) {
        warn('Το πρόχειρο άλλαξε αλλού. Η διαγραφή ακυρώθηκε. Κράτησε αντίγραφο πριν ανανεώσεις τη σελίδα.');
        return;
      }
      localStorage.removeItem(KEY);
    } catch {
      warn('Η διαγραφή απέτυχε. Το πρόχειρο παραμένει ανοιχτό.');
      return;
    }
    previous = null;
    undoDraft = null;
    d = readDraft(null);
    places = editingPlaces(d);
    places.reset();
    choices = topicChoices(data, d);
    options.open = false;
    options.hidden = true;
    window.removeEventListener('beforeunload', pendingEdit);
    warn('');
    render();
    statusText.textContent = 'Το πρόχειρο διαγράφηκε από τη συσκευή.';
    stage.querySelector('select')?.focus();
  });
  let choices = topicChoices(data, d);
  const undoButton = () => {
    const button = el('button', 'b-btn ghost', 'Αναίρεση αλλαγής θέματος');
    button.type = 'button';
    button.dataset.undoTopic = '';
    button.addEventListener('click', () => {
      Object.assign(d, undoDraft);
      places.reset();
      undoDraft = null;
      choices = topicChoices(data, d);
      save();
      render();
      stage.querySelector('.as-card.is-on')?.focus({ preventScroll: true });
    });
    return button;
  };
  const field = (label, node) => { const w = el('label', 'as-field'); w.append(el('span', '', label), node); return w; };
  const area = (key, rows, ph) => { const t = el('textarea'); t.dataset.field = key; t.setAttribute('aria-label', {question:'Ερώτημα', sources:'Πηγές', text:'Κείμενο εργασίας', refs:'Παραπομπές'}[key]); t.rows = rows; t.value = d[key]; t.placeholder = ph || ''; t.addEventListener('input', () => { d[key] = t.value; changed(); const c = stage.querySelector('.as-count'); if (c) c.textContent = wordCount(d[key]) + ' λέξεις'; }); return t; };
  const select = (key, opts) => { const s = el('select'); for (const o of opts) { const op = el('option', '', o); op.value = o; s.append(op); } s.value = d[key]; s.addEventListener('change', () => { d[key] = s.value; changed(true); stage.querySelector('[data-undo-topic]')?.remove(); }); return s; };

  const views = [
    () => {
      if (guideData) stage.append(el('p', 'as-help', 'Διάλεξε διαδρομή και επίπεδο, και μία από τις τρεις προτάσεις θέματος. Προηγούνται όσα δεν έχεις επιλέξει σε αυτή τη συσκευή.'));
      stage.append(field('Διαδρομή', select('path', ['ΣΑΕΚ', 'ΕΟΠΠΕΠ', 'Διεθνές πρότυπο'])), field('Επίπεδο', select('level', ['Επίπεδο 1', 'Επίπεδο 2', 'Επίπεδο 3', 'Επίπεδο 4', 'Επίπεδο 5'])));
      if (undoDraft) stage.append(undoButton());
      if (d.topic) stage.append(el('p', 'as-help', 'Επιλεγμένο θέμα · ' + d.topic));
      if (!guideData) return;
      stage.append(el('p', 'as-help', 'Ενδεικτικά θέματα υπό ιατρικό έλεγχο.'));
      const list = el('div', 'as-sugg');
      for (const t of choices()) {
        const row = el('div', 'as-item');
        const b = el('button', 'as-card' + (d.taskId === t.id ? ' is-on' : '')); b.type = 'button';
        b.append(el('span', 'as-diff', LEVELS[t.difficulty] + (t.group ? ' · ' + t.group : '')), el('b', '', t.title), el('span', '', t.brief));
        b.setAttribute('aria-pressed', String(d.taskId === t.id));
        b.addEventListener('click', () => {
          const approve = () => window.confirm('Αλλαγή θέματος; Θα αντικατασταθούν ο τίτλος και το ερώτημα. Το κείμενο, οι πηγές και οι παραπομπές μένουν. Θα χρειαστεί νέος έλεγχος και νέος κωδικός.');
          const before = d.topic || d.question ? { ...d, given: [...d.given] } : null;
          if (!selectTopic(d, t, approve)) return;
          undoDraft = before;
          places.reset();
          save();
          render();
          stage.querySelector('.as-card.is-on')?.focus({ preventScroll: true });
        });
        const a = el('a', 'as-source', 'Δες την ύλη: ' + t.where); a.href = t.page;
        row.append(b, a); list.append(row);
      }
      stage.append(list);
      const more = el('button', 'b-btn ghost', 'Άλλες προτάσεις'); more.type = 'button'; more.addEventListener('click', () => { choices(true); render(); stage.querySelector('.as-card')?.focus(); }); stage.append(more);
    },
    () => { stage.append(el('p', 'as-help', 'Το ερώτημα είναι αυτό που απαντά η εργασία. Μπορείς να το αλλάξεις με δικά σου λόγια.'), field('Θέμα', Object.assign(el('input'), { type: 'text', value: d.topic, oninput(e) { d.topic = e.target.value; changed(true); } })), field('Ερώτημα', area('question', 3))); },
    () => {
      const notes = area('sources', 7, 'Συγγραφέας ή φορέας — Τίτλος — Έτος — Σύνδεσμος');
      stage.append(sourceFinder(notes), el('p', 'as-help', 'Γράψε μία πηγή ανά γραμμή. Προτίμησε επίσημες οδηγίες και αναγνωρισμένα συγγράμματα. Έλεγξε και συμπλήρωσε το έτος.'), notes);
    },
    () => stage.append(el('p', 'as-help', 'Γράψε το κείμενο με δικά σου λόγια. Το πρόχειρο μένει σε αυτή τη συσκευή. Απόφυγε στοιχεία ασθενών.'), area('text', 16), el('p', 'as-count', wordCount(d.text) + ' λέξεις')),
    () => stage.append(el('p', 'as-help', 'Σύνδεσε κάθε ισχυρισμό με την πηγή του. Σημείωσε τον τίτλο, το έτος και την ακριβή σελίδα ή ενότητα.'), area('refs', 8)),
    () => reviewList(stage, d, data.checklist, pdfButton, save),
    () => {
      const privacy = el('a', 'as-help', 'Πώς διαγράφω την εργασία μου;');
      privacy.href = 'legal.html#assignments';
      stage.append(privacy);
      if (!readyForEmail(d, data.checklist)) {
        const [step, target, label] = reviewGap(d, data.checklist);
        const revise = el('button', 'b-btn', label);
        revise.type = 'button';
        revise.addEventListener('click', () => {
          move(step - d.step);
          const field = stage.querySelector(target);
          field?.focus({preventScroll:true});
          field?.scrollIntoView({block:'center'});
        });
        stage.append(el('p', 'as-help', 'Πριν την υποβολή χρειάζονται θέμα, ερώτημα και όλα τα σημεία του ελέγχου.'), revise);
        if (d.text.trim()) stage.append(pdfButton());
        return;
      }
      if (!d.code) { d.code = makeCode(); save(); }
      stage.append(el('p', 'as-help', 'Αποθήκευσε την εργασία σου ως PDF ή χρησιμοποίησε το δικό σου αρχείο Word ή PDF. Επισύναψε το αρχείο στο email και στείλε το από την εφαρμογή αλληλογραφίας σου.'), el('p', 'as-subject', subject(d)));
      if (d.text.trim()) stage.append(pdfButton());
      disposeEmail = prepareEmail(stage, d, currentDraft);
      const copy = el('button', 'b-btn ghost', 'Αντιγραφή θέματος');
      copy.type = 'button';
      const feedback = el('span', 'as-state');
      feedback.setAttribute('role', 'status');
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(subject(d)); feedback.textContent = 'Το θέμα αντιγράφηκε.'; }
        catch { feedback.textContent = 'Επίλεξε και αντέγραψε το θέμα από το πλαίσιο.'; }
      });
      stage.append(copy, feedback);
      const label = el('label', 'as-check');
      const c = el('input');
      c.type = 'checkbox';
      c.checked = d.confirmed;
      const state = el('p', 'as-state');
      state.setAttribute('role', 'status');
      const status = () => { state.textContent = d.confirmed ? 'Δική σου δήλωση αποστολής. Για επιβεβαίωση παραλαβής έλεγξε το email σου.' : 'Πρόχειρο. Το άνοιγμα του email δεν στέλνει την εργασία.'; };
      c.addEventListener('change', () => { d.confirmed = c.checked; save(); status(); });
      status();
      label.append(c, el('span', '', 'Έστειλα το email με το αρχείο'));
      stage.append(label, state, feedbackPanel(d.code));
    },
  ];
  function move(delta) {
    d.step += delta;
    save();
    render();
    const current = nav.querySelector('[aria-current]');
    current.tabIndex = -1;
    current.focus({ preventScroll: true });
    current.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  function renderBar() {
    bar.replaceChildren();
    for (const [label, delta] of [['Πίσω', -1], ['Επόμενο', 1]]) {
      const button = el('button', delta < 0 ? 'b-btn ghost' : 'b-btn', label);
      button.type = 'button';
      button.disabled = !STEPS[d.step + delta];
      button.addEventListener('click', () => move(delta));
      bar.append(button);
    }
  }
  function render() {
    disposeEmail?.();
    disposeEmail = undefined;
    if (d.step !== 0) undoDraft = null;
    nav.replaceChildren(...STEPS.map((s, i) => { const li = el('li', i === d.step ? 'is-on' : i < d.step ? 'is-done' : '', s); if (i === d.step) li.setAttribute('aria-current', 'step'); return li; }));
    stage.replaceChildren();
    if (!guideData && d.step >= 5) {
      stage.append(el('p', 'as-help', 'Για αλλαγές στο κείμενο πάτησε «Πίσω».'), pdfButton());
    } else {
      views[d.step]();
      for (const node of stage.querySelectorAll('textarea, input[type="text"]')) {
        places.bind(node, node.dataset.field || 'topic');
      }
    }
    renderBar();
  }
  render();
}
