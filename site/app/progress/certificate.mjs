import { completed } from '../../services/study-plan/agenda.mjs';
import { examItems, SAEK_COURSES } from '../../services/study-plan/plan.mjs';
import { FORMATS } from '../../tools/exam-sim/core.mjs';
/**
 * R4-39 / R4-40: certificate of completion. One small certificate per level whose exam was passed (base 70%),
 * and one large one after the final exam. Everything stays on the device: the name is typed here and kept in
 * `ekab.certname.v1`; passing is read from the same answer log as the «Διεθνές πρότυπο» page. No code, no outside emblem.
 */
const NAME_KEY = 'ekab.certname.v1';
const LOG_KEY = 'ekab.gs.answers.v1';

export function passedKeys(log, keys) {
  const ok = (id) => { const ev = log?.['done.exam-' + id]?.ev; return Array.isArray(ev) && ev.some((e) => Array.isArray(e) && e[1] === 1); };
  return keys.filter(ok);
}

// The first successful attempt sets the completion date, including on reprints.
export function completionDate(log, id, now = Date.now()) {
  const events = log?.['done.exam-' + id]?.ev;
  if (!Array.isArray(events)) return '';
  let first = Infinity;
  for (const event of events) {
    if (!Array.isArray(event) || event[1] !== 1) continue;
    const at = event[0];
    if (Number.isSafeInteger(at) && at >= Date.UTC(2000,0,1) && at <= now) first = Math.min(first, at);
  }
  if (!Number.isFinite(first)) return '';
  return new Date(first).toLocaleDateString('el-GR', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Athens'
  });
}

export function finishedLevels(levels, log) {
  const keys = levels.map(l => String(l.key));
  const exams = new Set(passedKeys(log, [...keys, 'final']));
  const required = keys.filter(key => /^\d+$/.test(key));
  const earned = levels.filter(l => exams.has(String(l.key)) && l.lessons?.length &&
    l.lessons.every(item => {
      const events = log?.['done.' + item.id]?.ev;
      return Array.isArray(events) && events.some(e => Array.isArray(e) && e[1] === 1);
    })).map(l => String(l.key));
  if (exams.has('final') && required.length && required.every(id => earned.includes(id))) earned.push('final');
  return earned;
}

