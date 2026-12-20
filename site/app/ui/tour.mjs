/**
 * R4-49: first-visit tour of the app. Up to 6 steps, one or two sentences each, «Παράλειψη» on every step.
 * Shown once (key ekab.tour.seen.v1), reopened from «Οδηγός εφαρμογής». It stores only that it was seen.
 * Desktop: small box at the bottom right, the section in the side menu is outlined. Phone: box above the bottom bar.
 */
const KEY = 'ekab.tour.seen.v1';
const STEPS = [
  { href: 'index.html', title: 'Αρχική', text: 'Εδώ συνεχίζεις από εκεί που έμεινες και βλέπεις το σημερινό σου πλάνο.' },
  { href: 'index.html#enimerosi', title: 'Ενημέρωση', text: 'Τα νέα που αφορούν διασώστες και σπουδές, με τις προθεσμίες πρώτες.' },
  { href: 'study.html', title: 'Μελέτη', text: 'Τα μαθήματα ΣΑΕΚ, η θεωρία ΕΟΠΠΕΠ και τα φάρμακα, με εικόνες και ερωτήσεις σε κάθε κεφάλαιο.' },
  { href: 'practice.html', title: 'Εξάσκηση', text: 'Γρήγορη άσκηση ή πλήρης εξέταση, και το Πεντάλεπτο της ημέρας.' },
  { href: 'tools.html', title: 'Εργαλεία', text: 'Υπολογιστές, ΗΚΓ και τηλέφωνα που χρειάζεσαι γρήγορα.' },
  { href: 'progress-v6.html', title: 'Εσύ', text: 'Πού βρίσκεσαι και τι σε δυσκολεύει. Η πρόοδός σου μένει σε αυτή τη συσκευή.' }
];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export const tourSeen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const remember = () => { try { localStorage.setItem(KEY, '1'); } catch { /* storage may be blocked */ } };

function ensureStyles() {
  if (document.querySelector('link[data-tour-css]')) return;
  const link = el('link'); link.rel = 'stylesheet'; link.dataset.tourCss = '1';
  link.href = new URL('../../styles/tour.css?v=3', import.meta.url).href;
  document.head.append(link);
}
const menuLinks = (step) => {
  const name = step.href.split('#')[0];
  const hash = step.href.includes('#') ? '#' + step.href.split('#')[1] : '';
  return [...document.querySelectorAll('#b-side>a, .b-tabbar>a')].filter((a) => {
    const h = a.getAttribute('href') || '';
    return hash ? h.endsWith(hash) : h.split('#')[0].endsWith(name) && !h.includes('#');
  });
};

export function startTour() {
  if (document.getElementById('ekab-tour')) return;
  ensureStyles();
  const before = document.activeElement;
  let i = 0;
  const box = el('section', 'tour'); box.id = 'ekab-tour';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'tour-t'); box.setAttribute('aria-describedby', 'tour-d');
  const count = el('p', 'tour-count');
  const title = el('h2', 'tour-title'); title.id = 'tour-t';
  const text = el('p', 'tour-text'); text.id = 'tour-d';
  const skip = el('button', 'tour-skip', 'Παράλειψη'); skip.type = 'button';
  const next = el('button', 'tour-next', 'Επόμενο'); next.type = 'button';
  const row = el('div', 'tour-row'); row.append(skip, next);
  box.append(count, title, text, row);
  const mark = () => {
    document.querySelectorAll('.tour-on').forEach((x) => x.classList.remove('tour-on'));
    menuLinks(STEPS[i]).forEach((a) => a.classList.add('tour-on'));
  };
  const render = () => {
    const s = STEPS[i];
    count.textContent = `${i + 1} από ${STEPS.length}`;
    title.textContent = s.title; text.textContent = s.text;
    next.textContent = i === STEPS.length - 1 ? 'Τέλος' : 'Επόμενο';
    mark();
  };
  const onKey = (e) => { if (e.key === 'Escape') finish(); };
  function finish() {
    remember();
    document.removeEventListener('keydown', onKey);
    document.querySelectorAll('.tour-on').forEach((x) => x.classList.remove('tour-on'));
    box.remove();
    if (before && document.contains(before)) before.focus?.();
  }
  skip.addEventListener('click', finish);
  next.addEventListener('click', () => { if (i < STEPS.length - 1) { i++; render(); } else finish(); });
  document.addEventListener('keydown', onKey);
  document.body.append(box);
  render();
  next.focus();
}

/** Opens the tour once for a new user, after the cookie notice is answered so the two never overlap. */
export function startTourOnce() {
  if (tourSeen()) return;
  // If the statistics notice shows up after all (slow device), wait for it again: the two never stand on top of each other.
  const go = () => { if (tourSeen()) return; if (document.documentElement.classList.contains('b-has-consent')) startTourOnce(); else startTour(); };
  const root = document.documentElement;
  // The notice is added a moment after load: look for up to 6 seconds, and if it appears wait until it is answered.
  let waited = 0, sawNotice = false;
  const timer = setInterval(() => {
    waited += 500;
    const open = root.classList.contains('b-has-consent');
    if (open) sawNotice = true;
    if (open) return;
    if (sawNotice || waited >= 6000) { clearInterval(timer); setTimeout(go, 600); }
  }, 500);
}
