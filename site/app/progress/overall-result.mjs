/**
 * R4-20: final result only from written parts: lesson checks 25%, level exams 35%, final written exam 40%.
 * Each part needs 70%; one part never covers another. Practical stations, the assignment and the practice diary
 * do not count (they are shown separately). Percentages come from `ekab.gs.scores.v1` (best result per check).
 */
export const WEIGHTS = { courses: 25, levels: 35, final: 40 };
export const BASE = 70;

/** ΕΟΠΠΕΠ: the questions are written answers, so the app shows how many were worked on, never a mark. */
export function eoppepProgress(state, total) {
  const worked = Object.values(state || {}).filter((q) => q && (q.seen > 0 || q.selfAttempts > 0)).length;
  return { worked: Math.min(worked, total), total, pct: total ? worked >= total ? 100 : Math.min(99, Math.round((worked / total) * 100)) : 0 };
}

const avg = (a) => {
  if (!a.length) return null;
  const mean = a.reduce((x, y) => x + y, 0) / a.length;
  return Math.abs(mean - BASE) < 1e-10 ? BASE : mean;
};

/** data: global-standard.json, scores: { '<lessonId>': pct, 'exam-<key>': pct } */
const valid = v => Number.isFinite(v) && v >= 0 && v <= 100;

// A recorded pass survives sync even when the numeric score is absent on this device.
export function unscoredPasses(data, scores, log, unlocked=0) {
  const found = [];
  function add(id,part,title,href,prior=false) {
    const events = log?.['done.'+id]?.ev;
    if (valid(scores?.[id]) && scores[id]>=BASE) return;
    if (prior || Array.isArray(events) && events.some(e=>Array.isArray(e) && e[1]===1)) found.push({id,part,title,href});
  }
  for(const level of data.levels) {
    if (!/^\d+$/.test(String(level.key))) continue;
    for(const lesson of level.lessons) {
      if(lesson.quiz?.length) add(lesson.id,'courses',lesson.title,'global-standard.html#'+encodeURIComponent(lesson.id));
    }
    add('exam-'+level.key,'levels','Εξέταση επιπέδου '+level.key,'global-standard.html?view=exam&set='+level.key,
      Number.isInteger(unlocked) && unlocked<=5 && +level.key===unlocked && unlocked>0);
  }
  add('exam-final','final','Τελική γραπτή','global-standard.html?view=exam&set=final');
  return found;
}

function missingScores(rows) {
  const box=el('details','fg-missing');
  box.append(el('summary','','Παλαιότερη πρόοδος χωρίς αντίστοιχο βαθμό ('+rows.length+')'));
  box.append(el('p','fg-note','Εδώ λείπει ο βαθμός της επιτυχίας σου. Τυχόν χαμηλότερος βαθμός από άλλη προσπάθεια εξακολουθεί να μετρά. Έλεγξε πρώτα την άλλη συσκευή σου ή επανάλαβε τον έλεγχο.'));
  const list=el('ul','');
  for(const row of rows) {
    const link=el('a','',row.title);
    link.href=row.href;
    const item=el('li','');
    item.append(link);
    list.append(item);
  }
  box.append(list);
  return box;
}

export function computeResult(data, scores = {}) {
  const lessonIds = data.levels.filter((l) => /^\d+$/.test(String(l.key))).flatMap((l) => l.lessons.filter((x) => x.quiz?.length).map((x) => x.id));
  const levelKeys = data.levels.filter((l) => /^\d+$/.test(String(l.key))).map((l) => String(l.key));
  const done = (ids) => ids.map((id) => scores[id]).filter(valid);
  const c = done(lessonIds), lv = done(levelKeys.map((k) => 'exam-' + k)), fin = scores['exam-final'];
  const parts = {
    courses: { pct: avg(c), have: c.length, of: lessonIds.length },
    levels: { pct: avg(lv), have: lv.length, of: levelKeys.length },
    final: { pct: valid(fin) ? fin : null, have: valid(fin) ? 1 : 0, of: 1 },
  };
  const complete = Object.values(parts).every((p) => p.of > 0 && p.have === p.of);
  const passing = complete && Object.values(parts).every((p) => p.pct != null && p.pct >= BASE);
  const total = passing ? Math.round((parts.courses.pct * WEIGHTS.courses + parts.levels.pct * WEIGHTS.levels + parts.final.pct * WEIGHTS.final) / 100) : null;
  return { parts, complete, passing, total };
}

