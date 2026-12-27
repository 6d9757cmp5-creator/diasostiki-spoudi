/**
 * R4-21: «Το ημερολόγιό μου» — the user's own log of practice hours and skills, kept only on this device
 * (key ekab.practicelog.v1). Marked «δική μου καταγραφή»: it is not an official certificate, and it takes no patient data.
 */
const KEY = 'ekab.practicelog.v1';
export const SKILLS = ['ΚΑΡΠΑ και απινιδωτής', 'Ζωτικά σημεία', 'ΗΚΓ', 'Αεραγωγός και οξυγόνο', 'Ακινητοποίηση και μεταφορά', 'Αιμορραγία και τραύματα', 'Επικοινωνία και παράδοση', 'Άλλη δεξιότητα'];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

const settings = ['', 'Εργαστήριο', 'Προσομοίωση', 'Πρακτική με επίβλεψη', 'Επανάληψη'];

function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}

function validRow(r) {
  const m = r?.minutes;
  if (typeof m !== 'number' && !(typeof m === 'string' && /^\d+$/.test(m))) return false;
  return SKILLS.includes(r.skill) && Number.isInteger(Number(m)) &&
    Number(m) >= 1 && Number(m) <= 1440 && validDay(r.date);
}

// The raw snapshot stays local. Use it only to detect changes before exporting or erasing.
export function inspectLog(storage) {
  let raw;
  try { raw = (storage ?? globalThis.localStorage).getItem(KEY); }
  catch { return {state:'unavailable', rows:[]}; }
  try {
    const list = JSON.parse(raw ?? '[]');
    if (Array.isArray(list)) {
      const rows = list.filter(validRow);
      return {raw, rows, state:rows.length === list.length ? 'ok' : 'damaged'};
    }
  } catch { /* Leave the original data untouched. */ }
  return {raw, state:'damaged', rows:[]};
}
export function readLog(storage) {
  return inspectLog(storage).rows;
}

