/**
 * R4-16: a note on a single paragraph of a SAEK lesson. It uses the app's existing personal notes
 * (`ekab.personal-notes.v1`, same validation, same cloud sync): one note per paragraph, found again by an id made
 * from course, chapter and paragraph, so pressing «Σημείωση» on the same paragraph edits the same note.
 * Everything the user wrote stays private and is gathered in «Εσύ» → «Τα δικά μου».
 */
import { isSupplementary } from '../../services/report/supplementary-points.mjs';
import { noteScope, watchNoteScope } from './note-return.mjs?v=1';
import { readNotes, writeNotes } from '../../services/notes/notes-store.js';

// The visible prefix keeps highlights searchable in the existing personal notes list and backups.
const MARK = 'Επισήμανση · ';
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
// Keep the occurrence and its short surrounding text in the two existing searchable fields.
const PHRASE = 'Επισήμανση φράσης · ';
function offsets(paragraph, quote) {
  const starts = [];
  if (quote) {
    for (let from = paragraph.indexOf(quote); from >= 0; from = paragraph.indexOf(quote, from + 1)) starts.push(from);
  }
  return starts;
}
export function phraseOf(note, paragraph) {
  if (!note?.title.startsWith(PHRASE)) return null;
  const count = /^(\d+) από (\d+) · /.exec(note.title.slice(PHRASE.length));
  const quote = count ? note.context.split('【')[1]?.split('】')[0] : note.context;
  if (!quote) return null;
  const starts = offsets(paragraph, quote);
  if (starts.length !== (count ? Number(count[2]) : 1)) return null;
  const index = count ? Number(count[1]) - 1 : 0;
  if (starts[index] === undefined) return null;
  const match = {start: starts[index], quote};
  if (count && phraseContext(match, paragraph) !== note.context) return null;
  return match;
}
export function phraseContext({start, quote}, paragraph) {
  if (offsets(paragraph, quote).length === 1) return quote;
  const end = start + quote.length;
  const before = Array.from(paragraph.slice(0, start)).slice(-8).join('').replaceAll('【', '(');
  const after = Array.from(paragraph.slice(end)).slice(0, 8).join('');
  return before + '【' + quote + '】' + after;
}
export function phraseTitle(phrase, paragraph) {
  const starts = offsets(paragraph, phrase.quote);
  const index = starts.indexOf(phrase.start);
  if (index < 0) throw Error('changed selection');
  return PHRASE + (starts.length > 1 ? `${index + 1} από ${starts.length} · ` : '');
}
export async function noteId(course, lesson, para) {
  const bytes = new TextEncoder().encode(`paragraph|${course}|${lesson}|${para}`);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}
// Keep both generations of numeric keys readable without rewriting stored notes.
// The new examples were inserted among existing paragraphs. Their positions
// must not capture notes that used to belong to the following text.
export function paragraphSlots(snippets, parts, saved) {
  const original = snippets.map((_, i) => i).filter(i => !parts[i]);
  const slots = new Map();
  function matches(note, i) {
    return note.title.startsWith(PHRASE) ? !!phraseOf(note, snippets[i])
      : note.context === clean(snippets[i]).slice(0, 180);
  }
  for (const [i, note] of saved.entries()) {
    if (!note) continue;
    const old = original[i];
    const shifted = old !== undefined && old !== i && matches(note, old);
    // A short quote may occur in both places. Keep such notes in the personal
    // list rather than guessing which passage should be highlighted.
    if (old !== i && shifted === matches(note, i)) continue;
    const target = shifted ? old : i;
    if (!slots.has(target)) slots.set(target, i + 1);
  }
  return snippets.map((_, i) => slots.get(i) ??
    (parts[i] ? 'example-' + parts[i] : original.indexOf(i) === i ? i + 1 : 'original-' + (original.indexOf(i) + 1)));
}

async function keysFor(course, lesson, layout, notes) {
  if (layout.points) return Promise.all(layout.points.map(point => noteId(course, lesson, point)));
  const ids = await Promise.all(layout.snippets.map((_, i) => noteId(course, lesson, i + 1)));
  const slots = paragraphSlots(layout.snippets, layout.parts, ids.map(id => notes?.[id]));
  return Promise.all(slots.map(slot => typeof slot === 'number' ? ids[slot - 1] : noteId(course, lesson, slot)));
}

