/**
 * R4-50: all material opens without an account. After the FIRST completed chapter, one small note offers to keep
 * the progress on another device. It appears once (key ekab.keep-progress.v1) and never blocks reading.
 */
const SEEN = 'ekab.keep-progress.v1';
const READ = /^ekab\.saek\.read\.v1\.\d\d\.\d+$/;
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const readCount = () => { let n = 0; try { for (let i = 0; i < localStorage.length; i++) if (READ.test(localStorage.key(i)) && localStorage.getItem(localStorage.key(i)) === '1') n++; } catch { /* ignore */ } return n; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function show() {
  timer = undefined;
  if (!eligible() || readCount() !== 1 || document.getElementById('keep-progress')) return;
  window.removeEventListener('ekab:progress-changed', check);
  try { localStorage.setItem(SEEN, '1'); } catch { /* ignore */ }
  const link = el('link'); link.rel = 'stylesheet'; link.href = new URL('../../styles/keep-progress.css?v=4', import.meta.url).href; document.head.append(link);
  const box = el('section', 'kp'); box.id = 'keep-progress';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'kp-t');
  const title = el('h2', 'kp-title', 'Κράτα την πρόοδό σου και σε άλλη συσκευή'); title.id = 'kp-t';
  const text = el('p', 'kp-text', 'Ολοκλήρωσες το πρώτο σου κεφάλαιο. Μπορείς να συνεχίσεις και χωρίς σύνδεση.');
  const later = el('button', 'kp-later', 'Όχι τώρα'); later.type = 'button';
  const go = el('button', 'kp-go', 'Σύνδεση'); go.type = 'button';
  const row = el('div', 'kp-row'); row.append(later, go);
  box.append(title, text, row);
  const previous = document.activeElement;
  const close = () => {
    const restore = box.contains(document.activeElement);
    box.remove();
    document.removeEventListener('keydown', onKey);
    if (restore && previous?.isConnected) previous.focus({preventScroll:true});
  };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close(); };
  later.addEventListener('click', close);
  go.addEventListener('click', () => { close(); document.querySelector('[data-account-open]')?.click(); });
  document.addEventListener('keydown', onKey);
  document.body.append(box);
}

// 'none' is a confirmed guest. Only 'yes' means an account was found.
const eligible = () => get(SEEN) !== '1' && get('ekab.account.session-hint') !== 'yes';
let timer;
let previousCount = readCount();
function check() {
  const count = readCount();
  const first = previousCount === 0 && count === 1;
  previousCount = count;
  if (count !== 1 || !eligible()) {
    clearTimeout(timer);
    timer = undefined;
  } else if (first) timer = setTimeout(show, 600);
}
if (get(SEEN) !== '1') window.addEventListener('ekab:progress-changed', check);
