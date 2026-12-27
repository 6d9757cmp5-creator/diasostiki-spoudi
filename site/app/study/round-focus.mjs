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
