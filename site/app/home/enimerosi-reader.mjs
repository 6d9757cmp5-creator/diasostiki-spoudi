import { createNewsFigure, newsSource, readerDiagram } from './enimerosi-media.mjs?v=1';
/**
 * R4-45: tapping «Σύνοψη» on a news card opens the summary inside the app — what happened, the date, and a
 * «Επίσημη σελίδα» button. Phone: the whole screen with «Πίσω» (the list stays where it was). Wide screen: a panel
 * beside the cards. Reads only the post that is already on the card.
 */
let cleanupActive = null;
let restoreReader;
function restoreSummary() {
  restoreReader?.();
}

function make(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
}

// Never turn a title, an expiry date or a medical topic into advice.
export function impactFor(post) {
  const note = typeof post.impact === 'string' ? post.impact.trim() : '';
  return note.length <= 240 ? note : '';
}

// A native dialog must be closed before its modality can change.
// Keep its contents, open disclosure and current control during a rotation.
export function setReaderLayout(dialog, wide, back) {
  const { activeElement, body } = dialog.ownerDocument;
  const target = dialog.contains(activeElement) ? activeElement : back;
  const offset = dialog.scrollTop;
  if (dialog.open) dialog.close();
  body.classList.toggle('enimerosi-reader-open', wide);
  if (wide) dialog.show();
  else dialog.showModal();
  target.focus({ preventScroll: true });
  dialog.scrollTop = offset;
}

export function openReader(post, opener, chapterLink) {
  cleanupActive?.(false);
  restoreReader = () => openReader(post, opener, chapterLink);
  document.addEventListener('ekab:restore-news', restoreSummary);
  const dlg = make('dialog', { className: 'enimerosi-reader' });
  dlg.setAttribute('aria-labelledby', 'enimerosiReaderTitle');
  const when = new Date(post.publishedAt);
  const date = Number.isNaN(+when) ? '' : when.toLocaleDateString('el-GR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Athens' });
  const back = make('button', { type: 'button', className: 'er-back', textContent: '← Πίσω' });
  back.addEventListener('click', () => dlg.close());
  const body = make('div', { className: 'er-body' },
    make('p', { className: 'er-meta' }, post.topic || 'Ενημέρωση', date ? ` · ${date}` : ''),
    make('h2', { id: 'enimerosiReaderTitle', textContent: post.title }),
    make('p', { className: 'er-text', textContent: String(post.text || '').split('{source}').join(post.source?.name || '') }));
  const impact = impactFor(post);
  if (impact) body.append(
    make('h3', { textContent: 'Τι αλλάζει για τον διασώστη' }),
    make('p', { className: 'er-text er-impact', textContent: impact })
  );
  if (post.detail) body.append(make('p', { className: 'er-detail' }, make('b', { textContent: post.detail.value }), ` ${post.detail.label}`));
  if (readerDiagram(post)) body.append(createNewsFigure(post));
  const actions = make('div', { className: 'er-actions' });
  if (chapterLink) actions.append(chapterLink.cloneNode(true));
  actions.append(newsSource(post));
  dlg.append(back, body, actions);
  const layout = matchMedia('(min-width:900px)');
  const resize = () => {
    if (dlg.open) setReaderLayout(dlg, layout.matches, back);
  };
  let closed = false;
  const escape = (event) => {
    if (event.key !== 'Escape' || !dlg.open) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    dlg.close();
  };
  const route = () => { if (location.hash !== '#enimerosi' && dlg.open) dlg.close(); };
  const cleanup = (restoreFocus = true) => {
    if (closed) return;
    closed = true;
    layout.removeEventListener('change', resize);
    document.removeEventListener('keydown', escape, true);
    window.removeEventListener('hashchange', route);
    document.body.classList.remove('enimerosi-reader-open');
    dlg.remove();
    if (cleanupActive === cleanup) cleanupActive = null;
    if (restoreFocus) opener?.focus?.();
  };
  cleanupActive = cleanup;
  // A mode switch queues a close event, but reopens the same dialog immediately.
  dlg.addEventListener('close', () => { if (!dlg.open) cleanup(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  document.addEventListener('keydown', escape, true);
  window.addEventListener('hashchange', route);
  layout.addEventListener('change', resize);
  setReaderLayout(dlg, layout.matches, back);
}
