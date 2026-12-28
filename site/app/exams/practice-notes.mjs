// The same EOP question and published answer use the same note slots in both views.
// The student's own text is never a note target.
import {noteButton} from '../study/lesson-report.js?v=15';
import {notedParagraphs} from '../study/lesson-notes.mjs?v=10';
import {exerciseLink} from '../study/supplementary-notes.mjs?v=2';
import {noteScope, takeReturn, revealNote} from '../study/note-return.mjs?v=1';

export async function practiceNote(id, passage, signal) {
  const extra = !!exerciseLink(id, 1);
  const title = document.getElementById(extra ? 'additionalQuestion' : 'qtitle');
  const report = document.getElementById(extra ? 'additionalReport' : 'qtitleReport');
  if (signal.aborted || title?.dataset.reportQuestion !== id || !passage.isConnected || !report) return;
  const scope = noteScope();
  const answer = passage !== title;
  const para = answer ? 2 : 1;
  const chapter = extra ? 'Συμπληρωματική άσκηση · ' + id + (answer ? ' · Εξήγηση' : ' · Εκφώνηση')
    : 'ΕΟΠΠΕΠ · ' + (id[4] === 'A' ? 'Α' : 'Β') + ' · Ερώτηση ' + Number(id.slice(6))
    + (answer ? ' · Ενδεικτική απάντηση' : '');
  const unavailable = () => {
    n.title = 'Η σημείωση δεν φορτώθηκε. Δοκίμασε ξανά.';
    n.setAttribute('aria-label', n.title);
  };
  const {n, paint} = noteButton(passage, {course:'eoppep', lesson:id, para, chapter}, unavailable, null, {report, signal});
  n.id = passage.id + 'Note';
  if (answer) (extra ? passage : passage.parentElement).after(n);
  else report.before(n);
  signal.addEventListener('abort', () => {
    n.remove();
    passage.classList.remove('ls-marked');
    for (const mark of passage.querySelectorAll('mark.ls-phrase')) mark.replaceWith(...mark.childNodes);
  }, {once:true});
  const snippets = answer ? [title.textContent, passage.textContent] : [title.textContent];
  const saved = await notedParagraphs('eoppep', id, snippets);
  if (signal.aborted || scope !== noteScope() || !n.isConnected || title.dataset.reportQuestion !== id) return;
  const row = saved.get(para);
  paint(!!row, row?.marked, row?.phrase);
  if (extra && row?.returnId && takeReturn(exerciseLink(id, para)) === row.returnId) revealNote(passage);
}
