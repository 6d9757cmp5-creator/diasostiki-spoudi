// The same EOP question and published answer use the same note slots in both views.
// The student's own text is never a note target.
import {noteButton} from '../study/lesson-report.js?v=25';
import {notedParagraphs} from '../study/lesson-notes.mjs?v=13';
import {exerciseLink} from '../study/supplementary-notes.mjs?v=4';
import {noteScope, takeReturn, revealNote} from '../study/note-return.mjs?v=1';

export async function practiceNote(id, passage, signal, widget) {
  const extra = !!exerciseLink(id, 1);
  const title = widget?.title || document.getElementById(extra ? 'additionalQuestion' : 'qtitle');
  const answer = passage !== title;
  const solution = !widget && !extra && answer;
  const report = solution
    ? (await import('../study/catalog-actions.mjs?v=1')).solutionReport(passage,id,signal)
    : widget?.report || document.getElementById(extra ? 'additionalReport' : 'qtitleReport');
  const current = () => (widget ? title.dataset.quizId : title?.dataset.reportQuestion) === id;
  if (signal.aborted || !current() || !passage.isConnected || !report) return;
  const scope = noteScope();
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
  if (widget && answer) title.closest('.wid-quiz').querySelector('.w-actions').append(n);
  else if (answer) (extra ? passage : passage.parentElement).after(n);
  else report.before(n);
  signal.addEventListener('abort', () => {
    n.remove();
    passage.classList.remove('ls-marked');
    for (const mark of passage.querySelectorAll('mark.ls-phrase')) mark.replaceWith(...mark.childNodes);
  }, {once:true});
  const snippets = answer ? [title.textContent, passage.textContent] : [title.textContent];
  const saved = await notedParagraphs('eoppep', id, snippets);
  if (signal.aborted || scope !== noteScope() || !n.isConnected || !current()) return;
  const row = saved.get(para);
  paint(!!row, row?.marked, row?.phrase);
  if (!widget && extra && row?.returnId && takeReturn(exerciseLink(id, para)) === row.returnId) revealNote(passage);
}
