// Remember the reading line of this history entry, independently of quiz answers.
// Never serialize text, notes, selections, controls, references or account IDs.
const key = 'ekab.study.reading.v1';
const lifetime = 2 * 60 * 60 * 1000;
const epoch = () => localStorage.getItem('ekab.gs.context.v1');
let active;

export function validReading(row, visit, lesson, context, count, now) {
  return row?.visit === visit && row.lesson === lesson && row.context === context &&
    Number.isSafeInteger(row.at) && row.at <= now && now - row.at < lifetime &&
    Array.isArray(row.folds) && row.folds.length === count &&
    row.folds.every(value => typeof value === 'boolean') &&
    Number.isSafeInteger(row.top) && typeof row.anchor === 'string';
}

function visits(context) {
  const data = JSON.parse(sessionStorage.getItem(key) || '[]');
  return Array.isArray(data) ? data.filter(row => row?.context === context &&
    row.at <= Date.now() && Date.now() - row.at < lifetime).slice(-6) : [];
}

function lines(root) {
  return [...root.querySelectorAll('[data-study-point],details.gs-subsection > summary')];
}

function anchorId(node, index) {
  return node.dataset.studyPoint || 'summary-' + index;
}

function nearest(root) {
  let anchor = '', top = 0, distance = Infinity;
  for (const [index, node] of lines(root).entries()) {
    const rect = node.getBoundingClientRect();
    if (!rect.height || rect.bottom <= 80 || rect.top >= innerHeight - 60) continue;
    if (Math.abs(rect.top - 100) >= distance) continue;
    distance = Math.abs(rect.top - 100);
    anchor = anchorId(node, index);
    top = Math.round(rect.top);
  }
  return {anchor, top};
}

function align(root, saved, signal) {
  const target = lines(root).find((node, i) => anchorId(node, i) === saved.anchor);
  if (!target) return;
  const controller = new AbortController();
  const stop = () => controller.abort();
  signal.addEventListener('abort', stop, {once:true});
  for (const type of ['pointerdown','keydown','touchstart','wheel','hashchange','pagehide','ekab:study-context']) {
    window.addEventListener(type, stop, {capture:true, passive:true, signal:controller.signal});
  }
  function position() {
    if (controller.signal.aborted || !target.isConnected) return;
    const rect = target.getBoundingClientRect();
    if (!rect.height) return;
    const visible = saved.top + rect.height > 80 && saved.top < innerHeight - 60;
    window.scrollBy({top:rect.top - (visible ? saved.top : 100), behavior:'instant'});
  }
  requestAnimationFrame(position);
  document.fonts?.ready.then(position).catch(() => { /* The final layout pass still runs. */ });
  // Native Back may apply the previous viewport's pixel offset after pageshow.
  const finish = () => {
    requestAnimationFrame(position);
    setTimeout(() => { position(); stop(); }, 600);
  };
  if (document.readyState === 'complete') finish();
  else window.addEventListener('pageshow', finish, {once:true, signal:controller.signal});
}

// Called after the asynchronous lesson has been rendered. Only the current
// lesson can write, even if the same DOM container is reused by another unit.
export function watchStudyReading(root, lesson) {
  active?.abort();
  active = new AbortController();
  const {signal} = active;
  let context, visit, saved;
  try {
    context = epoch();
    visit = history.state?.studyVisit || crypto.randomUUID();
    history.replaceState({...history.state, studyVisit:visit}, '');
    saved = visits(context).find(row => row.visit === visit);
  } catch { return; }
  // A second visit to the identical fragment can reset history.state without
  // a hashchange or rerender. Give the new entry its own independent place.
  const url = window.location.href;
  window.addEventListener('popstate', () => {
    if (window.location.href !== url || history.state?.studyVisit) return;
    try {
      visit = crypto.randomUUID();
      history.replaceState({...history.state, studyVisit:visit}, '');
    } catch { /* Continue without a return position. */ }
  }, {signal});
  const folds = () => [...root.querySelectorAll('details.gs-subsection')];
  function remember() {
    if (!root.isConnected || !root.getClientRects().length || history.state?.studyVisit !== visit) return;
    try {
      if (epoch() !== context) return;
      const row = {visit, lesson, context, at:Date.now(), folds:folds().map(d => d.open), ...nearest(root)};
      const kept = visits(context).filter(item => item.visit !== visit);
      sessionStorage.setItem(key, JSON.stringify([...kept, row].slice(-6)));
    } catch { /* Optional, including browsers with disabled storage. */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) remember(); }, {signal});
  window.addEventListener('pagehide', remember, {signal});
  root.addEventListener('click', event => { if (event.target.closest('a[href]')) remember(); }, {capture:true, signal});
  const sections = folds();
  if (!validReading(saved, visit, lesson, context, sections.length, Date.now())) return;
  sections.forEach((fold, i) => { fold.open = saved.folds[i]; });
  if (saved.anchor) align(root, saved, signal);
}
