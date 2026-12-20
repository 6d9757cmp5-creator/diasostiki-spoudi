/**
 * R4-16: a note on a single paragraph of a SAEK lesson. It uses the app's existing personal notes
 * (`ekab.personal-notes.v1`, same validation, same cloud sync): one note per paragraph, found again by an id made
 * from course, chapter and paragraph, so pressing «Σημείωση» on the same paragraph edits the same note.
 * Everything the user wrote stays private and is gathered in «Εσύ» → «Τα δικά μου».
 */
import { readNotes, writeNotes } from '../../services/notes/notes-store.js';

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
    <textarea id="lsNoteText" maxlength="2000" rows="5"></textarea>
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
  if (!notes) { msg.textContent = 'Οι σημειώσεις δεν είναι διαθέσιμες σε αυτή τη συσκευή.'; d.showModal?.(); return; }
  const mine = notes[id];
  text.value = mine?.body || '';
  d.querySelector('[data-where]').textContent = `${info.chapter} · παράγραφος ${info.para}`;
  msg.textContent = '';
  const del = d.querySelector('[data-delete]');
  del.hidden = !mine;
  const form = d.querySelector('form');
  form.onsubmit = (e) => {
    e.preventDefault();
    const body = text.value.trim();
    if (!body) { msg.textContent = 'Γράψε μια σημείωση ή πάτα Άκυρο.'; return; }
    try {
      const all = read() || {};
      all[id] = {
        title: `${info.chapter} · παράγραφος ${info.para}`.slice(0, 140), body: body.slice(0, 8000), section: 'saek',
        context: clean(info.snippet).slice(0, 180), href: `saek-course-${info.course}.html#lesson-${info.lesson}`, updatedAt: Date.now()
      };
      writeNotes(all);
      window.dispatchEvent(new Event('ekab:progress-changed'));
      info.onChange?.(true);
      d.close();
    } catch { msg.textContent = 'Δεν αποθηκεύτηκε. Δοκίμασε ξανά.'; }
  };
  del.onclick = () => {
    try { const all = read() || {}; delete all[id]; writeNotes(all); info.onChange?.(false); d.close(); } catch { msg.textContent = 'Δεν διαγράφηκε.'; }
  };
  d.showModal?.(); text.focus();
}

/** Which paragraphs of this chapter already have a note (a Set of paragraph numbers). */
export async function notedParagraphs(course, lesson, count) {
  const notes = read(), out = new Set();
  if (!notes) return out;
  for (let i = 1; i <= count; i++) if (notes[await noteId(course, lesson, i)]) out.add(i);
  return out;
}
