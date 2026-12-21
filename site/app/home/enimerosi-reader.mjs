/**
 * R4-45: tapping «Σύνοψη» on a news card opens the summary inside the app — what happened, the date, and a
 * «Επίσημη σελίδα» button. Phone: the whole screen with «Πίσω» (the list stays where it was). Wide screen: a panel
 * beside the cards. Reads only the post that is already on the card.
 */
const css = new URL('../../styles/enimerosi-reader.css?v=1', import.meta.url).href;

function make(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
}

export function openReader(post, opener) {
  if (!document.querySelector('link[data-reader-css]')) {
    const link = make('link', { rel: 'stylesheet', href: css });
    link.dataset.readerCss = '1';
    document.head.append(link);
  }
  document.querySelector('dialog.enimerosi-reader')?.remove();
  const dlg = make('dialog', { className: 'enimerosi-reader' });
  dlg.setAttribute('aria-labelledby', 'enimerosiReaderTitle');
  const when = new Date(post.publishedAt);
  const date = Number.isNaN(+when) ? '' : when.toLocaleDateString('el-GR', { day: 'numeric', month: 'long', year: 'numeric' });
  const back = make('button', { type: 'button', className: 'er-back', textContent: '← Πίσω' });
  back.addEventListener('click', () => dlg.close());
  const body = make('div', { className: 'er-body' },
    make('p', { className: 'er-meta' }, post.topic || 'Ενημέρωση', date ? ` · ${date}` : ''),
    make('h2', { id: 'enimerosiReaderTitle', textContent: post.title }),
    make('p', { className: 'er-text', textContent: String(post.text || '').split('{source}').join(post.source?.name || '') }));
  if (post.detail) body.append(make('p', { className: 'er-detail' }, make('b', { textContent: post.detail.value }), ` ${post.detail.label}`));
  body.append(make('p', { className: 'er-src', textContent: `Πηγή: ${post.source?.name || ''}${post.source?.date ? ` · ${post.source.date}` : ''}` }));
  const official = make('a', { className: 'er-go', href: post.source?.url || '#', target: '_blank', rel: 'noopener noreferrer', textContent: 'Επίσημη σελίδα' });
  dlg.append(back, body, make('div', { className: 'er-actions' }, official));
  dlg.addEventListener('close', () => { dlg.remove(); opener?.focus?.(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  dlg.showModal();
  back.focus();
}