export function simulationRecords(history, readKey, now = Date.now()) {
  if (!Array.isArray(history)) return [];
  const records = [];
  for (const type of ['eoppep','saek']) {
    const format = FORMATS[type];
    const successes = history.filter(r => r?.type === type && Number.isInteger(r.grade) &&
      r.grade >= format.pass && r.grade <= 20 && Number.isSafeInteger(r.date) &&
      r.date >= Date.UTC(2000,0,1) && r.date <= now);
    if (!successes.length) continue;
    const items = type === 'saek'
      ? examItems({ type, courses: SAEK_COURSES.map(c => c.id) })
      : ['A','B'].flatMap(group => Array.from({length:group==='A'?105:209}, (_,i) =>
        ({ id:'EOP-'+group+'-'+String(i+1).padStart(3,'0') })));
    const studied = completed(type==='saek'?type:'eoppep-theory',items,readKey,new Date(now));
    const at = Math.min(...successes.map(r=>r.date));
    const date = new Date(at).toLocaleDateString('el-GR',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Athens'});
    records.push({type, date, label:type==='saek'?'ΣΑΕΚ · Μελέτη κεφαλαίων':'ΕΟΠΠΕΠ · Θεωρία',
      count: studied.size, total:items.length, earned:items.length>0 && studied.size===items.length});
  }
  return records;
}

export function certificateText({ kind, title, name }) {
  const who = name && name.trim() ? name.trim() : 'Το όνομά σου';
  return kind === 'final'
    ? { head: 'Βεβαίωση ολοκλήρωσης', who, line: 'ολοκλήρωσε το Διεθνές πρότυπο και πέρασε την τελική εξέταση με βάση 70%. Η βεβαίωση αφορά μόνο τη μελέτη στη Διασωστική Σπουδή.' }
    : { head: 'Βεβαίωση επιπέδου', who, line: 'ολοκλήρωσε το επίπεδο «' + title + '» και πέρασε την εξέταση με βάση 70%. Η βεβαίωση αφορά μόνο τη μελέτη στη Διασωστική Σπουδή.' };
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };

export async function mountCertificates(root, dataUrl) {
  const data = await fetch(dataUrl).then((r) => r.json());
  const keys = [...data.levels.map((l) => String(l.key)), 'final'];
  const log = read(LOG_KEY, {});
  const simulations = simulationRecords(read('ekab.examsim.history.v1',[]), key => {
    try { return localStorage.getItem(key); } catch { return null; }
  });
  const passed = [...finishedLevels(data.levels,log), ...simulations.filter(r=>r.earned).map(r=>r.type)];
  const title = (k) => (k === 'final' ? 'Τελική εξέταση' : data.levels.find((l) => String(l.key) === k)?.title || '');

  const nameRow = el('div', 'ct-name');
  const label = el('label', '', 'Όνομα που θα γράφει η βεβαίωση'); label.htmlFor = 'ctName';
  const input = el('input'); input.id = 'ctName'; input.type = 'text'; input.autocomplete = 'name'; input.maxLength = 60;
  input.value = String(localStorage.getItem(NAME_KEY) || '');
  nameRow.append(label, input, el('p', 'ct-note', 'Το όνομα μένει μόνο σε αυτή τη συσκευή.'));
  root.append(nameRow);

  const unfinished = passedKeys(log,keys).filter(k=>!passed.includes(k));
  if(unfinished.length)root.append(el('p','ct-note','Η επιτυχία έχει καταγραφεί. Για τη βεβαίωση ολοκλήρωσε και τα μαθήματα στο Διεθνές πρότυπο.'));
  for(const item of simulations.filter(r=>!r.earned)){
    const info=el('a','ct-progress',item.label+' · Ολοκλήρωσες '+item.count+' από '+item.total+'. Συνέχισε τη μελέτη');
    info.href=item.type==='saek'?'saek.html':'theory.html';
    root.append(info);
  }
  const sample = !passed.length;
  if (sample) {
    root.append(el('p', 'ct-empty', 'Δεν έχεις ακόμη βεβαίωση. Παρακάτω βλέπεις ένα δείγμα.'));
    const a = el('a', 'b-btn', 'Πήγαινε στο Διεθνές πρότυπο'); a.href = 'global-standard.html'; root.append(a);
  }
  const shown = sample ? ['1'] : passed;
  const stage = el('div', 'ct-list'); root.append(stage);
  const paint = () => {
    stage.replaceChildren();
    for (const k of shown) {
      const t = certificateText({ kind: k === 'final' ? 'final' : 'level', title: title(k), name: input.value });
      const simulation = simulations.find(r=>r.type===k);
      if (simulation) {
        t.head = 'Βεβαίωση μελέτης';
        t.line = 'ολοκλήρωσε τη μελέτη στην ενότητα «'+simulation.label+'» και πέρασε τη γραπτή προσομοίωση της εφαρμογής. Η βεβαίωση αφορά μόνο την εξάσκηση στη Διασωστική Σπουδή.';
      }
      const passedOn = simulation?.date || completionDate(log,k);
      const eventLabel = simulation ? 'Επιτυχία στην προσομοίωση' : 'Επιτυχία στην εξέταση';
      const date = sample ? 'Δείγμα' : passedOn ? eventLabel+' · '+passedOn : '';
      const sec = el('section', 'ct-item' + (k === 'final' ? ' is-final' : '')); sec.dataset.k = k;
      const cert = el('div', 'ct-cert'); cert.setAttribute('role', 'img'); cert.setAttribute('aria-label', [t.head,t.who,t.line,date].join(' · '));
      const img = el('img'); img.src = 'media/icon.svg'; img.alt = ''; img.className = 'ct-emblem';
      cert.append(img, el('div', 'ct-brand', 'Διασωστική Σπουδή'), el('div', 'ct-head', t.head), el('div', 'ct-cert-sub', 'Βεβαιώνεται ότι'),
        el('div', 'ct-who', t.who), el('div', 'ct-line', t.line), el('div', 'ct-date', date));
      const heading = simulation?.label || (sample ? 'Δείγμα · ' : '') + (k === 'final' ? 'Τελική εξέταση' : 'Επίπεδο ' + (/^\d+$/.test(k) ? k : '· ' + title(k)));
      if (sample) { sec.append(el('h2', '', heading), cert); stage.append(sec); continue; }
      const btn = el('button', 'b-btn', 'Αποθήκευση ως PDF'); btn.type = 'button';
      btn.addEventListener('click', () => { document.body.dataset.printing = k; stage.dataset.only = k; window.print(); });
      sec.append(el('h2', '', heading), cert, btn);
      stage.append(sec);
    }
  };
  input.addEventListener('input', () => { try { localStorage.setItem(NAME_KEY, input.value.slice(0, 60)); } catch { /* optional */ } paint(); });
  addEventListener('afterprint', () => { delete document.body.dataset.printing; delete stage.dataset.only; });
  paint();
}