const read = () => { try { return readNotes(); } catch { return null; } };

let sheet;
let opening = 0;
function resetSheet() {
  opening++;
  if (!sheet) return;
  if (sheet.open) sheet.close();
  sheet.replaceChildren();
  sheet.remove();
  sheet = null;
}
if (typeof window !== 'undefined') watchNoteScope(resetSheet);
function ensureSheet() {
  if (sheet) return sheet;
  sheet = document.createElement('dialog');
  sheet.id = 'lsNoteSheet'; sheet.className = 'b-sheet b-report-sheet'; sheet.setAttribute('aria-labelledby', 'lsNoteT');
  sheet.innerHTML = `<form method="dialog" class="b-report-form">
    <div class="ws-head"><h2 id="lsNoteT">Η σημείωσή μου</h2></div>
    <label class="b-report-label" for="lsNoteText">Τι θέλεις να θυμάσαι εδώ;</label>
    <textarea id="lsNoteText" maxlength="8000" rows="4"></textarea>
    <label class="ls-mark-choice"><input type="checkbox" id="lsMark"> <span data-kind>Επισήμανση παραγράφου</span></label>
    <small data-quote hidden></small>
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
  const scope = noteScope();
  if (info.scope !== undefined && info.scope !== scope) return;
  const request = ++opening;
  const exam = info.course === 'eoppep';
  const international = info.course === 'global';
  // Keep the existing synced note schema readable by older versions.
  const localLink = international || (exam && (isSupplementary(info.lesson) || /^eoppep-practical-[1-6]$/.test(info.lesson)));
  const seminar = info.course === 'seminar';
  const locationLabel = info.locationLabel || (exam || international || seminar || info.exercise ? info.chapter : `${info.chapter} · παράγραφος ${info.para}`);
  const notes = read();
  const id = info.layout ? (await keysFor(info.course, info.lesson, info.layout, notes))[info.para - 1]
    : await noteId(info.course, info.lesson, info.para);
  if (request !== opening || scope !== noteScope()) return;
  const d = ensureSheet();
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
  d.querySelector('[data-where]').textContent = info.displayLabel || locationLabel;
  msg.textContent = '';
  const previous = phraseOf(mine, info.snippet);
  const tooLong = info.selection?.quote?.length > 180;
  const repeated = info.selection?.quote && offsets(info.snippet, info.selection.quote).length > 1;
  const ambiguous = repeated && (/[【】]/.test(info.selection.quote) || phraseContext(info.selection, info.snippet).length > 180);
  const invalid = tooLong || info.selection?.outside || ambiguous;
  let phrase = previous;
  if (info.whole) phrase = null;
  else if (info.selection?.quote && !invalid) phrase = info.selection;
  const changed = mine && (mine.title.startsWith(PHRASE) ? !previous : mine.context !== context);
  const preview = d.querySelector('[data-quote]');
  preview.hidden = !phrase && !changed;
  preview.textContent = phrase ? '«' + phrase.quote + '»' : '';
  if (!phrase && changed) preview.textContent = 'Προηγούμενο απόσπασμα «' + mine.context + '»';
  d.querySelector('[data-kind]').textContent = phrase ? 'Επισήμανση φράσης' : 'Επισήμανση παραγράφου';
  if (info.subject && !phrase) d.querySelector('[data-kind]').textContent = 'Επισήμανση ' + info.subject;
  if (info.exercise && !phrase) d.querySelector('[data-kind]').textContent = 'Επισήμανση εκφώνησης';
  if (exam && !phrase) d.querySelector('[data-kind]').textContent = 'Επισήμανση κειμένου';
  mark.checked = !!info.whole || !!phrase || (mark.checked && !changed);
  if (invalid) {
    msg.textContent = tooLong ? 'Επίλεξε έως 180 χαρακτήρες στην ίδια παράγραφο.' : 'Επίλεξε κείμενο μέσα σε μία παράγραφο.';
    if (ambiguous) msg.textContent = 'Η φράση επαναλαμβάνεται. Διάλεξε ένα διακριτό απόσπασμα έως 180 χαρακτήρες.';
  } else if (changed) {
    msg.textContent = 'Το κείμενο άλλαξε. Για να αλλάξεις την επισήμανση, επίλεξε νέο κείμενο ή ολόκληρη την παράγραφο.';
  } else if ((info.selection?.quote && (mine?.title.startsWith(MARK) || previous)) || (info.whole && previous)) {
    msg.textContent = 'Η νέα επιλογή θα αντικαταστήσει την προηγούμενη επισήμανση.';
  }
  for (const control of [mark, text, form.querySelector('[type=submit]')]) control.disabled = !notes;
  form.querySelector('[type=submit]').disabled = !notes || !!invalid;
  if (!notes) {
    msg.textContent = 'Οι σημειώσεις δεν είναι διαθέσιμες σε αυτή τη συσκευή.';
    form.onsubmit = e => e.preventDefault();
    del.hidden = true;
    d.showModal?.();
    return;
  }
  function save(remove) {
    if (request !== opening || scope === null || scope !== noteScope()) {
      if (request === opening) resetSheet();
      return;
    }
    try {
      const all = read();
      if (!all || JSON.stringify(all[id]) !== JSON.stringify(mine)) {
        msg.textContent = 'Οι σημειώσεις άλλαξαν. Κλείσε το παράθυρο και δοκίμασε ξανά.';
        return;
      }
      if (remove) delete all[id];
      else {
        const prefix = phrase ? phraseTitle(phrase, info.snippet) : MARK;
        all[id] = {
          title: ((mark.checked ? prefix : '') + locationLabel).slice(0, 140),
          body: text.value.trim(), section: seminar ? 'seminar' : international ? 'general' : exam ? 'eoppep' : 'saek',
          context: mark.checked && phrase ? phraseContext(phrase, info.snippet) : context,
          href: seminar ? 'seminar-prep.html#' + info.seminar : localLink ? '' : exam ? 'theory.html?question=' + info.lesson : `saek-course-${info.course}.html#lesson-${info.lesson}`, updatedAt: Date.now()
        };
      }
      writeNotes(all);
      window.dispatchEvent(new Event('ekab:progress-changed'));
      info.onChange?.(!remove, !remove && mark.checked, !remove && mark.checked ? phrase : null);
      d.close();
    } catch { msg.textContent = 'Η αλλαγή δεν αποθηκεύτηκε. Δοκίμασε ξανά.'; }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    if (invalid) return;
    if (changed && !mark.checked && (mine.title.startsWith(MARK) || mine.title.startsWith(PHRASE))) {
      msg.textContent = 'Η παλιά επισήμανση διατηρήθηκε. Επίλεξε νέα επισήμανση ή πάτησε «Διαγραφή».';
      return;
    }
    if (!text.value.trim() && !mark.checked) {
      if ((mine?.title.startsWith(MARK) || mine?.title.startsWith(PHRASE)) && !mine.body) save(true);
      else msg.textContent = 'Γράψε μια σημείωση ή επίλεξε επισήμανση.';
      return;
    }
    save(false);
  };
  del.onclick = () => save(true);
  d.showModal?.(); text.focus();
}

// Share a single read for a page with many independent point IDs.
// Never retain a snapshot across pages, edits or account changes.
export function readPointNotes(course) {
  const notes = read();
  if (!notes || !Object.keys(notes).length) return () => null;
  return async (point, text) => (await notedParagraphs(course, point, [text], null, notes)).get(1);
}
export async function notedParagraphs(course, lesson, snippets, layout, notes = read()) {
  const out = new Map();
  if (!notes) return out;
  const ids = layout && await keysFor(course, lesson, layout, notes);
  for (const [i, snippet] of snippets.entries()) {
    const id = ids ? ids[i] : await noteId(course, lesson, i + 1);
    const note = notes[id];
    if (note) {
      const phrase = phraseOf(note, snippet);
      const marked = !!phrase || (note.title.startsWith(MARK) && note.context === clean(snippet).slice(0, 180));
      const matches = note.title.startsWith(PHRASE) ? !!phrase : note.context === clean(snippet).slice(0, 180);
      out.set(i + 1, {marked, phrase, returnId: matches ? id : null});
    }
  }
  return out;
}
