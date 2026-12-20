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
  if (document.getElementById('keep-progress')) return;
  try { localStorage.setItem(SEEN, '1'); } catch { /* ignore */ }
  const link = el('link'); link.rel = 'stylesheet'; link.href = new URL('../../styles/keep-progress.css?v=3', import.meta.url).href; document.head.append(link);
  const box = el('section', 'kp'); box.id = 'keep-progress';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'kp-t');
  const title = el('h2', 'kp-title', 'Κράτα την πρόοδό σου και σε άλλη συσκευή'); title.id = 'kp-t';
  const text = el('p', 'kp-text', 'Ολοκλήρωσες το πρώτο σου κεφάλαιο. Με λογαριασμό η πρόοδος περνά στο κινητό και στον υπολογιστή σου. Η μελέτη συνεχίζει να ανοίγει και χωρίς λογαριασμό.');
  const later = el('button', 'kp-later', 'Όχι τώρα'); later.type = 'button';
  const go = el('button', 'kp-go', 'Σύνδεση'); go.type = 'button';
  const row = el('div', 'kp-row'); row.append(later, go);
  box.append(title, text, row);
  const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  later.addEventListener('click', close);
  go.addEventListener('click', () => { close(); document.querySelector('[data-account-open]')?.click(); });
  document.addEventListener('keydown', onKey);
  document.body.append(box);
}

function check() {
  if (get(SEEN) === '1' || get('ekab.account.session-hint')) return;
  if (readCount() === 1) setTimeout(show, 600);
}
if (get(SEEN) !== '1') window.addEventListener('ekab:progress-changed', check);
