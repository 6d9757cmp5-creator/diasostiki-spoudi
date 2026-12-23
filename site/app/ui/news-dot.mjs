// R4-47. Record a snapshot only once the full feed has opened and rendered.
const KEY = 'ekab.enimerosi.seen.v2';
const get = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const put = (v) => { try { localStorage.setItem(KEY, v); } catch { /* optional */ } };

export function hasUnread(ids, stored) {
  let known;
  try { known = JSON.parse(stored); } catch { known = []; }
  const seen = new Set(Array.isArray(known) ? known : []);
  return ids.some(id => !seen.has(id));
}

export async function watchNewsDot(base = '') {
  let ids = [];
  let session = '';
  const feed = document.querySelector('[data-enimerosi]');
  const links = () => [...document.querySelectorAll('#b-side a, .b-tabbar a')].filter((a) => /#enimerosi$/.test(a.getAttribute('href') || ''));
  const bell = () => [...document.querySelectorAll('.b-top .b-bell')];
  const homeHeading = () => [...document.querySelectorAll('.b-peek h2')];
  const paint = () => {
    const unread = hasUnread(ids, session || get());
    for (const a of [...links(), ...bell(), ...homeHeading()]) {
      let dot = a.querySelector('.b-news-dot');
      if (unread && !dot) {
        dot = document.createElement('i'); dot.className = 'b-news-dot';
        const t = document.createElement('span'); t.className = 'sr-only'; t.textContent = ' (νέα)';
        dot.append(t); a.append(dot);
      } else if (!unread && dot) dot.remove();
    }
  };

  const sync = () => {
    // The homepage owns the validated feed. Never acknowledge a failed request.
    if (!feed?.newsIds?.length) return;
    ids = feed.newsIds;
    if (feed.dataset.open && document.visibilityState === 'visible') {
      session = JSON.stringify(ids);
      if (session !== get()) put(session);
    }
    paint();
  };
  addEventListener('ekab:bell-ready', paint);
  addEventListener('storage', e => {
    if (e.key === KEY || e.key === null) { session = ''; paint(); }
  });
  if (feed) {
    feed.addEventListener('ekab:feed-ready', sync);
    document.addEventListener('visibilitychange', sync);
    new MutationObserver(sync).observe(feed, { attributes: true, attributeFilter: ['data-open'] });
    sync();
    return;
  }
  try {
    const response = await fetch(base + 'content/enimerosi/posts.json', { headers: { accept: 'application/json' } });
    if (!response.ok) return;
    const data = await response.json();
    ids = data.posts.map(post => post.id).filter(Boolean);
    paint();
  } catch { /* optional outside the homepage */ }
}
