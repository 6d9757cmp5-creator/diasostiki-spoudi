/**
 * R4-65: «Πίσω» closes what is open first (a sheet, the menu, the search, the Αα panel, the news feed) and only then
 * goes to the previous page. While at least one layer is open there is one extra history entry; closing the layer by
 * any other way removes it again. Nothing is stored.
 */
const click = (sel) => () => document.querySelector(sel)?.click();
// An issue on a different question can stay expanded while its section is hidden.
function closeQuizIssue(dialog) {
  if (!dialog.matches?.('dialog.ekab-ai-quiz[open]')) return false;
  const issue = dialog.querySelector('.ekab-ai-q:not([hidden]) .quiz-issue[open]');
  if (!issue) return false;
  issue.open = false;
  issue.querySelector('summary')?.focus({ preventScroll: true });
  return true;
}
const popovers = '.ls-touch-actions, .b-tip[popover]';
function closePopover(panel) {
  panel.hidePopover();
  if (!panel.id || !panel.classList.contains('b-tip')) return;
  const launcher = document.querySelector('[popovertarget="' + CSS.escape(panel.id) + '"]');
  launcher?.focus({ preventScroll: true });
}
const LAYERS = [
  { open: () => 'showPopover' in HTMLElement.prototype && document.querySelector(':is(' + popovers + '):popover-open'), close: closePopover },
  // The lesson exercise already pushes its own entry. Only track the layers above it.
  { open: () => [...document.querySelectorAll('dialog[open]:not(.ls-exercise-dialog)')].pop(), close: (d) => { if (!closeQuizIssue(d)) d.close(); } },
  { open: () => document.querySelector('.ekab-term-pop:not([hidden])'), close: p => p.dispatchEvent(new Event('ekab:dismiss')) },
  { open: () => document.querySelector('.ekab-image-viewer:not([hidden])'), close: click('.ekab-image-toolbar button[data-close-image]') },
  { open: () => document.querySelector('#atlas-recall-window:not([hidden])'), close: click('#atlas-recall-window .atlas-recall-close') },
  // Back acts like Escape. Minimise without ending a live receiving session.
  { open: () => document.querySelector('#channelHub:not([hidden])'), close: click('#channelHubMinimize') },
  { open: () => document.getElementById('ekab-tour'), close: click('#ekab-tour .tour-skip') },
  // The full news route already has its own #enimerosi history entry. Pushing a
  // second one makes Close/Back return to the same hash and reopen the feed.
  { open: () => document.querySelector('.b-aa[aria-expanded="true"]'), close: click('.b-aa[aria-expanded="true"]'), launcher: '.b-aa' },
  { open: () => document.documentElement.classList.contains('b-open') && document.querySelector('.b-menu'), close: click('.b-menu'), launcher: '.b-menu' }
];
const anyOpen = () => LAYERS.some((l) => l.open());
let pushed = false, ignore = 0, queued = false, pendingHref = '';

// The sign-in reminder restores the completed chapter button before the
// account dialog opens. Returning to the fragment can still reset that focus.
const returnTargets = '.ls-zoom, #radioLaunch, details.reader-fold .read-button[data-lesson]';
const diagramPositions = new WeakMap();
function closeTop() {
  const l = LAYERS.find((x) => x.open());
  if (!l) return;
  const top = window.scrollY;
  const layer = l.open();
  l.close(layer);
  if (l.launcher) {
    const button = document.querySelector(l.launcher);
    button?.focus({ preventScroll: true });
    keepLauncherFocus(button, top);
  } else if (document.activeElement?.matches(returnTargets)) {
    // Some browsers have already jumped to the chapter heading at popstate.
    // Reuse the opening position only when the page geometry still matches.
    const point = diagramPositions.get(layer);
    const unchanged = point && point.width === innerWidth && point.height === innerHeight;
    keepLauncherFocus(document.activeElement, unchanged ? point.top : window.scrollY);
  }
}
function pushLayer() {
  const diagram = document.querySelector('dialog.ls-diagram-view[open]');
  if (diagram) diagramPositions.set(diagram, {top:window.scrollY, width:innerWidth, height:innerHeight});
  // Preserve the visit when the tab reloads with a menu or dialog open.
  const state = { ...history.state, ekabLayer: 1 };
  if (state.saekAttempt) {
    if (document.querySelector('#b-finder[open]')) state.examPanel = 'search';
    else if (document.querySelector('.b-aa[aria-expanded="true"]')) state.examPanel = 'appearance';
    else if (document.documentElement.classList.contains('b-open')) state.examPanel = 'menu';
  }
  if (document.querySelector('dialog.enimerosi-reader[open]')) state.newsReader = true;
  history.pushState(state, '');
  pushed = true;
}
let focusReturn;
function leaveLayer() {
  pushed = false;
  if (!history.state?.ekabLayer) return;
  // Some engines clear focus before the chapter's popstate event.
  const button = document.activeElement;
  focusReturn = button?.matches('.b-menu, .b-aa, .b-search-btn') || button?.matches(returnTargets)
    ? {button, top:window.scrollY} : null;
  ignore++;
  history.back();
}
function sync() {
  queued = false;
  // A note or report may finish loading before the previous menu's back()
  // has arrived. Wait for popstate before pushing a new entry.
  if (ignore) return;
  const open = anyOpen();
  if (open && !pushed) { pushLayer(); }
  else if (!open && pushed) leaveLayer();
}
const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };

