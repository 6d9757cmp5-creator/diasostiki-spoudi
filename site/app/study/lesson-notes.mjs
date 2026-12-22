/**
 * R4-16: a note on a single paragraph of a SAEK lesson. It uses the app's existing personal notes
 * (`ekab.personal-notes.v1`, same validation, same cloud sync): one note per paragraph, found again by an id made
 * from course, chapter and paragraph, so pressing «Σημείωση» on the same paragraph edits the same note.
 * Everything the user wrote stays private and is gathered in «Εσύ» → «Τα δικά μου».
 */
import { readNotes, writeNotes } from '../../services/notes/notes-store.js';

// The visible prefix keeps highlights searchable in the existing personal notes list and backups.
const MARK = 'Επισήμανση · ';
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
async function noteId(course, lesson, para) {
  const bytes = new TextEncoder().encode(`paragraph|${course}|${lesson}|${para}`);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const read = () => { try { return readNotes(); } catch { return null; } };

let sheet;
function ensureSheet() {
  if (sheet) return sheet;
  sheet = document.createElement('dialog');
  sheet.id = 'lsNoteSheet'; sheet.className = 'b-sheet b-report-sheet'; sheet.setAttribute('aria-labelledby', 'lsNoteT');
  sheet.innerHTML = `<form method="dialog" class="b-report-form">
    <div class="ws-head"><h2 id="lsNoteT">Η σημείωσή μου</h2></div>
    <label class="b-report-label" for="lsNoteText">Τι θέλεις να θυμάσαι εδώ;</label>
    <textarea id="lsNoteText" maxlength="8000" rows="4"></textarea>
    <label class="ls-mark-choice"><input type="checkbox" id="lsMark"> Επισήμανση παραγράφου</label>
    <small>Μπορείς να αποθηκεύσεις μόνο την επισήμανση. Θα τη βρεις στην ενότητα «Τα δικά μου» μαζί με τις σημειώσεις.</small>
    <p class="b-report-where" data-where></p>
    <p class="b-report-msg" data-msg role="status" aria-live="polite"></p>
    <div class="b-sub-actions"><button type="button" class="b-sub-later" data-delete hidden>Διαγραφή</button><button type="button" class="b-sub-later" data-cancel>Άκυρο</button><button type="submit" class="b-report-send">Αποθήκευση</button></div>
  </form>`;
  document.body.append(sheet);
  sheet.querySelector('[data-cancel]').onclick = () => sheet.close();
  return sheet;
}

/** Opens the note sheet for one paragraph. `info` = {course, lesson, para, chapter, snippet, onChange}. */
export async function openNote(info) {
  const d = ensureSheet();
  const id = await noteId(info.course, info.lesson, info.para);
  const notes = read();
  const msg = d.querySelector('[data-msg]'), text = d.querySelector('#lsNoteText');
  const del = d.querySelector('[data-delete]'), mark = d.querySelector('#lsMark');
  const form = d.querySelector('form');
  form.onsubmit = null;
  del.onclick = null;
  const mine = notes?.[id];
  const context = clean(info.snippet).slice(0, 180);
  text.value = mine?.body || '';
  mark.checked = !!mine?.title.startsWith(MARK);
  del.hidden = !mine;
  d.querySelector('[data-where]').textContent = `${info.chapter} · παράγραφος ${info.para}`;
  msg.textContent = '';
  const changed = mine && mine.context !== context;
  mark.checked = info.highlight === true || (mark.checked && !changed);
  if (changed) msg.textContent = 'Η παράγραφος άλλαξε. Αν αποθηκεύσεις, η σημείωση θα συνδεθεί με το σημερινό κείμενο.';
  for (const control of [mark, text, form.querySelector('[type=submit]')]) control.disabled = !notes;
  if (!notes) {
    msg.textContent = 'Οι σημειώσεις δεν είναι διαθέσιμες σε αυτή τη συσκευή.';
    form.onsubmit = e => e.preventDefault();
    del.hidden = true;
    d.showModal?.();
    return;
  }
  function save(remove) {
    try {
      const all = read();
      if (!all || JSON.stringify(all[id]) !== JSON.stringify(mine)) {
        msg.textContent = 'Οι σημειώσεις άλλαξαν. Κλείσε το παράθυρο και δοκίμασε ξανά.';
        return;
      }
      if (remove) delete all[id];
      else all[id] = {
        title: `${mark.checked ? MARK : ''}${info.chapter} · παράγραφος ${info.para}`.slice(0, 140),
        body: text.value.trim(), section: 'saek', context,
        href: `saek-course-${info.course}.html#lesson-${info.lesson}`, updatedAt: Date.now()
      };
      writeNotes(all);
      window.dispatchEvent(new Event('ekab:progress-changed'));
      info.onChange?.(!remove, !remove && mark.checked);
      d.close();
    } catch { msg.textContent = 'Η αλλαγή δεν αποθηκεύτηκε. Δοκίμασε ξανά.'; }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!text.value.trim() && !mark.checked) {
      if (mine?.title.startsWith(MARK) && !mine.body) save(true);
      else msg.textContent = 'Γράψε μια σημείωση ή επίλεξε επισήμανση.';
      return;
    }
    save(false);
  };
  del.onclick = () => save(true);
  d.showModal?.(); text.focus();
}

export async function notedParagraphs(course, lesson, snippets) {
  const notes = read(), out = new Map();
  if (!notes) return out;
  for (const [i, snippet] of snippets.entries()) {
    const note = notes[await noteId(course, lesson, i + 1)];
    if (note) out.set(i + 1, note.title.startsWith(MARK) && note.context === clean(snippet).slice(0, 180));
  }
  return out;
}
