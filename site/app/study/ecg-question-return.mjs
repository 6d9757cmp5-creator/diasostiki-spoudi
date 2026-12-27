// The exercise is opened from a public catalogue question. Keep only the
// selected question and link index on that history entry, never the reader's text.
import { EOPPEP_ECG, eoppepQuestionId } from '../../atla/practice/ecg-links.mjs?v=2';

const links = '#catalogReader .ecg-lesson-links a';
const question = () => eoppepQuestionId(document.getElementById('catalogReaderNumber')?.textContent);

export function questionRoute(id, target, page) {
  if (!Object.hasOwn(EOPPEP_ECG, id)) return null;
  const reader = new URL('theory.html', page);
  const index = EOPPEP_ECG[id].findIndex(item => new URL(item.href, reader).href === target);
  if (index < 0) return null;
  reader.searchParams.set('question', id);
  return { href: reader.href, index };
}

export function fromQuestion(referrer, target) {
  if (!referrer) return null;
  try {
    const id = new URL(referrer).searchParams.get('question');
    const route = questionRoute(id, target, target);
    if (route?.href !== referrer) return null;
    const [, group, number] = id.split('-');
    return { href: route.href, label: 'Ερώτηση ' + (group === 'A' ? 'Α' : 'Β') + Number(number) };
  } catch { return null; }
}

function leave(event) {
  const link = event.target.closest?.(links);
  if (!link || link.target === '_blank' || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const id = question();
  const route = questionRoute(id, link.href, location.href);
  if (!route) return;
  try {
    history.replaceState({ ...history.state, ecgReturn: { id, index: route.index } }, '', route.href);
  } catch { /* Leave the ordinary exercise link usable. */ }
}

function whenReady(root, apply) {
  if (!root || apply()) return;
  const check = () => { if (apply()) stop(); };
  const observer = new MutationObserver(check);
  // The reader can be populated while its parent view is still hidden.
  const layout = new ResizeObserver(check);
  const control = new AbortController();
  const timer = setTimeout(stop, 15000);
  function stop() {
    clearTimeout(timer);
    observer.disconnect();
    layout.disconnect();
    control.abort();
  }
  for (const type of ['pagehide', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'ekab:study-context']) {
    window.addEventListener(type, stop, { capture: true, passive: true, signal: control.signal });
  }
  window.addEventListener('pageshow', () => requestAnimationFrame(() => {
    if (!control.signal.aborted) check();
  }), { signal: control.signal });
  layout.observe(root);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden','class'] });
}

function restore() {
  const mark = history.state?.ecgReturn;
  if (!mark) return;
  const state = { ...history.state };
  delete state.ecgReturn;
  try { history.replaceState(state, ''); } catch { /* Best effort only. */ }
  if (new URL(location.href).searchParams.get('question') !== mark.id || !Number.isInteger(mark.index)) return;
  // The generic page resume must not replay old pixel offsets over this link.
  document.documentElement.dataset.ecgReturn = '';
  whenReady(document.getElementById('catalogReader'), () => {
    if (document.readyState !== 'complete' || question() !== mark.id) return false;
    const link = document.querySelectorAll(links)[mark.index];
    if (!link?.getClientRects().length || questionRoute(mark.id, link.href, location.href)?.index !== mark.index) return false;
    if (getComputedStyle(link).visibility !== 'visible' || link.closest('[inert]')) return false;
    link.focus({ preventScroll: true });
    link.scrollIntoView({ block: 'center', behavior: 'instant' });
    return true;
  });
}

function nameBackLink() {
  const route = fromQuestion(document.referrer, location.href);
  if (!route) return;
  // Keep the shell's Back action and the existing keyboard shortcut.
  whenReady(document.body, () => {
    const back = document.querySelector('.b-top .b-back');
    if (!back || document.getElementById('return-chip')) return false;
    back.href = route.href;
    back.setAttribute('aria-label', 'Πίσω στην ' + route.label);
    const label = back.querySelector('span');
    if (label) label.textContent = route.label;
    return true;
  });
}

if (typeof document !== 'undefined') {
  if (location.pathname.endsWith('/theory.html')) {
    document.addEventListener('click', leave, true);
    window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
    restore();
  } else if (location.pathname.endsWith('/mentor-ecg.html')) nameBackLink();
}