// History traversal to a chapter fragment can clear the focus set by
// the toolbar. Restore it after traversal unless the user has moved on.
function keepLauncherFocus(button, top = window.scrollY) {
  if (!button || document.activeElement !== button) return;
  restoreLauncher(button, top);
}
function restoreLauncher(button, top) {
  requestAnimationFrame(() => {
    if (!button.isConnected || button.getAttribute('aria-expanded') === 'true' ||
        document.querySelector('#b-finder[open]')) return;
    if (document.activeElement === document.body) {
      button.focus({ preventScroll: true });
    }
    if (document.activeElement === button && window.scrollY !== top) {
      window.scrollTo({ top, behavior: 'instant' });
    }
    // A reminder or diagram can close after a rotation. Preserve the old
    // position unless the launcher is now off screen or under a fixed bar.
    if (document.activeElement === button && button.matches('.read-button, .ls-zoom')) {
      const r = button.getBoundingClientRect();
      if (!button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) {
        button.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    }
  });
}
function finishLayerBack() {
  if (focusReturn && !pendingHref) restoreLauncher(focusReturn.button, focusReturn.top);
  focusReturn = null;
  ignore--;
  if (ignore) return;
  if (!pendingHref) { schedule(); return; }
  const href = pendingHref;
  pendingHref = '';
  location.assign(href);
}
function reopenExamPanel(panel) {
  if (anyOpen()) return false;
  let selector;
  if (panel === 'search') selector = '.b-search-btn';
  if (panel === 'appearance') selector = '.b-aa';
  if (panel === 'menu' && matchMedia('(max-width:720px)').matches) selector = '.b-menu';
  if (!selector) return false;
  document.querySelector(selector)?.click();
  return anyOpen();
}
function restoreVisit() {
  if (!history.state?.ekabLayer) return;
  // Reuse the panel's entry. Back closes it without adding a second stop.
  if (history.state.saekAttempt && reopenExamPanel(history.state.examPanel)) {
    pushed = true;
    return;
  }
  const visit = { ...history.state };
  delete visit.examPanel;
  delete visit.ekabLayer;
  delete visit.newsReader;
  history.replaceState(Object.keys(visit).length ? visit : null, '');
}
let started = false;
export function watchLayers() {
  if (started) return;
  started = true;
  document.addEventListener('cancel', (event) => {
    if (event.cancelable && closeQuizIssue(event.target)) event.preventDefault();
  }, true);
  restoreVisit();
  addEventListener('pageshow', (e) => { if (e.persisted) restoreVisit(); });
  addEventListener('popstate', () => {
    if (ignore) { finishLayerBack(); return; }
    // Forward can revisit a closed summary at exactly the same hash.
    // Reuse that history entry so a single Back closes the reader again.
    if (!pushed && history.state?.newsReader && location.hash === '#enimerosi') {
      document.dispatchEvent(new Event('ekab:restore-news'));
      pushed = true;
      schedule();
      return;
    }
    if (pushed) {
      pushed = false;
      closeTop();
      // If more than one layer was open, keep going: the next one gets its own entry.
      if (anyOpen()) { pushLayer(); }
    }
  });
  // Leaving the page from inside an open layer (a menu link): take the extra entry away first, so Back does not stop twice.
  document.addEventListener('click', (e) => {
    if (!pushed || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || a.hasAttribute('data-lex')) return;
    // Search shortcuts can lead to another section of this very page.
    if (u.pathname === location.pathname && u.search === location.search && !a.closest('#b-finder, .b-tip[popover]')) return;
    if (!history.state?.ekabLayer) return;
    e.preventDefault();
    const tip = a.closest('.b-tip[popover]');
    tip?.hidePopover?.();
    pushed = false; pendingHref = u.href; ignore++;
    history.back();
  }, true);
  document.addEventListener('toggle', e => {
    if (e.target.matches?.(popovers)) schedule();
  }, true);
  // The tour mounts directly on body, including pages without a highlighted tab.
  new MutationObserver(schedule).observe(document.body, { childList: true });
  new MutationObserver(schedule).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open', 'class', 'aria-expanded', 'data-open', 'hidden'] });
  schedule();
}
