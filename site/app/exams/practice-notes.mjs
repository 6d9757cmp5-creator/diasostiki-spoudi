// The same EOP question and published answer use the same note slots in both views.
// The student's own text is never a note target.
import {noteButton} from '../study/lesson-report.js?v=25';
import {notedParagraphs} from '../study/lesson-notes.mjs?v=13';
import {exerciseLink} from '../study/supplementary-notes.mjs?v=4';
import {noteScope, takeReturn, revealNote} from '../study/note-return.mjs?v=1';
import {explanationFor} from '../../services/report/explanation-points.mjs';

function explanationReport(id,passage,signal) {
  const point = explanationFor(id);
  if (!point) return;
  const report = document.createElement('button');
  report.type = 'button';
  report.className = 'catalog-report';
  report.id = passage.id + 'Report';
  report.dataset.explanationReport = point.id;
  report.setAttribute('aria-label','Αναφορά λάθους στην εξήγηση');
  report.title = 'Αναφορά λάθους στην εξήγηση';
  report.addEventListener('click',async ()=>{
    try {
      const {openReport} = await import('../../services/report/report.mjs?v=27');
      if (!signal.aborted && report.isConnected && passage.getClientRects().length) {
        openReport('Συμπληρωματική άσκηση · Εξήγηση',{question:point.id});
      }
    } catch {
      report.title = 'Δοκίμασε ξανά';
      report.setAttribute('aria-label',report.title);
    }
  },{signal});
  signal.addEventListener('abort',()=>report.remove(),{once:true});
  passage.dataset.studyPoint = point.id;
  return report;
}

export async function practiceNote(id, passage, signal, widget) {
  const extra = !!exerciseLink(id, 1);
  const title = widget?.title || document.getElementById(extra ? 'additionalQuestion' : 'qtitle');
  const answer = passage !== title;
  const solution = !widget && !extra && answer;
  const questionReport = solution
    ? (await import('../study/catalog-actions.mjs?v=2')).solutionReport(passage,id,signal)
    : widget?.report || document.getElementById(extra ? 'additionalReport' : 'qtitleReport');
  const current = () => (widget ? title.dataset.quizId : title?.dataset.reportQuestion) === id;
  if (signal.aborted || !current() || !passage.isConnected || !questionReport) return;
  const report = extra && answer ? explanationReport(id,passage,signal) : questionReport;
  if (!report) return;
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
  if (extra && answer) n.after(report);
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
  if (widget || !extra) return;
  const returned = row?.returnId && takeReturn(exerciseLink(id, para)) === row.returnId;
  const fragment = answer ? passage.dataset.studyPoint : explanationFor(id)?.id + '-q';
  const direct = location.search + location.hash === exerciseLink(id,para).slice('theory.html'.length) + '#' + fragment;
  if (returned || direct) revealNote(passage);
}
