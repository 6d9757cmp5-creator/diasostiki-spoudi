/**
 * R4-60: Εργαλεία — every tool stays visible with one tap and its full name; a star puts it on the Home page.
 * The choice is stored on the device only (`ekab.tools.starred.v1`, a list of tool addresses).
 */
export const STAR_KEY = 'ekab.tools.starred.v1';
export const readStars = () => { try { const v = JSON.parse(localStorage.getItem(STAR_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const writeStars = (list) => { try { localStorage.setItem(STAR_KEY, JSON.stringify(list)); } catch { /* optional */ } dispatchEvent(new Event('ekab:tools-starred')); };

export function starTools(root = document) {
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('../../styles/tools-list.css?v=4', import.meta.url).href;
  document.head.append(css);
  for (const a of root.querySelectorAll('.b-toolpage .b-glist>a')) {
    const key = a.getAttribute('href');
    const name = a.querySelector('b')?.textContent.trim() || key;
    const star = document.createElement('button');
    star.type = 'button'; star.className = 'b-tool-star';
    const paint = () => {
      const on = readStars().includes(key);
      star.textContent = on ? '★' : '☆';
      star.setAttribute('aria-pressed', String(on));
      star.setAttribute('aria-label', (on ? 'Αφαίρεση από την Αρχική: ' : 'Εμφάνιση στην Αρχική: ') + name);
    };
    star.addEventListener('click', () => {
      const list = readStars();
      writeStars(list.includes(key) ? list.filter((x) => x !== key) : [...list, key]);
      paint();
    });
    a.after(star);
    paint();
  }
}
