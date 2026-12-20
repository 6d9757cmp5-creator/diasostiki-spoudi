/**
 * R4-33…R4-37: step-by-step guide for the final assignment. Draft saved on this device after every change
 * (`ekab.assignment.v1`). Three topic suggestions, unused combinations first (duplicates are allowed).
 * Submission by e-mail with a ready subject and a code; the user attaches the file himself.
 * Marks and comments come from the reviewers outside the app, so the screen only knows «Πρόχειρο» and «Στάλθηκε από σένα».
 */
// The project's own assignments inbox (owner decision R4-36). Written in two parts so scrapers do not pick it up from the source.
export const TO = ['diasostikii+ergasies', 'gmail.com'].join('@');
const KEY = 'ekab.assignment.v1';
export const STEPS = ['Θέμα', 'Ερώτημα', 'Πηγές', 'Κείμενο', 'Παραπομπές', 'Έλεγχος', 'Υποβολή'];

export function combos(data) {
  const out = [];
  for (const t of data.topics) for (const g of t.groups) for (const q of data.questions) out.push({ key: `${t.id}|${g}|${q}`, topic: t.title, group: g, question: q });
  return out;
}

/** n suggestions: combinations never given before come first; the rest only if fewer than n are left. */
export function suggest(data, given = [], n = 3, rnd = Math.random) {
  const used = new Set(given), all = combos(data);
  const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const fresh = shuffle(all.filter((c) => !used.has(c.key))), old = shuffle(all.filter((c) => used.has(c.key)));
  const picked = [];
  for (const c of [...fresh, ...old]) { if (!picked.some((p) => p.topic === c.topic)) picked.push(c); if (picked.length === n) break; }
  return picked;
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
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const store = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* optional */ } };

