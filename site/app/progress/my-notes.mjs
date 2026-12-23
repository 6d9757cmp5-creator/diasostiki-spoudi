/** R4-16: «Τα δικά μου» in «Εσύ» lists the user's notes on lesson paragraphs, each with a link back to its chapter. */
import { readNotes } from '../../services/notes/notes-store.js';

// R4-67: keeps the three «Εσύ» tabs in view on the long page.
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../styles/sticky-search-topics.css?v=2', import.meta.url).href }));
// Only stored notes and SOS belong here. Practice drafts stay in the question reader.
function examNotes() {
  const rows = [];
  let saved;
  try { saved = JSON.parse(localStorage.getItem('ekab-eoppep-official-v15') || '{}'); }
  catch { return rows; }
  for (const [id, item] of Object.entries(saved || {})) {
    if (!/^EOP-[AB]-[0-9]{3}$/.test(id) || !item) continue;
    for (const [field, context] of [['readerNotes', 'Σημειώσεις και απορίες'], ['sosNotes', 'Τα SOS μου']]) {
      const body = item[field];
      if (typeof body !== 'string' || !body.trim()) continue;
      const group = id[4] === 'A' ? 'Α' : 'Β';
      rows.push({ title: `ΕΟΠΠΕΠ · Ομάδα ${group} · Ερώτηση ${Number(id.slice(6))}`, context, body, href: 'theory.html?question=' + id });
    }
  }
  return rows;
}
const host = document.getElementById('youNotes');
if (host) {
  let notes = {};
  try { notes = readNotes(); } catch { notes = {}; }
  const rows = Object.values(notes).filter((n) => n.section === 'saek' && n.href).sort((a, b) => b.updatedAt - a.updatedAt);
  const exam = Object.values(notes).filter(n => n.section === 'eoppep' && n.href).sort((a, b) => b.updatedAt - a.updatedAt);
  exam.push(...examNotes());
  const list = host.querySelector('[data-notes-list]');
  host.hidden = false;
  if (!rows.length && !exam.length) {
    list.append(Object.assign(document.createElement('p'), { className: 'b-you-empty', textContent: 'Στο ΣΑΕΚ πάτησε «Σημείωση» για να γράψεις ή να επισημάνεις μια παράγραφο. Εδώ θα βρεις και τις σημειώσεις σου από τις ερωτήσεις ΕΟΠΠΕΠ.' }));
  }
  function renderGroup(title, entries) {
    if (!entries.length) return;
    list.append(Object.assign(document.createElement('h4'), {textContent: title + ' (' + entries.length + ')'}));
    let offset = 0;
    const more = Object.assign(document.createElement('button'), {type:'button', className:'b-sub-later b-notes-more', textContent:'Περισσότερα · ' + title});
    const addPage = () => {
      const page = entries.slice(offset, offset + 10);
      let first;
      for (const n of page) {
        const a = document.createElement('a');
        a.className = 'b-you-note'; a.href = n.href;
        for (const [tag, value] of [['strong', n.title], ['small', n.context], ['span', n.body.length > 160 ? n.body.slice(0, 160) + '…' : n.body]]) {
          if (value) a.append(Object.assign(document.createElement(tag), {textContent: value}));
        }
        more.before(a);
        first ||= a;
      }
      if (offset) first?.focus();
      offset += page.length;
      if (offset >= entries.length) more.remove();
    };
    list.append(more);
    more.addEventListener('click', addPage);
    addPage();
  }
  renderGroup('ΣΑΕΚ', rows);
  renderGroup('ΕΟΠΠΕΠ', exam);
}
