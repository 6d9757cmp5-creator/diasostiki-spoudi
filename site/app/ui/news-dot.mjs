// R4-47. Only count cards that entered the open feed viewport or were explicitly acknowledged.
const KEY = 'ekab.enimerosi.seen.v2';
const get = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const put = (v) => { try { localStorage.setItem(KEY, v); } catch { /* optional */ } };

function knownIds(stored) {
  let known;
  try { known = JSON.parse(stored); } catch { known = []; }
  return new Set(Array.isArray(known) ? known : []);
}

export function remainingNews(ids, stored, visible = []) {
  const seen = knownIds(stored);
  for (const id of visible) seen.add(id);
  return ids.filter(id => !seen.has(id));
}

export function hasUnread(ids, stored) {
  return remainingNews(ids, stored).length > 0;
}

export async function watchNewsDot(base = '') {
  let ids = [];
  let session = '';
  const feed = document.querySelector('[data-enimerosi]');
  const links = () => [...document.querySelectorAll('#b-side a, .b-tabbar a')].filter((a) => /#enimerosi$/.test(a.getAttribute('href') || ''));
  const bell = () => [...document.querySelectorAll('.b-top .b-bell')];
  const homeHeading = () => [...document.querySelectorAll('.b-peek h2')];
  const paint = () => {
    const remaining = remainingNews(ids, session || get());
    const unread = remaining.length > 0;
    if (feed) {
      feed.unreadIds = remaining;
      feed.dispatchEvent(new Event('ekab:unread-change'));
    }
    for (const a of [...links(), ...bell(), ...homeHeading()]) {
      let dot = a.querySelector('.b-news-dot');
      if (unread && !dot) {
        dot = document.createElement('i'); dot.className = 'b-news-dot';
        const t = document.createElement('span'); t.className = 'sr-only'; t.textContent = ' (νέα)';
        if (a.classList.contains('b-bell')) {
          t.id = 'b-bell-news-status';
          t.textContent = 'Υπάρχουν αδιάβαστα νέα στην Ενημέρωση.';
          a.setAttribute('aria-describedby', t.id);
        }
        dot.append(t); a.append(dot);
      } else if (!unread && dot) {
        if (a.getAttribute('aria-describedby') === 'b-bell-news-status') a.removeAttribute('aria-describedby');
        dot.remove();
      }
    }
  };

  const active = () => feed?.dataset.open && document.visibilityState === 'visible';
  const acknowledge = visible => {
    if (!active() || !visible.length) return;
    const stored = get();
    const seen = knownIds(stored);
    for (const id of knownIds(session)) seen.add(id);
    for (const id of visible) seen.add(id);
    const next = JSON.stringify(ids.filter(id => seen.has(id)));
    if (next === session && next === stored) return;
    session = next;
    if (session !== stored) put(session);
    paint();
  };
  const observer = feed && typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    const visible = entries.filter(e => e.isIntersecting && e.intersectionRatio >= 0.1 && feed.contains(e.target));
    acknowledge(visible.map(e => e.target.dataset.post));
  }, {threshold: 0.1}) : null;
  const sync = () => {
    observer?.disconnect();
    if (!feed?.newsIds?.length) return;
    ids = feed.newsIds;
    paint();
    if (!active()) return;
    const cards = feed.querySelectorAll('[data-enimerosi-list] [data-post]');
    if (observer) cards.forEach(card => observer.observe(card));
    else acknowledge([...cards].filter(card => {
      const rect = card.getBoundingClientRect();
      return rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
    }).map(card => card.dataset.post));
  };
  addEventListener('ekab:bell-ready', paint);
  addEventListener('storage', e => {
    if (e.key === KEY || e.key === null) { session = ''; paint(); }
  });
  if (feed) {
    feed.addEventListener('ekab:feed-ready', sync);
    feed.addEventListener('ekab:read-all', () => acknowledge(ids));
    if (!observer) feed.addEventListener('scroll', sync, {capture:true, passive:true});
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
