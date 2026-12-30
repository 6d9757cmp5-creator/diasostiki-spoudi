import { completed } from '../../services/study-plan/agenda.mjs';
import { examItems, SAEK_COURSES } from '../../services/study-plan/plan.mjs';
import { accountButton, checkSession, rememberStudyPage } from '../account/study-access.mjs?v=2';
import { fullSheet } from '../../tools/exam-sim/history.mjs?v=4';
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
  for (const scope of ['eoppep','Α','Β','Γ','Δ','all','legacy']) {
    const saek = scope !== 'eoppep';
    const type = saek ? 'saek' : 'eoppep';
    const format = FORMATS[type];
    const successes = history.filter(r => r?.type === type && (!saek || (r.semester ?? 'legacy') === scope) &&
      Number.isInteger(r.grade) && r.grade >= format.pass && r.grade <= 20 && Number.isSafeInteger(r.date) &&
      r.date >= Date.UTC(2000,0,1) && r.date <= now);
    if (!successes.length) continue;
    const single = saek && scope !== 'legacy' && scope !== 'all';
    const courses = SAEK_COURSES.filter(c => !single || c.semester === scope);
    const items = saek
      ? examItems({ type, courses: courses.map(c => c.id) })
      : ['A','B'].flatMap(group => Array.from({length:group==='A'?105:209}, (_,i) =>
        ({ id:'EOP-'+group+'-'+String(i+1).padStart(3,'0') })));
    const studied = completed(saek?type:'eoppep-theory',items,readKey,new Date(now));
    const at = Math.min(...successes.map(r=>r.date));
    const date = studyDate(at);
    const label = { eoppep:'ΕΟΠΠΕΠ · Θεωρία', all:'ΣΑΕΚ · Όλα τα εξάμηνα', legacy:'ΣΑΕΚ · Παλαιότερη προσομοίωση' };
    records.push({type:saek && scope !== 'all' ? 'saek-'+scope : type, at, date, label:label[scope] || 'ΣΑΕΚ · '+scope+'΄ εξάμηνο',
      count: studied.size, total:items.length, earned:items.length>0 && studied.size===items.length});
  }
  const practice = practicalStudy(history,readKey,now);
  if (practice) records.push(practice);
  const theory = records.find(r => r.type === 'eoppep');
  if (theory?.earned && practice?.earned) {
    // These are dates of qualifying attempts. The study ticks have no reliable completion time.
    const at = Math.max(theory.at, practice.at);
    records.push({ type:'eoppep-all', label:'ΕΟΠΠΕΠ · Θεωρία και πρακτικό μέρος', earned:true, at, date:studyDate(at) });
  }
  return records;
}

function practicalStudy(history,readKey,now) {
  const dates = history.filter(r => fullSheet(r,now)).map(r => r.date);
  const items = examItems({ type:'eoppep-practical' });
  let ticks;
  try { ticks = JSON.parse(readKey('ekab.study.practical.v1')); } catch { ticks = null; }
  const count = items.filter(item => ticks?.[item.id] === true).length;
  const practice = { type:'eoppep-practice', label:'ΕΟΠΠΕΠ · Μελέτη πρακτικού μέρους' };
  if (!dates.length) {
    if (!items.length || count !== items.length) return null;
    return { ...practice, count, total:items.length, earned:false, href:'exam-sim.html?type=practical',
      todo:'Ολοκλήρωσες τη μελέτη. Απομένει πλήρες φύλλο αυτοαξιολόγησης σε ένα σενάριο.' };
  }
  const at = Math.min(...dates);
  return { ...practice, at,
    count, total:items.length, earned:items.length > 0 && count === items.length,
    date:studyDate(at),
    href:'study-plan.html', todo:'Σημείωσες '+count+' από '+items.length+' θέματα. Συνέχισε στο πλάνο μελέτης' };
}

