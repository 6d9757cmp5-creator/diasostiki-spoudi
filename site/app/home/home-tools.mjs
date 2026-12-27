/** R4-60: the tools the user starred on «Εργαλεία», as one row on the Home page. Nothing is shown until a tool is starred. */
import { readStars, STAR_KEY } from '../ui/tool-stars.mjs';

const TOOLS = {
  'case-roleplay.html': 'Τράπουλα Περιστατικού',
  'farmaka.html': 'Φάρμακα',
  '#lexicon': 'Ιατρικό λεξικό',
  'ui-tools/anatomy-3d/index.html': '3D Ανατομία',
  'study-plan.html': 'Ημερολόγιο εξετάσεων',
  'contacts.html': 'Επαφές και απινιδωτές',
  '#radio': 'Ασύρματος',
  'profession-law.html': 'Επάγγελμα και νομοθεσία',
};
const openRadio = () => { if (window.EKAB_RADIO_OPEN) window.EKAB_RADIO_OPEN(); else addEventListener('ekab-radio-ready', openRadio, { once: true }); };

function paint() {
  const old = document.querySelector('.b-mytools');
  const keys = [...new Set(readStars())].filter(k => Object.hasOwn(TOOLS, k));
  if (!keys.length) { old?.remove(); return; }
  const section = old || Object.assign(document.createElement('section'), { className: 'b-section b-mytools' });
  section.setAttribute('aria-labelledby', 'mt-h');
  const h = Object.assign(document.createElement('h2'), { id: 'mt-h', textContent: 'Τα εργαλεία μου' });
  const list = Object.assign(document.createElement('div'), { className: 'b-mytools-list' });
  for (const key of keys) {
    const a = document.createElement(key.startsWith('#') ? 'button' : 'a');
    a.className = 'b-btn ghost';
    a.textContent = TOOLS[key];
    if (key === '#radio') { a.type = 'button'; a.addEventListener('click', openRadio); }
    else if (key === '#lexicon') { a.type = 'button'; a.setAttribute('data-open-glossary', ''); }
    else a.href = key;
    list.append(a);
  }
  section.replaceChildren(h, list);
  if (!old) document.querySelector('section[aria-labelledby="w-h"]')?.before(section);
}
paint();
addEventListener('storage', event => { if (!event.key || event.key === STAR_KEY) paint(); });
addEventListener('pageshow', paint);
