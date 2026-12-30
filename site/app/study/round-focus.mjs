// The question and feedback share the same screen. Keep the beginning of a
// long explanation readable even if the next button is several screens away.
export function showPrompt(target, start = target) {
  target.focus({preventScroll:true});
  start.scrollIntoView({block:'start', behavior:'instant'});
}

export function showFeedback(feedback, next) {
  const head = document.querySelector('.b-top')?.getBoundingClientRect().bottom || 0;
  const foot = document.querySelector('.b-tabbar')?.getBoundingClientRect().top || innerHeight;
  const first = feedback.getBoundingClientRect().top;
  const room = foot - head - 40;
  const row = next.parentElement;
  const target = row.getBoundingClientRect().bottom - first <= room ? row : next;
  const last = target.getBoundingClientRect().bottom;
  if (last - first > room) {
    showPrompt(feedback);
    return;
  }
  next.focus({preventScroll:true});
  if (last > foot - 12) target.scrollIntoView({block:'end', behavior:'instant'});
  else if (first < head + 12) feedback.scrollIntoView({block:'start', behavior:'instant'});
}

// Each question owns its touch handlers, including a solution revealed later.
// Discard pending imports and selections before rendering the next question.
let annotation;
export function beginQuestion(view) {
  annotation?.abort();
  if (view !== 'pl-question') return;
  annotation = new AbortController();
  const report = document.getElementById('pl-report');
  delete report.dataset.reportRetry;
  report.textContent = 'Λάθος εδώ;';
}

// The grade and saved selection are owned by the round. Only the public
// question ID, feedback element and the unshuffled bank enter annotations.
export function annotateFeedback(id, published, feedback) {
  const {signal} = annotation;
  if (!published) return;
  import('./round-notes.mjs?v=6').then(m=>m.feedbackTools(id,published,feedback,signal)).catch(()=>{});
}

export function annotate(q, passage) {
  const {signal} = annotation;
  const retry = q.check ? q.rephrased : q.retry;
  import('./round-notes.mjs?v=6').then(m => m.roundNote(q.id, retry, passage, signal)).catch(() => {});
}
