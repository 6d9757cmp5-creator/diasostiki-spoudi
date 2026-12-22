/**
 * R4-21: «Το ημερολόγιό μου» — the user's own log of practice hours and skills, kept only on this device
 * (key ekab.practicelog.v1). Marked «δική μου καταγραφή»: it is not an official certificate, and it takes no patient data.
 */
const KEY = 'ekab.practicelog.v1';
export const SKILLS = ['ΚΑΡΠΑ και απινιδωτής', 'Ζωτικά σημεία', 'ΗΚΓ', 'Αεραγωγός και οξυγόνο', 'Ακινητοποίηση και μεταφορά', 'Αιμορραγία και τραύματα', 'Επικοινωνία και παράδοση', 'Άλλη δεξιότητα'];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function validRow(r) {
  return r && SKILLS.includes(r.skill) && Number.isInteger(Number(r.minutes)) &&
    Number(r.minutes) >= 1 && Number(r.minutes) <= 1440 &&
    typeof r.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.date);
}
function storedRows(storage) {
  const list = JSON.parse((storage ?? globalThis.localStorage).getItem(KEY) ?? '[]');
  if (!Array.isArray(list)) throw new TypeError('Invalid practice log');
  return list;
}
export function readLog(storage) {
  try { return storedRows(storage).filter(validRow); } catch { return []; }
}
function updateLog(change) {
  try {
    const rows = storedRows();
    if (!rows.every(validRow)) return false;
    localStorage.setItem(KEY, JSON.stringify(change(rows)));
    return true;
  } catch { return false; }
}
export const hoursText = (minutes) => { const h = Math.floor(minutes / 60), m = minutes % 60; return h ? `${h} ώ ${m} λ` : `${m} λ`; };
export function totals(list) {
  const by = {};
  for (const r of list) by[r.skill] = (by[r.skill] || 0) + Number(r.minutes);
  return { all: list.reduce((s, r) => s + Number(r.minutes), 0), by };
}

// Export only fixed fields. Free text and internal identifiers remain on this device.
export function practiceCsv(rows) {
  const lines = [['Ημερομηνία', 'Δεξιότητα', 'Λεπτά', 'Προέλευση']];
  for (const row of rows.filter(validRow)) {
    lines.push([row.date, row.skill, Number(row.minutes), 'Δική μου καταγραφή']);
  }
  return '\uFEFF' + lines.map(line => line.join(',')).join('\r\n') + '\r\n';
}
function downloadLog(rows) {
  const link = el('a', {download: 'imerologio-praktikis.csv'});
  link.href = URL.createObjectURL(new Blob([practiceCsv(rows)], {type:'text/csv;charset=utf-8'}));
  document.body.append(link);
  try { link.click(); }
  finally { link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 30000); }
}

export function mountPracticeLog(root) {
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const field = (label, control) => el('label', { className: 'pl-field' }, el('span', { textContent: label }), control);
  const date = el('input', { type: 'date', value: today, max: today, required: true });
  const skill = el('select', {}, ...SKILLS.map((s) => el('option', { value: s, textContent: s })));
  const minutes = el('input', { type: 'number', min: 1, max: 1440, inputMode: 'numeric', placeholder: 'π.χ. 30', required: true });
  const note = el('input', { type: 'text', maxLength: 120, placeholder: 'π.χ. εξάσκηση στο εργαστήριο', autocomplete: 'off' });
  const add = el('button', { type: 'submit', className: 'pl-add', textContent: 'Πρόσθεσε στο ημερολόγιο' });
  const msg = el('p', { className: 'pl-msg' }); msg.setAttribute('role', 'status');
  const form = el('form', { className: 'pl-form' }, field('Ημερομηνία', date), field('Δεξιότητα', skill), field('Λεπτά', minutes), field('Σημείωση (προαιρετικά)', note), add, msg);
  const sum = el('div', { className: 'pl-sum' });
  const list = el('ul', { className: 'pl-list' });
  root.replaceChildren(
    el('p', { className: 'pl-warn' }, el('b', { textContent: 'Δική μου καταγραφή. ' }), 'Δεν είναι επίσημη βεβαίωση. Μην γράφεις στοιχεία ασθενών (ονόματα, ΑΜΚΑ, τηλέφωνα, ημερομηνίες γέννησης). Μένει μόνο σε αυτή τη συσκευή.'),
    form, sum, list,
    el('p', { className: 'pl-msg' }, 'Για φορείς και επόπτες: ', el('a', { href: 'supervisors.html', textContent: 'Υπό κατασκευή' }), '.'));

  const paint = () => {
    const rows = readLog().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    const t = totals(rows);
    sum.replaceChildren(el('p', { className: 'pl-total', textContent: rows.length ? `Σύνολο: ${hoursText(t.all)} σε ${rows.length} καταγραφές` : 'Δεν έχεις καταγραφές ακόμα. Πρόσθεσε την πρώτη σου πιο πάνω.' }),
      ...Object.entries(t.by).map(([k, v]) => el('p', { className: 'pl-skill', textContent: `${k}: ${hoursText(v)}` })));
    if (rows.length) {
      const download = el('button', { type:'button', className:'pl-del', textContent:'Λήψη CSV χωρίς σημειώσεις' });
      download.addEventListener('click', () => downloadLog(rows));
      sum.append(download);
    }
    list.replaceChildren(...rows.map((r) => {
      const del = el('button', { type: 'button', className: 'pl-del', textContent: 'Διαγραφή' });
      del.setAttribute('aria-label', `Διαγραφή καταγραφής: ${r.skill}, ${r.date}`);
      del.addEventListener('click', () => {
        const removed = updateLog(items => {
          const index = items.findIndex(x => JSON.stringify(x) === JSON.stringify(r));
          if (index < 0) throw new Error('Practice entry changed');
          items.splice(index, 1);
          return items;
        });
        msg.textContent = removed ? 'Η καταγραφή διαγράφηκε.' : 'Η διαγραφή απέτυχε. Δοκίμασε ξανά.';
        paint();
      });
      return el('li', {}, el('span', { className: 'pl-t' }, el('b', { textContent: r.skill }), el('span', { textContent: `${r.date} · ${hoursText(Number(r.minutes))}${r.note ? ` · ${r.note}` : ''}` })), del);
    }));
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = Math.round(Number(minutes.value));
    if (!(m >= 1 && m <= 1440) || !date.value || date.value > today) { msg.textContent = 'Έλεγξε την ημερομηνία (όχι μελλοντική) και τα λεπτά (1 έως 1440).'; return; }
    if (!updateLog(items => [...items, { id: Date.now(), date: date.value, skill: skill.value, minutes: m, note: note.value.trim().slice(0, 120) }])) {
      msg.textContent = 'Δεν αποθηκεύτηκε. Έλεγξε τον χώρο και τις ρυθμίσεις αποθήκευσης της συσκευής.';
      return;
    }
    minutes.value = ''; note.value = ''; msg.textContent = 'Προστέθηκε.'; paint(); minutes.focus();
  });
  paint();
}
