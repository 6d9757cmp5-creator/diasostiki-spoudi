/**
 * R4-60: Εργαλεία — every tool stays visible with one tap and its full name; a star puts it on the Home page.
 * The choice is stored on the device only (`ekab.tools.starred.v1`, a list of tool addresses).
 */
export const STAR_KEY = 'ekab.tools.starred.v1';
function storedTools() {
  const keys = JSON.parse(localStorage.getItem(STAR_KEY) ?? '[]');
  if (!Array.isArray(keys) || keys.some(k => typeof k !== 'string')) throw new TypeError('Invalid tools list');
  return keys;
}
export function readStars() {
  try { return storedTools(); } catch { return []; }
}
function toggleTool(key) {
  try {
    const list = storedTools();
    const next = list.includes(key) ? list.filter(x => x !== key) : [...list, key];
    localStorage.setItem(STAR_KEY, JSON.stringify(next));
  } catch { return false; }
  dispatchEvent(new Event('ekab:tools-starred'));
  return true;
}

// Match only a tool already offered by this page. Stored text is never used as a URL.
function toolStart(root) {
  const links = [...root.querySelectorAll('.b-toolpage .b-glist>a')];
  const anchor = root.querySelector('.b-toolpage .b-lists');
  if (!anchor || !links.length || root.querySelector('.b-toolpage .b-start')) return;
  const key = 'ekab.tools.last.v1';
  const byHref = path => links.find(link => link.getAttribute('href') === path);
  const start = document.createElement('a');
  start.className = 'b-start';
  const text = document.createElement('span');
  const label = document.createElement('b');
  const title = document.createElement('small');
  text.append(label, title);
  start.append(text);
  let current;
  function refresh() {
    let last;
    try { last = byHref(localStorage.getItem(key)); } catch { /* optional */ }
    current = last || readStars().map(byHref).find(Boolean) || byHref('study-plan.html') || links[0];
    start.href = current.href;
    label.textContent = last ? 'Συνέχισε' : 'Ξεκίνα';
    title.textContent = current.querySelector('b')?.textContent || 'Εργαλείο';
    if (current.getAttribute('href').startsWith('#')) start.setAttribute('role','button');
    else start.removeAttribute('role');
  }
  for (const link of links) link.addEventListener('click', () => {
    try { localStorage.setItem(key, link.getAttribute('href')); } catch { /* optional */ }
    refresh();
  });
  start.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    current.click();
  });
  start.addEventListener('keydown', event => {
    if (event.key === ' ' && start.getAttribute('role') === 'button') {
      event.preventDefault();
      start.click();
    }
  });
  refresh();
  anchor.before(start);
  addEventListener('pageshow', refresh);
  addEventListener('ekab:tools-starred', refresh);
  addEventListener('storage', refresh);
}

export function starTools(root = document) {
  toolStart(root);
  const status = document.createElement('p');
  status.setAttribute('role', 'alert');
  const paints = [];
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('../../styles/tools-list.css?v=4', import.meta.url).href;
  document.head.append(css);
  for (const a of root.querySelectorAll('.b-toolpage .b-glist>a')) {
    const key = a.getAttribute('href');
    const name = a.querySelector('b')?.textContent.trim() || key;
    if (a.getAttribute('role') === 'button') {
      a.addEventListener('keydown', event => {
        if (event.key !== ' ') return;
        event.preventDefault();
        if (!event.repeat) a.click();
      });
    }
    const star = document.createElement('button');
    star.type = 'button'; star.className = 'b-tool-star';
    const paint = () => {
      const on = readStars().includes(key);
      star.textContent = on ? '★' : '☆';
      star.setAttribute('aria-pressed', String(on));
      star.setAttribute('aria-label', (on ? 'Αφαίρεση από την Αρχική: ' : 'Εμφάνιση στην Αρχική: ') + name);
    };
    star.addEventListener('click', () => {
      const ok = toggleTool(key);
      status.textContent = ok ? '' : 'Δεν αποθηκεύτηκε η αλλαγή για το εργαλείο «' + name + '».';
      if (ok) status.remove();
      else star.closest('section')?.prepend(status);
      paint();
    });
    a.after(star);
    paints.push(paint);
    paint();
  }
  const repaint = () => paints.forEach(paint => paint());
  addEventListener('storage', event => {
    if (!event.key || event.key === STAR_KEY) repaint();
  });
  addEventListener('pageshow', repaint);
}
