/**
 * R4-47 (dot part): a small dot on «Ενημέρωση» in the side menu and the tab bar while there is a news post the user
 * has not opened the feed for yet. Stores only the date of the newest post seen (`ekab.enimerosi.seen.v1`).
 * Device notifications are not part of this file.
 */
const KEY = 'ekab.enimerosi.seen.v1';
const get = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const put = (v) => { try { localStorage.setItem(KEY, v); } catch { /* optional */ } };

export async function watchNewsDot(base = '') {
  let latest = '';
  try {
    const r = await fetch(base + 'content/enimerosi/posts.json', { headers: { accept: 'application/json' } });
    const d = await r.json();
    latest = (d.posts || []).map((p) => String(p.publishedAt || '').slice(0, 10)).sort().pop() || '';
  } catch { return; }
  if (!latest) return;
  const links = () => [...document.querySelectorAll('#b-side a, .b-tabbar a')].filter((a) => /#enimerosi$/.test(a.getAttribute('href') || ''));
  const bell = () => [...document.querySelectorAll('.b-top .b-bell')];
  const homeHeading = () => [...document.querySelectorAll('.b-peek h2')];
  const paint = () => {
    const unread = latest > get();
    for (const a of [...links(), ...bell(), ...homeHeading()]) {
      let dot = a.querySelector('.b-news-dot');
      if (unread && !dot) {
        dot = document.createElement('i'); dot.className = 'b-news-dot';
        const t = document.createElement('span'); t.className = 'sr-only'; t.textContent = ' (νέα)';
        dot.append(t); a.append(dot);
      } else if (!unread && dot) dot.remove();
    }
  };
  const seen = () => { put(latest); paint(); };
  paint();
  addEventListener('ekab:bell-ready', paint);
  if (location.hash === '#enimerosi') seen();
  addEventListener('hashchange', () => { if (location.hash === '#enimerosi') seen(); });
  new MutationObserver(() => { if (document.querySelector('.enimerosi[data-open]')) seen(); })
    .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-open'] });
}