export async function mountAssignment(root, dataUrl) {
  const data = await fetch(dataUrl).then((r) => r.json());
  const d = Object.assign({ step: 0, path: 'ΣΑΕΚ', level: 'Επίπεδο 1', topic: '', group: '', question: '', sources: '', text: '', refs: '', checks: {}, code: '', sent: false, given: [] }, load());
  const save = () => store(d);
  const nav = el('ol', 'as-steps'); const stage = el('div', 'as-stage'); const bar = el('div', 'as-bar');
  root.append(nav, stage, bar);
  let sugg = null;
  const field = (label, node) => { const w = el('label', 'as-field'); w.append(el('span', '', label), node); return w; };
  const area = (key, rows, ph) => { const t = el('textarea'); t.rows = rows; t.value = d[key]; t.placeholder = ph || ''; t.addEventListener('input', () => { d[key] = t.value; save(); const c = stage.querySelector('.as-count'); if (c) c.textContent = wordCount(d[key]) + ' λέξεις'; }); return t; };
  const select = (key, opts) => { const s = el('select'); for (const o of opts) { const op = el('option', '', o); op.value = o; s.append(op); } s.value = d[key]; s.addEventListener('change', () => { d[key] = s.value; save(); }); return s; };

  const views = [
    () => {
      stage.append(el('p', 'as-help', 'Διάλεξε διαδρομή και επίπεδο, και μία από τις τρεις προτάσεις θέματος. Πρώτα προτείνονται όσα δεν έχουν δοθεί.'));
      stage.append(field('Διαδρομή', select('path', ['ΣΑΕΚ', 'ΕΟΠΠΕΠ', 'Διεθνές πρότυπο'])), field('Επίπεδο', select('level', ['Επίπεδο 1', 'Επίπεδο 2', 'Επίπεδο 3', 'Επίπεδο 4', 'Επίπεδο 5'])));
      sugg = sugg || suggest(data, d.given);
      const list = el('div', 'as-sugg');
      for (const s of sugg) {
        const b = el('button', 'as-card' + (d.topic === s.topic && d.group === s.group ? ' is-on' : '')); b.type = 'button';
        b.append(el('b', '', s.topic), el('span', '', 'Ομάδα ασθενών: ' + s.group), el('span', '', s.question));
        b.addEventListener('click', () => { d.topic = s.topic; d.group = s.group; d.question = s.question; if (!d.given.includes(s.key)) d.given.push(s.key); save(); render(); });
        list.append(b);
      }
      stage.append(list);
      const more = el('button', 'b-btn ghost', 'Άλλες προτάσεις'); more.type = 'button'; more.addEventListener('click', () => { sugg = suggest(data, d.given); render(); }); stage.append(more);
    },
    () => { stage.append(el('p', 'as-help', 'Το ερώτημα είναι αυτό που απαντά η εργασία. Μπορείς να το αλλάξεις με δικά σου λόγια.'), field('Θέμα', Object.assign(el('input'), { type: 'text', value: d.topic, oninput(e) { d.topic = e.target.value; save(); } })), field('Ερώτημα', area('question', 3))); },
    () => stage.append(el('p', 'as-help', 'Γράψε μία πηγή σε κάθε γραμμή: συγγραφέας ή φορέας, τίτλος, έτος. Προτίμησε επίσημες οδηγίες (π.χ. ERC) και αναγνωρισμένα συγγράμματα.'), area('sources', 8, 'ERC Guidelines 2025 — Basic Life Support')),
    () => stage.append(el('p', 'as-help', 'Γράψε το κείμενο με δικά σου λόγια. Αποθηκεύεται μόνο του σε αυτή τη συσκευή.'), area('text', 16), el('p', 'as-count', wordCount(d.text) + ' λέξεις')),
    () => stage.append(el('p', 'as-help', 'Γράψε πού στηρίζεται κάθε ισχυρισμός, π.χ. «Συμπιέσεις 100–120 το λεπτό — ERC 2025, ενότητα BLS».'), area('refs', 8)),
    () => { stage.append(el('p', 'as-help', 'Πριν την υποβολή, έλεγξε κάθε σημείο.')); for (const [i, t] of data.checklist.entries()) { const l = el('label', 'as-check'); const c = el('input'); c.type = 'checkbox'; c.checked = !!d.checks[i]; c.addEventListener('change', () => { d.checks[i] = c.checked; save(); renderBar(); }); l.append(c, el('span', '', t)); stage.append(l); } },
    () => {
      d.code = d.code || makeCode(); save();
      const ready = Object.values(d.checks).filter(Boolean).length === data.checklist.length && d.topic;
      stage.append(el('p', 'as-help', 'Η υποβολή γίνεται με email. Θα ανοίξει το πρόγραμμα αλληλογραφίας με έτοιμο θέμα. Πρόσεξε να επισυνάψεις το αρχείο σου πριν το στείλεις.'), el('p', 'as-subject', subject(d)));
      const a = el('a', 'b-btn', 'Άνοιγμα email'); a.href = ready ? mailtoLink(d) : '#'; if (!ready) { a.setAttribute('aria-disabled', 'true'); a.addEventListener('click', (e) => e.preventDefault()); }
      a.addEventListener('click', () => { if (ready) { d.sent = true; save(); } });
      const copy = el('button', 'b-btn ghost', 'Αντιγραφή θέματος'); copy.type = 'button'; copy.addEventListener('click', () => navigator.clipboard?.writeText(subject(d)).catch(() => {}));
      stage.append(a, copy, el('p', 'as-state', d.sent ? 'Κατάσταση: Στάλθηκε από σένα' : 'Κατάσταση: Πρόχειρο'));
      if (!ready) stage.append(el('p', 'as-help', 'Για να ανοίξει το email χρειάζονται θέμα και όλα τα σημεία του ελέγχου.'));
    },
  ];
  const renderBar = () => { bar.replaceChildren(); const p = el('button', 'b-btn ghost', 'Πίσω'); p.type = 'button'; p.disabled = d.step === 0; p.addEventListener('click', () => { d.step--; save(); render(); }); const n = el('button', 'b-btn', 'Επόμενο'); n.type = 'button'; n.disabled = d.step === STEPS.length - 1; n.addEventListener('click', () => { d.step++; save(); render(); }); bar.append(p, n); };
  function render() {
    nav.replaceChildren(...STEPS.map((s, i) => { const li = el('li', i === d.step ? 'is-on' : i < d.step ? 'is-done' : '', s); if (i === d.step) li.setAttribute('aria-current', 'step'); return li; }));
    stage.replaceChildren(); views[d.step](); renderBar();
  }
  render();
}
