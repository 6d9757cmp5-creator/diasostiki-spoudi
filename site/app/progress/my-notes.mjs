/** R4-16: «Τα δικά μου» in «Εσύ» lists the user's notes on lesson paragraphs, each with a link back to its chapter. */
import { readNotes } from '../../services/notes/notes-store.js';

// R4-67: keeps the three «Εσύ» tabs in view on the long page.
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../styles/sticky-search-topics.css?v=1', import.meta.url).href }));
const host = document.getElementById('youNotes');
if (host) {
  let notes = {};
  try { notes = readNotes(); } catch { notes = {}; }
  const rows = Object.values(notes).filter((n) => n.section === 'saek' && n.href).sort((a, b) => b.updatedAt - a.updatedAt);
  const list = host.querySelector('[data-notes-list]');
  host.hidden = false;
  if (!rows.length) {
    list.append(Object.assign(document.createElement('p'), { className: 'b-you-empty', textContent: 'Δεν έχεις σημειώσεις ακόμη. Στα μαθήματα, πάτα «Σημείωση» κάτω από μια παράγραφο.' }));
  }
  for (const n of rows.slice(0, 30)) {
    const a = document.createElement('a');
    a.className = 'b-you-note'; a.href = n.href;
    const t = document.createElement('strong'); t.textContent = n.title;
    const c = document.createElement('small'); c.textContent = n.context;
    const b = document.createElement('span'); b.textContent = n.body.length > 160 ? n.body.slice(0, 160) + '…' : n.body;
    a.append(t, c, b); list.append(a);
  }
}
