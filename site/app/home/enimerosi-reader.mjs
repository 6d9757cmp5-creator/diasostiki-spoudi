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

export function openReader(post, opener) {
  cleanupActive?.(false);
  restoreReader = () => openReader(post, opener);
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
  body.append(make('p', { className: 'er-src', textContent: `Πηγή: ${post.source?.name || ''}${post.source?.date ? ` · ${post.source.date}` : ''}` }));
  const official = make('a', { className: 'er-go', href: post.source?.url || '#', target: '_blank', rel: 'noopener noreferrer', textContent: 'Επίσημη σελίδα' });
  dlg.append(back, body, make('div', { className: 'er-actions' }, official));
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
    document.removeEventListener('keydown', escape, true);
    window.removeEventListener('hashchange', route);
    document.body.classList.remove('enimerosi-reader-open');
    dlg.remove();
    if (cleanupActive === cleanup) cleanupActive = null;
    if (restoreFocus) opener?.focus?.();
  };
  cleanupActive = cleanup;
  dlg.addEventListener('close', () => cleanup());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  document.addEventListener('keydown', escape, true);
  window.addEventListener('hashchange', route);
  if (matchMedia('(min-width:900px)').matches) {
    document.body.classList.add('enimerosi-reader-open');
    dlg.show();
  } else dlg.showModal();
  back.focus();
}