export function eraseLog(snapshot, storage) {
  if (typeof snapshot?.raw !== 'string') return 'failed';
  try {
    const device = storage ?? globalThis.localStorage;
    if (device.getItem(KEY) !== snapshot.raw) return 'changed';
    device.removeItem(KEY);
    return 'removed';
  } catch { return 'failed'; }
}
export function watchPractice(refresh) {
  const onStorage = event => {
    if (event.key === KEY || event.key === null) refresh();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', refresh);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', refresh);
  };
}
function updateLog(change) {
  try {
    const snapshot = inspectLog();
    if (snapshot.state !== 'ok') return false;
    const rows = change(snapshot.rows);
    if (rows.length) localStorage.setItem(KEY, JSON.stringify(rows));
    else localStorage.removeItem(KEY);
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
  const note = el('select', {}, ...settings.map(value => el('option', {value, textContent:value || 'Χωρίς επιλογή'})));
  const add = el('button', { type: 'submit', className: 'pl-add', textContent: 'Πρόσθεσε στο ημερολόγιο' });
  const msg = el('p', { className: 'pl-msg' }); msg.setAttribute('role', 'status'); msg.tabIndex = -1;
  const form = el('form', { className: 'pl-form' }, field('Ημερομηνία', date), field('Δεξιότητα', skill), field('Λεπτά', minutes), field('Πλαίσιο άσκησης (προαιρετικά)', note), add, msg);
  const sum = el('div', { className: 'pl-sum' });
  const list = el('ul', { className: 'pl-list' });
  root.replaceChildren(
    el('p', { className: 'pl-warn' }, el('b', { textContent: 'Δική μου καταγραφή. ' }), 'Δεν είναι επίσημη βεβαίωση. Καταγράφεις μόνο την άσκησή σου, χωρίς στοιχεία ασθενών. Το ημερολόγιο μένει στη συσκευή σου.'),
    form, sum, list,
    el('p', { className: 'pl-msg' }, 'Για φορείς και επόπτες: ', el('a', { href: 'supervisors.html', textContent: 'Υπό κατασκευή' }), '.'));

  const actions = (snapshot) => {
    const damaged = snapshot.state === 'damaged';
    const box = el('details', {className:'pl-actions'}, el('summary', {}, snapshot.rows.length ? 'Αντίγραφο και διαγραφή' : 'Διαχείριση ημερολογίου'));
    const exportInfo = snapshot.rows.length ? 'Το αρχείο περιέχει ημερομηνία, δεξιότητα και λεπτά, χωρίς σημειώσεις. ' : 'Δεν υπάρχουν αναγνώσιμες εγγραφές για λήψη. ';
    const help = el('p', {}, exportInfo + 'Η διαγραφή αφορά μόνο το ημερολόγιο σε αυτόν τον φυλλομετρητή. Όσα αρχεία κατέβασες παραμένουν.');
    const buttons = el('div', {className:'pl-buttons'});
    if (snapshot.rows.length) {
      const download = el('button', { type:'button', className:'pl-del', textContent:'Λήψη πίνακα χωρίς σημειώσεις' });
      download.addEventListener('click', () => {
        if (inspectLog().raw !== snapshot.raw) {
          paint();
          msg.textContent = 'Το ημερολόγιο άλλαξε. Έλεγξέ το πριν το κατεβάσεις.';
          return;
        }
        try { downloadLog(snapshot.rows); }
        catch { msg.textContent = 'Η λήψη δεν ξεκίνησε. Δοκίμασε ξανά.'; }
      });
      buttons.append(download);
    }
    const erase = el('button', {type:'button', className:'pl-del', textContent:'Διαγραφή ημερολογίου'});
    erase.addEventListener('click', () => {
      const scope = damaged ? 'Θα χαθούν και όσα στοιχεία δεν διαβάζονται.' : 'Θα χαθούν όλες οι καταγραφές (' + snapshot.rows.length + ') μαζί με τις σημειώσεις τους.';
      if (!window.confirm('Να διαγραφεί οριστικά το ημερολόγιο από αυτόν τον φυλλομετρητή; ' + scope)) return;
      const result = eraseLog(snapshot);
      paint();
      msg.textContent = {
        removed:'Το ημερολόγιο διαγράφηκε από αυτόν τον φυλλομετρητή.',
        failed:'Η διαγραφή απέτυχε. Έλεγξε τις ρυθμίσεις αποθήκευσης.',
        changed:'Το ημερολόγιο άλλαξε σε άλλη καρτέλα. Η διαγραφή ακυρώθηκε.'
      }[result];
      msg.focus();
    });
    buttons.append(erase);
    box.append(help, buttons);
    return box;
  };
  const paint = () => {
    const snapshot = inspectLog();
    const stamp = row => Number.isFinite(row.id) ? row.id : 0;
    const rows = snapshot.rows.sort((a,b) => b.date.localeCompare(a.date) || stamp(b) - stamp(a));
    const t = totals(rows);
    const ok = snapshot.state === 'ok';
    add.disabled = !ok;
    sum.replaceChildren();
    if (!ok) {
      const notice = snapshot.state === 'unavailable'
        ? 'Δεν υπάρχει πρόσβαση στην αποθήκευση της συσκευής. Έλεγξε τις ρυθμίσεις του φυλλομετρητή.'
        : 'Το ημερολόγιο δεν διαβάστηκε ολόκληρο. Η αποθήκευση σταμάτησε για να μη χαθούν στοιχεία. Στο σύνολο και στο αρχείο εμφανίζονται μόνο οι αναγνώσιμες καταγραφές.';
      sum.append(el('p', {className:'pl-warn'}, notice));
    }
    if (rows.length || ok) {
      sum.append(el('p', { className:'pl-total', textContent:rows.length ? `Σύνολο: ${hoursText(t.all)} σε ${rows.length} ${rows.length === 1 ? 'καταγραφή' : 'καταγραφές'}` : 'Δεν έχεις καταγραφές ακόμα. Πρόσθεσε την πρώτη σου πιο πάνω.' }),
        ...Object.entries(t.by).map(([k, v]) => el('p', { className:'pl-skill', textContent:`${k}: ${hoursText(v)}` })));
    }
    if (rows.length || snapshot.state === 'damaged') sum.append(actions(snapshot));
    list.replaceChildren(...rows.map((r) => {
      const del = el('button', { type: 'button', className: 'pl-del', textContent: 'Διαγραφή' });
      del.disabled = !ok;
      del.setAttribute('aria-label', `Διαγραφή καταγραφής: ${r.skill}, ${r.date}`);
      del.addEventListener('click', () => {
        if (!window.confirm('Να διαγραφεί η καταγραφή για ' + r.skill + ' στις ' + r.date + ' (' + hoursText(Number(r.minutes)) + ');')) return;
        const removed = updateLog(items => {
          const index = items.findIndex(x => JSON.stringify(x) === JSON.stringify(r));
          if (index < 0) throw new Error('Practice entry changed');
          items.splice(index, 1);
          return items;
        });
        msg.textContent = removed ? 'Η καταγραφή διαγράφηκε.' : 'Η διαγραφή απέτυχε. Δοκίμασε ξανά.';
        paint(); msg.focus();
      });
      return el('li', {}, el('span', { className: 'pl-t' }, el('b', { textContent: r.skill }), el('span', { textContent: `${r.date} · ${hoursText(Number(r.minutes))}${typeof r.note === 'string' && r.note ? ` · ${r.note}` : ''}` })), del);
    }));
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = Number(minutes.value);
    if (!validRow({skill:skill.value, date:date.value, minutes:m}) || date.value > today || !settings.includes(note.value)) { msg.textContent = 'Έλεγξε την ημερομηνία (όχι μελλοντική) και τα λεπτά (1 έως 1440).'; return; }
    if (!updateLog(items => [...items, { id: Date.now(), date: date.value, skill: skill.value, minutes: m, note: note.value }])) {
      msg.textContent = 'Δεν αποθηκεύτηκε. Έλεγξε τον χώρο και τις ρυθμίσεις αποθήκευσης της συσκευής.';
      return;
    }
    minutes.value = ''; note.value = ''; msg.textContent = 'Προστέθηκε.'; paint(); minutes.focus();
  });
  watchPractice(() => { msg.textContent = ''; paint(); });
  paint();
}