export function gradeLabel(value) {
  const rounded = Number(value.toFixed(2));
  if (value < BASE && rounded >= BASE) return 'κάτω από 70%';
  return rounded.toLocaleString('el-GR') + '%';
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const NAMES = { courses: 'Έλεγχοι μαθημάτων', levels: 'Εξετάσεις επιπέδων', final: 'Τελική γραπτή' };

let standardData;
export function loadStandard(){
  standardData ??= fetch('global-standard/global-standard.json', {signal:globalThis.AbortSignal?.timeout?.(10000)})
    .then(r=>r.json()).catch(err=>{ standardData=undefined; throw err; });
  return standardData;
}

export async function mountFinalGrade(root) {
  const data = await loadStandard();
  const update = () => renderFinalGrade(root, data);
  update();
  window.addEventListener('storage', e => {
    if (!e.key || e.key === 'ekab.gs.scores.v1' || e.key === 'ekab.gs.unlocked' || e.key === 'ekab.gs.answers.v1' || e.key === 'ekab-eoppep-official-v15') update();
  });
  window.addEventListener('ekab:cloud-applied', update);
  window.addEventListener('pageshow', e => { if (e.persisted) update(); });
}

function readStandard(data,storage) {
  let scores = {}; try { scores = JSON.parse(storage.getItem('ekab.gs.scores.v1')) || {}; } catch { /* none */ }
  const r = computeResult(data, scores);
  let log, unlocked;
  try { unlocked=Number(storage.getItem('ekab.gs.unlocked')); log=JSON.parse(storage.getItem('ekab.gs.answers.v1')); } catch { /* No readable history. */ }
  const missing=unscoredPasses(data,scores,log,unlocked);
  return {r,missing};
}

// Use the same best scores, completion rules and rounding for the screen and print.
export function standardRecord(data,storage){
  const {r,missing}=readStandard(data,storage);
  const rows=Object.entries(r.parts).map(([key,part])=>[
    NAMES[key]+' · '+WEIGHTS[key]+'%', part.have+' από '+part.of,
    part.pct==null?'—':gradeLabel(part.pct)
  ]);
  const result=r.total==null ? (r.complete?'Δεν καλύφθηκε η βάση σε κάθε μέρος.':'Εκκρεμούν βαθμοί.') : 'Τελικό αποτέλεσμα '+r.total+'%';
  return {rows, result, missing:missing.length};
}

function renderFinalGrade(root, data) {
  const {r,missing}=readStandard(data,localStorage);
  root.replaceChildren(el('h3', 'b-you-sub', 'Τελικό αποτέλεσμα · Διεθνές πρότυπο'));
  const list = el('ul', 'fg-parts');
  for (const k of Object.keys(WEIGHTS)) {
    const p = r.parts[k];
    const li = el('li', p.pct == null ? 'is-empty' : p.pct >= BASE ? 'is-ok' : 'is-low');
    const absent = missing.some(entry=>entry.part===k) ? 'πρόοδος χωρίς βαθμό' : 'δεν έχει δοθεί ακόμη';
    const what = p.pct == null ? absent : gradeLabel(p.pct) + (p.have < p.of ? ` (${p.have} από ${p.of})` : '') + (p.pct < BASE ? ' · ακόμα λίγο, στόχος 70%' : '');
    li.append(el('b', '', `${NAMES[k]} · ${WEIGHTS[k]}%`), el('span', '', what));
    list.append(li);
  }
  root.append(list);
  if (missing.length) root.append(missingScores(missing));
  root.append(el('p', r.total != null ? 'fg-total' : 'fg-note', r.total != null ? `Τελικό αποτέλεσμα: ${r.total}%` : 'Το τελικό αποτέλεσμα βγαίνει όταν υπάρχουν και τα τρία μέρη. Στόχος είναι το 70% σε καθένα, και μπορείς να ξαναδώσεις όσες φορές θέλεις.'));
  root.append(el('p', 'fg-note', 'Η εργασία, οι πρακτικοί σταθμοί και το ημερολόγιο πρακτικής φαίνονται χωριστά και δεν μπαίνουν στον βαθμό.'));
  let eo = {}; try { eo = JSON.parse(localStorage.getItem('ekab-eoppep-official-v15')) || {}; } catch { /* none */ }
  const prog = eoppepProgress(eo, 314);
  root.append(el('h3', 'b-you-sub', 'ΕΟΠΠΕΠ'));
  const li = el('ul', 'fg-parts'); const row = el('li', prog.worked ? 'is-ok' : 'is-empty');
  row.append(el('b', '', 'Ερωτήσεις που έχεις δουλέψει'), el('span', '', prog.worked ? `${prog.worked} από ${prog.total} (${prog.pct || '<1'}%)` : 'δεν έχεις ξεκινήσει ακόμη'));
  li.append(row); root.append(li);
  root.append(el('p', 'fg-note', 'Στην εξέταση του ΕΟΠΠΕΠ το θεωρητικό βαθμολογείται από 1 έως 20 και θεωρείται επιτυχία το 10 και πάνω. Το πρακτικό κρίνεται από τους εξεταστές ως «Επιτυχές» ή «Ανεπιτυχές». Αν περάσεις το ένα μέρος, το κρατάς για τις επόμενες έξι εξεταστικές. Οι ερωτήσεις εδώ είναι γραπτές, γι\' αυτό η εφαρμογή δεν βγάζει βαθμό για το ΕΟΠΠΕΠ.'));
}
