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
  return { worked: Math.min(worked, total), total, pct: total ? Math.min(100, Math.round((worked / total) * 100)) : 0 };
}

const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);

/** data: global-standard.json, scores: { '<lessonId>': pct, 'exam-<key>': pct } */
export function computeResult(data, scores = {}) {
  const lessonIds = data.levels.filter((l) => /^\d+$/.test(String(l.key))).flatMap((l) => l.lessons.filter((x) => x.quiz?.length).map((x) => x.id));
  const levelKeys = data.levels.filter((l) => /^\d+$/.test(String(l.key))).map((l) => String(l.key));
  const done = (ids) => ids.map((id) => scores[id]).filter((v) => Number.isFinite(v));
  const c = done(lessonIds), lv = done(levelKeys.map((k) => 'exam-' + k)), fin = scores['exam-final'];
  const parts = {
    courses: { pct: avg(c), have: c.length, of: lessonIds.length },
    levels: { pct: avg(lv), have: lv.length, of: levelKeys.length },
    final: { pct: Number.isFinite(fin) ? fin : null, have: Number.isFinite(fin) ? 1 : 0, of: 1 },
  };
  const complete = Object.values(parts).every((p) => p.have === p.of);
  const passing = Object.values(parts).every((p) => p.pct != null && p.pct >= BASE);
  const total = complete && passing ? Math.round((parts.courses.pct * WEIGHTS.courses + parts.levels.pct * WEIGHTS.levels + parts.final.pct * WEIGHTS.final) / 100) : null;
  return { parts, complete, passing, total };
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const NAMES = { courses: 'Έλεγχοι μαθημάτων', levels: 'Εξετάσεις επιπέδων', final: 'Τελική γραπτή' };

export async function mountFinalGrade(root, dataUrl) {
  const data = await fetch(dataUrl).then((r) => r.json());
  let scores = {}; try { scores = JSON.parse(localStorage.getItem('ekab.gs.scores.v1')) || {}; } catch { /* none */ }
  const r = computeResult(data, scores);
  root.replaceChildren(el('h3', 'b-you-sub', 'Τελικό αποτέλεσμα'));
  const list = el('ul', 'fg-parts');
  for (const k of Object.keys(WEIGHTS)) {
    const p = r.parts[k];
    const li = el('li', p.pct == null ? 'is-empty' : p.pct >= BASE ? 'is-ok' : 'is-low');
    const what = p.pct == null ? 'δεν έχει δοθεί ακόμη' : `${p.pct}%` + (p.have < p.of ? ` (${p.have} από ${p.of})` : '') + (p.pct < BASE ? ' · ακόμα λίγο, στόχος 70%' : '');
    li.append(el('b', '', `${NAMES[k]} · ${WEIGHTS[k]}%`), el('span', '', what));
    list.append(li);
  }
  root.append(list);
  root.append(el('p', r.total != null ? 'fg-total' : 'fg-note', r.total != null ? `Τελικό αποτέλεσμα: ${r.total}%` : 'Το τελικό αποτέλεσμα βγαίνει όταν υπάρχουν και τα τρία μέρη. Στόχος είναι το 70% σε καθένα, και μπορείς να ξαναδώσεις όσες φορές θέλεις.'));
  root.append(el('p', 'fg-note', 'Η εργασία, οι πρακτικοί σταθμοί και το ημερολόγιο πρακτικής φαίνονται χωριστά και δεν μπαίνουν στον βαθμό.'));
  let eo = {}; try { eo = JSON.parse(localStorage.getItem('ekab-eoppep-official-v15')) || {}; } catch { /* none */ }
  const prog = eoppepProgress(eo, 314);
  root.append(el('h3', 'b-you-sub', 'ΕΟΠΠΕΠ'));
  const li = el('ul', 'fg-parts'); const row = el('li', prog.worked ? 'is-ok' : 'is-empty');
  row.append(el('b', '', 'Ερωτήσεις που έχεις δουλέψει'), el('span', '', prog.worked ? `${prog.worked} από ${prog.total} (${prog.pct}%)` : 'δεν έχεις ξεκινήσει ακόμη'));
  li.append(row); root.append(li);
  root.append(el('p', 'fg-note', 'Στην εξέταση του ΕΟΠΠΕΠ το θεωρητικό βαθμολογείται από 1 έως 20 και θεωρείται επιτυχία το 10 και πάνω. Το πρακτικό κρίνεται από τους εξεταστές ως «Επιτυχές» ή «Ανεπιτυχές». Αν περάσεις το ένα μέρος, το κρατάς για τις επόμενες έξι εξεταστικές. Οι ερωτήσεις εδώ είναι γραπτές, γι\' αυτό η εφαρμογή δεν βγάζει βαθμό για το ΕΟΠΠΕΠ.'));
}
