// The home quiz uses the same public question IDs and note slots as practice.
// Keep the active question through reordering, tab switches and progress updates.
import { noteScope } from '../study/note-return.mjs?v=1';
import { showReferences } from '../exams/supplementary-references.mjs?v=1';
import { isSupplementary } from '../../services/report/supplementary-points.mjs';

const key = 'ekab.home.quiz.v1';
const active = new WeakMap();
function score() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (Number.isSafeInteger(data?.right) && Number.isSafeInteger(data.total) &&
        data.right >= 0 && data.total >= data.right) return data;
  } catch { /* the quiz is available without storage */ }
  return {right:0, total:0};
}
function loadStyles() {
  for (const file of ['lesson-sync.css?v=33','eoppep-reader.css?v=4']) {
    const href = new URL('../../styles/' + file, import.meta.url).href;
    if ([...document.styleSheets].some(sheet => sheet.href === href) || document.querySelector('link[href="' + href + '"]')) continue;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.append(link);
  }
}
function makeButton(label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  return button;
}
function reportButton(q, signal) {
  const report = makeButton('Λάθος εδώ;');
  report.id = 'additionalReport';
  report.title = 'Αναφορά λάθους';
  report.setAttribute('aria-label', 'Αναφορά λάθους για την ερώτηση ' + q.id);
  report.addEventListener('click', async () => {
    try {
      const {openReport} = await import('../../services/report/report.mjs?v=12');
      if (!signal.aborted && report.isConnected) openReport('Γρήγορο κουίζ', {question:q.id});
    } catch {
      report.dataset.reportRetry = '1';
      report.textContent = 'Δοκίμασε ξανά';
    }
  }, {signal});
  return report;
}
function display(el, q, signal) {
  const title = el.querySelector('.w-q');
  const options = el.querySelector('.w-opts');
  const explanation = el.querySelector('.w-expl');
  const next = el.querySelector('[data-next]');
  const tools = el.querySelector('.w-quiz-tools');
  const report = reportButton(q, signal);
  tools.replaceChildren(report);
  title.textContent = q.question;
  title.dataset.quizId = q.id;
  explanation.hidden = true;
  explanation.replaceChildren();
  next.hidden = true;
  const addNote = passage => {
    void import('../exams/practice-notes.mjs?v=6').then(m =>
      m.practiceNote(q.id, passage, signal, {title, report})
    ).catch(() => {});
  };
  addNote(title);
  function reveal(index) {
    if (!next.hidden || signal.aborted) return;
    const correct = index === q.answer;
    const data = score();
    data.total++;
    if (correct) data.right++;
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* session only */ }
    paintScore(el, data);
    for (const [i, option] of [...options.children].entries()) {
      option.disabled = true;
      if (i === q.answer) option.classList.add('right');
      else if (i === index) option.classList.add('wrong');
    }
    const label = document.createElement('strong');
    label.textContent = correct ? 'Σωστό. ' : 'Λάθος. ';
    const passage = document.createElement('span');
    passage.id = 'homeExplanation';
    passage.textContent = q.explanation;
    explanation.append(label, passage);
    explanation.hidden = false;
    addNote(passage);
    const references = showReferences(document.querySelector('main .b-wrap'), q, 'Πηγές γρήγορου κουίζ');
    signal.addEventListener('abort', () => references?.remove(), {once:true});
    next.hidden = false;
    next.focus();
  }
  options.replaceChildren(...q.options.map((text, i) => {
    const button = makeButton(text);
    button.className = 'w-opt';
    button.addEventListener('click', () => reveal(i), {signal});
    return button;
  }));
}
function paintScore(el, data) {
  el.querySelector('.w-quiz-score').textContent = data.total ? data.right + '/' + data.total : 'Νέο';
}
export function paintQuiz(el, bank) {
  if (!el.isConnected) return;
  paintScore(el, score());
  if (active.has(el)) return;
  const all = (bank || []).filter(q => isSupplementary(q.id) && Array.isArray(q.options) && Number.isInteger(q.answer));
  if (!all.length) {
    el.querySelector('.w-q').textContent = 'Οι ερωτήσεις δεν φορτώθηκαν.';
    return;
  }
  loadStyles();
  let scope = noteScope();
  const ask = () => {
    scope = noteScope();
    const previous = active.get(el);
    previous?.controller.abort();
    const available = all.length > 1 ? all.filter(q => q !== previous?.question) : all;
    const question = available[Math.floor(Math.random() * available.length)];
    const controller = new AbortController();
    active.set(el, {question, controller});
    display(el, question, controller.signal);
  };
  const changed = () => { if (scope !== noteScope()) ask(); };
  const dispose = () => {
    window.removeEventListener('storage', changed);
    window.removeEventListener('pageshow', changed);
    active.get(el)?.controller.abort();
    active.delete(el);
    window.removeEventListener('ekab:study-context', ask);
  };
  el.addEventListener('ekab:widget-removed', dispose, {once:true});
  window.addEventListener('ekab:study-context', ask);
  window.addEventListener('storage', changed);
  window.addEventListener('pageshow', changed);
  el.querySelector('[data-next]').addEventListener('click', () => { ask(); el.querySelector('.w-q').focus(); });
  ask();
}