// These are local study records. No provider qualifications or clinical skills are certified.
const courses = {bls:8,pbls:7,ils:7,phtls:8,als:8};
function firstPass(rows,total,scenario,now) {
  if (!Array.isArray(rows)) return null;
  let earliest = null;
  for (const row of rows) {
    if (row?.total !== total || !Number.isInteger(row.score) || row.score > total) continue;
    if (!Number.isSafeInteger(row.at) || row.at < Date.UTC(2000,0,1) || row.at > now) continue;
    if (scenario ? row.critical !== 0 || row.score !== total : row.score < 16) continue;
    earliest = Math.min(earliest ?? row.at, row.at);
  }
  return earliest;
}
function studyDate(at) {
  return new Date(at).toLocaleDateString('el-GR',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Athens'});
}
export function seminarRecords(progress,history,now=Date.now()) {
  const records = [];
  for (const [id,steps] of Object.entries(courses)) {
    const units = progress?.[id]?.studied;
    const known = Array.isArray(units) ? units.filter(n=>Number.isInteger(n) && n>=0 && n<12) : [];
    const count = new Set(known).size;
    const written = firstPass(history?.[id]?.written,20,false,now);
    const scenario = firstPass(history?.[id]?.scenario,steps,true,now);
    if (!count && !written && !scenario) continue;
    const at = written && scenario ? Math.max(written,scenario) : null;
    const todo = [];
    if (count < 12) todo.push('Μελέτη '+count+'/12');
    if (!written) todo.push('Γραπτό με τουλάχιστον 16/20');
    if (!scenario) todo.push('Σενάριο με όλα τα βήματα σωστά');
    const page = count < 12 ? 'seminar-prep.html?section=study#' : 'seminar-prep.html?section=practice&mode=exam#';
    records.push({type:'seminar-'+id, label:'Προετοιμασία '+id.toUpperCase(), at,
      earned:todo.length===0,date:at?studyDate(at):'',todo:todo.join(' · '),href:page+id});
  }
  if (records.filter(r=>r.earned).length===Object.keys(courses).length) {
    const date=studyDate(Math.max(...records.map(r=>r.at)));
    records.push({type:'seminar-all',label:'Προετοιμασία πέντε σεμιναρίων',earned:true,date});
  }
  return records;
}

const certificateHeading = 'Βεβαίωση ολοκλήρωσης εκπαιδευτικής διαδρομής';
const examPreparation = 'Προετοιμασία για τις εξετάσεις πιστοποίησης ΕΟΠΠΕΠ';
export function certificateText({ kind, title, name }) {
  const who = name && name.trim() ? name.trim() : 'Το όνομά σου';
  return kind === 'final'
    ? { head: certificateHeading, who, line: 'ολοκλήρωσε το Διεθνές πρότυπο και πέρασε την τελική εξέταση με βάση 70%. Η βεβαίωση αφορά μόνο τη μελέτη στη Διασωστική Σπουδή.' }
    : { head: certificateHeading, who, line: 'ολοκλήρωσε το επίπεδο «' + title + '» και πέρασε την εξέταση με βάση 70%. Η βεβαίωση αφορά μόνο τη μελέτη στη Διασωστική Σπουδή.' };
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };

export function displayRecord(k,title,name,simulation,log,sample) {
  const t = certificateText({ kind: k === 'final' ? 'final' : 'level', title, name });
  if (simulation) {
    t.line = 'ολοκλήρωσε τη μελέτη στην ενότητα «'+simulation.label+'» και πέρασε τη γραπτή προσομοίωση της εφαρμογής. Η βεβαίωση αφορά μόνο την εξάσκηση στη Διασωστική Σπουδή.';
  }
  if (k === 'eoppep') {
    t.line = 'ολοκλήρωσε τη θεωρία στην ενότητα «'+examPreparation+'» και πέρασε τη γραπτή προσομοίωση της εφαρμογής. Η βεβαίωση αφορά μόνο τη μελέτη στη Διασωστική Σπουδή.';
  }
  if (k === 'saek-legacy') {
    t.line = 'μελέτησε τα κεφάλαια ΣΑΕΚ και πέτυχε σε γραπτή προσομοίωση της Διασωστικής Σπουδής. Δεν καταγράφηκε το εξάμηνο. Η καταγραφή δεν τεκμηριώνει εξέταση σε όλη την ύλη.';
  }
  const seminar = k.startsWith('seminar-');
  if (seminar) {
    const scope = k==='seminar-all' ? 'των πέντε σεμιναρίων' : 'της ενότητας «'+simulation.label+'»';
    t.line = 'ολοκλήρωσε τη μελέτη '+scope+' και πέτυχε τους στόχους στο γραπτό και στο σενάριο της εφαρμογής. Αφορά μόνο την εξάσκηση στη Διασωστική Σπουδή. Δεν αποτελεί πιστοποίηση σεμιναρίου ή πρακτικής επάρκειας.';
  }
  const passedOn = simulation?.date || completionDate(log,k);
  let eventLabel = simulation ? 'Επιτυχία στην προσομοίωση' : 'Επιτυχία στην εξέταση';
  if (k === 'eoppep-practice') {
    t.line = 'δήλωσε ότι μελέτησε τα 18 πρακτικά θέματα στην ενότητα «'+examPreparation+'» και κάλυψε όλα τα βήματα ενός σεναρίου αυτοαξιολόγησης. Η βεβαίωση δεν πιστοποιεί πρακτική επάρκεια.';
    eventLabel = 'Αυτοαξιολόγηση';
  }
  if (k === 'eoppep-all') {
    t.line = 'ολοκλήρωσε τη θεωρία και τη γραπτή προσομοίωση με επιτυχία στην ενότητα «'+examPreparation+'». Δήλωσε μελέτη των 18 πρακτικών θεμάτων και ολοκλήρωσε μία αυτοαξιολόγηση. Η βεβαίωση δεν πιστοποιεί πρακτική επάρκεια.';
    eventLabel = 'Ολοκλήρωση των δύο δοκιμασιών στην εφαρμογή';
  }
  if (seminar) eventLabel = 'Επίτευξη στόχων εξάσκησης';
  const date = sample ? 'Δείγμα' : passedOn ? eventLabel+' · '+passedOn : '';
  return {t,date};
}

function certificateRecords(levels) {
  const log = read(LOG_KEY, {});
  const simulations = simulationRecords(read('ekab.examsim.history.v1',[]), key => {
    try { return localStorage.getItem(key); } catch { return null; }
  });
  simulations.push(...seminarRecords(read('ekab.seminar-prep.local.v1',{}),read('ekab.seminar-exam.v1',{})));
  const passed = [...finishedLevels(levels,log), ...simulations.filter(r=>r.earned).map(r=>r.type)];
  return {log, simulations, passed};
}

function localName() {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
}

// A late account response must not authorize a print started in another
// study context, in a page that was left, or for a record that changed.
export async function verifyIssue(current, verify = checkSession, events = window) {
  const view = new AbortController();
  const options = {signal:view.signal};
  const cancel = () => view.abort();
  events.addEventListener('ekab:study-context',cancel,options);
  events.addEventListener('pagehide',cancel,options);
  events.addEventListener('storage',event => {
    if ([null,NAME_KEY,'ekab.gs.context.v1','ekab.sync.owner.v1','ekab.account.session-hint'].includes(event.key)) cancel();
  },options);
  try {
    const signedIn = await verify();
    if (view.signal.aborted || !current()) return 'changed';
    return signedIn ? 'ready' : 'guest';
  } finally { cancel(); }
}

function issueButton(section, current, startPrint) {
  const btn = el('button', 'b-btn', 'Αποθήκευση ως PDF');
  btn.type = 'button';
  const status = el('p','ct-note','');
  status.setAttribute('role','status');
  const login = el('button','b-btn','Σύνδεση για έκδοση');
  login.type = 'button';
  login.hidden = true;
  accountButton(login,status);
  btn.addEventListener('click',async () => {
    btn.disabled = true;
    login.hidden = true;
    status.textContent = 'Έλεγχος σύνδεσης…';
    try {
      const result = await verifyIssue(current);
      if (!section.isConnected) return;
      if (result === 'changed') {
        status.textContent = 'Η σελίδα, η σύνδεση ή η πρόοδος άλλαξε. Ανανέωσε τη σελίδα και έλεγξε τη βεβαίωση πριν συνεχίσεις.';
        return;
      }
      if (result === 'guest') {
        status.textContent = 'Για να εκδώσεις τη βεβαίωση, συνδέσου και πάτησε ξανά «Αποθήκευση ως PDF».';
        login.hidden = false;
        return;
      }
      status.textContent = '';
      startPrint();
    } catch {
      status.textContent = 'Δεν έγινε η έκδοση. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.';
    } finally { btn.disabled = false; }
  });
  return [btn,status,login];
}

export async function mountCertificates(root, dataUrl) {
  rememberStudyPage('certificate');
  const data = await fetch(dataUrl).then(r => r.ok ? r.json() : null).catch(() => null);
  const levels = Array.isArray(data?.levels) ? data.levels : [];
  if (!levels.length) root.append(el('p','ct-note','Δεν φορτώθηκε το Διεθνές πρότυπο. Ανανέωσε τη σελίδα για να δεις και αυτές τις βεβαιώσεις.'));
  const keys = [...levels.map((l) => String(l.key)), 'final'];
  const {log, simulations, passed} = certificateRecords(levels);
  if (simulations.some(r => r.type.startsWith("seminar-") || r.type === "eoppep-practice")) root.append(el("p","ct-note","Για τα σεμινάρια και την αυτοαξιολόγηση πρακτικού μέρους μετρά η πρόοδος σε αυτή τη συσκευή."));
  const title = (k) => (k === 'final' ? 'Τελική εξέταση' : levels.find((l) => String(l.key) === k)?.title || '');

  const nameRow = el('div', 'ct-name');
  const label = el('label', '', 'Όνομα που θα γράφει η βεβαίωση'); label.htmlFor = 'ctName';
  const input = el('input'); input.id = 'ctName'; input.type = 'text'; input.autocomplete = 'name'; input.maxLength = 60;
  input.value = localName();
  nameRow.append(label, input, el('p', 'ct-note', 'Το όνομα μένει μόνο σε αυτή τη συσκευή.'));
  root.append(nameRow);

  const unfinished = passedKeys(log,keys).filter(k=>!passed.includes(k));
  if(levels.length && unfinished.length)root.append(el('p','ct-note','Η επιτυχία έχει καταγραφεί. Για τη βεβαίωση ολοκλήρωσε και τα μαθήματα στο Διεθνές πρότυπο.'));
  for(const item of simulations.filter(r=>!r.earned)){
    const info=el('a','ct-progress',item.label+' · Ολοκλήρωσες '+item.count+' από '+item.total+'. Συνέχισε τη μελέτη');
    info.href=item.type.startsWith('saek')?'saek.html':'theory.html';
    if (item.href) {
      info.textContent = item.label+' · '+item.todo;
      info.href = item.href;
    }
    root.append(info);
  }
  const sample = !passed.length;
  if (sample && !levels.length) return;
  if (sample) {
    root.append(el('p', 'ct-empty', 'Δεν έχεις ακόμη βεβαίωση. Παρακάτω βλέπεις ένα δείγμα.'));
    const a = el('a', 'b-btn', 'Πήγαινε στο Διεθνές πρότυπο'); a.href = 'global-standard.html'; root.append(a);
  }
  const shown = sample ? ['1'] : passed;
  const stage = el('div', 'ct-list'); root.append(stage);
  const resetPrint = () => { delete document.body.dataset.printing; delete stage.dataset.only; for(const item of stage.children) delete item.dataset.print; };
  const paint = () => {
    stage.replaceChildren();
    const savedName = localName();
    for (const k of shown) {
      const simulation = simulations.find(r=>r.type===k);
      const {t,date} = displayRecord(k,title(k),input.value,simulation,log,sample);
      const sec = el('section', 'ct-item' + (k === 'final' || k === 'saek' || k === 'eoppep-all' || k === 'seminar-all' ? ' is-final' : '')); sec.dataset.k = k;
      const cert = el('div', 'ct-cert'); cert.setAttribute('role', 'img'); cert.setAttribute('aria-label', [t.head,t.who,t.line,date].join(' · '));
      const img = el('img'); img.src = 'media/icon.svg'; img.alt = ''; img.className = 'ct-emblem';
      cert.append(img, el('div', 'ct-brand', 'Διασωστική Σπουδή'), el('div', 'ct-head', t.head), el('div', 'ct-cert-sub', 'Βεβαιώνεται ότι'),
        el('div', 'ct-who', t.who), el('div', 'ct-line', t.line), el('div', 'ct-date', date));
      const heading = simulation?.label || (sample ? 'Δείγμα · ' : '') + (k === 'final' ? 'Τελική εξέταση' : 'Επίπεδο ' + (/^\d+$/.test(k) ? k : '· ' + title(k)));
      if (sample) { sec.append(el('h2', '', heading), cert); stage.append(sec); continue; }
      const current = () => {
        if (!sec.isConnected || savedName !== localName()) return false;
        const latest = certificateRecords(levels);
        if (!latest.passed.includes(k)) return false;
        const record = latest.simulations.find(item => item.type === k);
        return displayRecord(k,title(k),input.value,record,latest.log,false).date === date;
      };
      const actions = issueButton(sec, current, () => {
        document.body.dataset.printing = k;
        stage.dataset.only = k;
        sec.dataset.print = 'yes';
        try { window.print(); } catch (error) { resetPrint(); throw error; }
      });
      sec.append(el('h2', '', heading), cert, ...actions);
      stage.append(sec);
    }
  };
  input.addEventListener('input', () => { try { localStorage.setItem(NAME_KEY, input.value.slice(0, 60)); } catch { /* optional */ } paint(); });
  addEventListener('afterprint', resetPrint);
  paint();
}
