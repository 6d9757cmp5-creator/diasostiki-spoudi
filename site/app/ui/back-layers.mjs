/**
 * R4-65: «Πίσω» closes what is open first (a sheet, the menu, the search, the Αα panel, the news feed) and only then
 * goes to the previous page. While at least one layer is open there is one extra history entry; closing the layer by
 * any other way removes it again. Nothing is stored.
 */
const click = (sel) => () => document.querySelector(sel)?.click();
const LAYERS = [
  { open: () => 'showPopover' in HTMLElement.prototype && document.querySelector('.ls-touch-actions:popover-open'), close: (p) => p.hidePopover() },
  // The lesson exercise already pushes its own entry. Only track the layers above it.
  { open: () => [...document.querySelectorAll('dialog[open]:not(.ls-exercise-dialog)')].pop(), close: (d) => d.close() },
  { open: () => document.querySelector('.ekab-term-pop:not([hidden])'), close: p => p.dispatchEvent(new Event('ekab:dismiss')) },
  { open: () => document.querySelector('.ekab-image-viewer:not([hidden])'), close: click('.ekab-image-toolbar button[data-close-image]') },
  { open: () => document.querySelector('#atlas-recall-window:not([hidden])'), close: click('#atlas-recall-window .atlas-recall-close') },
  // Back acts like Escape. Minimise without ending a live receiving session.
  { open: () => document.querySelector('#channelHub:not([hidden])'), close: click('#channelHubMinimize') },
  { open: () => document.getElementById('ekab-tour'), close: click('#ekab-tour .tour-skip') },
  // The full news route already has its own #enimerosi history entry. Pushing a
  // second one makes Close/Back return to the same hash and reopen the feed.
  { open: () => document.querySelector('.b-aa[aria-expanded="true"]'), close: click('.b-aa[aria-expanded="true"]') },
  { open: () => document.querySelector('.b-top.b-searching'), close: click('.b-search-cancel') },
  { open: () => document.documentElement.classList.contains('b-open') && document.querySelector('.b-menu'), close: click('.b-menu') }
];
const anyOpen = () => LAYERS.some((l) => l.open());
let pushed = false, ignore = 0, queued = false, pendingHref = '';

function closeTop() {
  const l = LAYERS.find((x) => x.open());
  if (l) l.close(l.open());
}
function pushLayer() {
  const state = { ekabLayer: 1 };
  if (document.querySelector('dialog.enimerosi-reader[open]')) state.newsReader = true;
  history.pushState(state, '');
  pushed = true;
}
function sync() {
  queued = false;
  // A note or report may finish loading before the previous menu's back()
  // has arrived. Wait for popstate before pushing a new entry.
  if (ignore) return;
  const open = anyOpen();
  if (open && !pushed) { pushLayer(); }
  else if (!open && pushed) { pushed = false; if (history.state?.ekabLayer) { ignore++; history.back(); } }
}
const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };

// History traversal to a chapter fragment can clear the focus set by
// minimise(). Restore it after traversal unless the user has moved on.
function keepLauncherFocus() {
  const button = document.getElementById('radioLaunch');
  if (!button || document.activeElement !== button) return;
  const top = window.scrollY;
  requestAnimationFrame(() => {
    if (button.getAttribute('aria-expanded') !== 'false') return;
    if (document.activeElement === document.body) {
      button.focus({ preventScroll: true });
    }
    if (document.activeElement === button && window.scrollY !== top) {
      window.scrollTo({ top, behavior: 'instant' });
    }
  });
}
let started = false;
export function watchLayers() {
  if (started) return;
  started = true;
  if (history.state?.ekabLayer) history.replaceState(null, '');
  addEventListener('pageshow', (e) => { if (e.persisted && history.state?.ekabLayer) history.replaceState(null, ''); });
  addEventListener('popstate', () => {
    if (ignore) { keepLauncherFocus(); ignore--; if (pendingHref && !ignore) { const h = pendingHref; pendingHref = ''; location.assign(h); } else if (!ignore) schedule(); return; }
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
      keepLauncherFocus();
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
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    if (!history.state?.ekabLayer) return;
    e.preventDefault();
    pushed = false; pendingHref = u.href; ignore++;
    history.back();
  }, true);
  document.addEventListener('toggle', e => {
    if (e.target.matches?.('.ls-touch-actions')) schedule();
  }, true);
  // The tour mounts directly on body, including pages without a highlighted tab.
  new MutationObserver(schedule).observe(document.body, { childList: true });
  new MutationObserver(schedule).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open', 'class', 'aria-expanded', 'data-open', 'hidden'] });
  schedule();
}
