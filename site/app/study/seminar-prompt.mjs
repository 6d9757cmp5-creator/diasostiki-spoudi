import {seminarTarget} from '../../services/report/seminar-points.mjs';
import {noteButton} from './lesson-report.js?v=34';
import {notedParagraphs} from './lesson-notes.mjs?v=13';
import {watchNoteScope, revealNote} from './note-return.mjs?v=3';

// A written prompt and its model answer share a report ID, but never a note.
// Keep the original key on model answers so existing theory notes still open.
export function seminarPrompt(point, solution = false) {
  const target = seminarTarget(point);
  if (!target || (solution && target.kind !== 'W')) return;
  const separate = target.kind === 'W' && !solution;
  const label = solution ? 'Ενδεικτική λύση' : {
    W:'Ερώτηση ανάπτυξης', M:'Ερώτηση πολλαπλής επιλογής', C:'Κλινικό σενάριο', P:'Πρακτικό βήμα'
  }[target.kind];
  return {course:'seminar', seminar:target.course, lesson:separate ? point+'-prompt' : point, para:1,
    chapter:(separate ? 'Εκφώνηση · ' : '') + 'Σεμινάριο · ' + point + ' · ' + label,
    displayLabel:target.course.toUpperCase() + ' · ' + label,
    subject:solution ? 'λύσης' : 'εκφώνησης'};
}

const attached = new Set();
if (typeof window !== 'undefined') watchNoteScope(() => {
  for (const reset of attached) reset();
});

export function attachPrompt(prompt, button, point, signal, solution, returning) {
  const info = seminarPrompt(point,solution);
  if (!info || signal.aborted || !button.isConnected || !prompt.isConnected) return;
  let binding;
  function refresh() {
    binding?.abort();
    binding = new AbortController();
    const current = binding.signal;
    let edited = false;
    const unavailable = () => { n.textContent = 'Η σημείωση δεν άνοιξε'; };
    const {n,paint} = noteButton(prompt,info,unavailable,button,{signal:current},(...args) => {
      edited = true;
      paint(...args);
    });
    button.before(n);
    current.addEventListener('abort', () => n.remove(), {once:true});
    notedParagraphs('seminar',info.lesson,[prompt.textContent]).then(rows => {
      if (current.aborted || edited || !n.isConnected) return;
      const saved = rows.get(1);
      if (!saved) return;
      paint(true,saved.marked,saved.phrase);
      if (returning && returning === saved.returnId) revealNote(prompt);
    }).catch(unavailable);
  }
  attached.add(refresh);
  signal.addEventListener('abort', () => {
    binding?.abort();
    attached.delete(refresh);
  }, {once:true});
  refresh();
}
