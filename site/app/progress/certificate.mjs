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

export function certificateText({ kind, title, name }) {
  const who = name && name.trim() ? name.trim() : 'Το όνομά σου';
  return kind === 'final'
    ? { head: 'Βεβαίωση ολοκλήρωσης', who, line: 'ολοκλήρωσε το πρόγραμμα σπουδών και πέτυχε στην τελική εξέταση, με βάση επιτυχίας 70%.' }
    : { head: 'Βεβαίωση επιπέδου', who, line: 'ολοκλήρωσε το επίπεδο «' + title + '» και πέτυχε στην εξέταση του επιπέδου, με βάση επιτυχίας 70%.' };
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };

export async function mountCertificates(root, dataUrl) {
  const data = await fetch(dataUrl).then((r) => r.json());
  const keys = [...data.levels.map((l) => String(l.key)), 'final'];
  const log = read(LOG_KEY, {});
  const passed = passedKeys(log, keys);
  const title = (k) => (k === 'final' ? 'Τελική εξέταση' : data.levels.find((l) => String(l.key) === k)?.title || '');

  const nameRow = el('div', 'ct-name');
  const label = el('label', '', 'Όνομα που θα γράφει η βεβαίωση'); label.htmlFor = 'ctName';
  const input = el('input'); input.id = 'ctName'; input.type = 'text'; input.autocomplete = 'name'; input.maxLength = 60;
  input.value = String(localStorage.getItem(NAME_KEY) || '');
  nameRow.append(label, input, el('p', 'ct-note', 'Το όνομα μένει μόνο σε αυτή τη συσκευή.'));
  root.append(nameRow);

  const sample = !passed.length;
  if (sample) {
    root.append(el('p', 'ct-empty', 'Δεν έχεις ακόμη βεβαίωση. Όταν περάσεις την εξέταση ενός επιπέδου με 70% και πάνω, θα εμφανιστεί εδώ. Από κάτω βλέπεις ένα δείγμα για να δεις πώς θα είναι.'));
    const a = el('a', 'b-btn', 'Πήγαινε στο Διεθνές πρότυπο'); a.href = 'global-standard.html'; root.append(a);
  }
  const shown = sample ? ['1'] : passed;
  const stage = el('div', 'ct-list'); root.append(stage);
  const paint = () => {
    stage.replaceChildren();
    for (const k of shown) {
      const t = certificateText({ kind: k === 'final' ? 'final' : 'level', title: title(k), name: input.value });
      const sec = el('section', 'ct-item' + (k === 'final' ? ' is-final' : '')); sec.dataset.k = k;
      const cert = el('div', 'ct-cert'); cert.setAttribute('role', 'img'); cert.setAttribute('aria-label', t.head + ' για ' + t.who);
      const img = el('img'); img.src = 'media/icon.svg'; img.alt = ''; img.className = 'ct-emblem';
      cert.append(img, el('div', 'ct-brand', 'Διασωστική Σπουδή'), el('div', 'ct-head', t.head), el('div', 'ct-cert-sub', 'Βεβαιώνεται ότι'),
        el('div', 'ct-who', t.who), el('div', 'ct-line', t.line), el('div', 'ct-date', sample ? 'Δείγμα' : completionDate(log, k)));
      const heading = (sample ? 'Δείγμα · ' : '') + (k === 'final' ? 'Τελική εξέταση' : 'Επίπεδο ' + (/^\d+$/.test(k) ? k : '· ' + title(k)));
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
