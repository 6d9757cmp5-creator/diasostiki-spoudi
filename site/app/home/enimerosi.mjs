/* «Ροή» on the home page: one common feed for everyone, Muse-Feed style.
   Card: one icon on the left (topic override, else kind), topic, title,
   summary, visible source, image where needed, heart without a number,
   «Πάμε», share and a small date. Six screen groups filter the 89 topics;
   search is accent-insensitive. Hearts are group likes: the server keeps
   only an anonymous total per post (one per device) and the common order
   follows those totals plus freshness; the number itself is never shown.
   No discussion, no personal targeting. */
import { validateFeed, rankPosts, relativeTime, isPinned, TOPIC_GROUPS, filterPosts, iconForPost } from './enimerosi-core.mjs?v=2';

const LIKES_URL = 'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/enimerosi/likes';
const DEVICE_KEY = 'ekab.enimerosi.device.v1';
const LIKED_KEY = 'ekab.enimerosi.liked.v1';

const ICONS = {
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 8h3v9a2 2 0 0 1-2 2"/><path d="M7 9h7M7 13h7M7 17h4"/>',
  event: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  protocol: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 2 2 3-3M3 12l2 2 3-3M3 18l2 2 3-3"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.8.3-.9 1-.9 1.7"/><path d="M12 17h.01"/>',
  announcement: '<path d="m3 11 14-5v12L3 13z"/><path d="M7 13v5a2 2 0 0 0 4 0v-4"/>',
  story: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  heart: '<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>',
  zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  drug: '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="m8.5 8.5 7 7"/>',
  bandage: '<rect x="2" y="8" width="20" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M12 10h.01M10 12h.01M14 12h.01M12 14h.01"/>',
  baby: '<circle cx="12" cy="13" r="7"/><path d="M12 6c0-2 2-3 3-2"/><path d="M9.5 13h.01M14.5 13h.01M10 16c.7.6 3.3.6 4 0"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  briefcase: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M3 13h18"/>',
  scale: '<path d="M12 3v18M5 21h14M12 6 5 6m7 0 7 0"/><path d="m5 6-3 6a3.5 3.5 0 0 0 6 0zM19 6l-3 6a3.5 3.5 0 0 0 6 0z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  ambulance: '<path d="M3 16V7h11v9M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M8.5 9v4M6.5 11h4"/>',
  plane: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  waves: '<path d="M2 8c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 14c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2"/>',
  mountain: '<path d="m3 20 6-11 4 6 3-4 5 9z"/>',
  flame: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 6 12 2c-.5 4-2 5.5-4 7.5S5 13 5 15a7 7 0 0 0 7 7z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  car: '<path d="M5 16 6.5 9A2 2 0 0 1 8.5 7.5h7A2 2 0 0 1 17.5 9L19 16M5 16h14M5 16v3M19 16v3"/><circle cx="8" cy="16" r="1"/><circle cx="16" cy="16" r="1"/>',
  drone: '<circle cx="12" cy="12" r="2.5"/><path d="M10 10 5 5M14 10l5-5M10 14l-5 5M14 14l5 5"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/>',
  droplet: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  virus: '<circle cx="12" cy="12" r="5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5M4.9 4.9l3.6 3.6M15.5 15.5l3.6 3.6M19.1 4.9l-3.6 3.6M8.5 15.5l-3.6 3.6"/>',
  share: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="m8.7 10.7 6.6-3.4M8.7 13.3l6.6 3.4"/>',
  pin: '<path d="M9 4h6l-1 7 3 3H7l3-3z"/><path d="M12 14v7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
};

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const icon = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.news}</svg>`;

function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).slice(0, 64);
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

function likedSet() {
  try { return new Set(JSON.parse(localStorage.getItem(LIKED_KEY) || '[]')); } catch { return new Set(); }
}

function saveLiked(set) {
  localStorage.setItem(LIKED_KEY, JSON.stringify([...set].slice(-500)));
}

async function fetchLikes() {
  try {
    const response = await fetch(LIKES_URL, { headers: { accept: 'application/json' } });
    if (!response.ok) return {};
    const data = await response.json();
    return data && typeof data.likes === 'object' ? data.likes : {};
  } catch { return {}; }
}

async function sendLike(postId, liked) {
  try {
    const response = await fetch(LIKES_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ postId, device: deviceId(), liked }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return typeof data.total === 'number' ? data.total : null;
  } catch { return null; }
}

function detailHtml(post) {
  if (!post.detail) return '';
  return `<p class="enimerosi-detail"><span>${esc(post.detail.label)}</span><strong>${esc(post.detail.value)}</strong></p>`;
}

function sourceHtml(post) {
  const date = post.source.date ? ` · ${esc(post.source.date)}` : '';
  return `<p class="enimerosi-source">Πηγή: <a href="${esc(post.source.url)}" target="_blank" rel="noopener">${esc(post.source.name)}</a>${date}</p>`;
}

function cardHtml(post, liked) {
  const pinned = isPinned(post);
  const image = post.image ? `<img class="enimerosi-image" src="${esc(post.image)}" alt="" loading="lazy">` : '';
  const go = post.go ? `<a class="enimerosi-go" href="${esc(post.go)}">Πάμε</a>` : '';
  return `<article class="enimerosi-card${pinned ? ' is-pinned' : ''}" data-post="${esc(post.id)}">
    <span class="enimerosi-icon">${icon(iconForPost(post))}</span>
    <div class="enimerosi-body">
      <p class="enimerosi-topic">${esc(post.topic)}${pinned ? ` <span class="enimerosi-pin" title="Σημαντικό">${icon('pin')}</span>` : ''}</p>
      <h3>${esc(post.title)}</h3>
      <p class="enimerosi-text">${esc(post.text)}</p>
      ${image}
      ${detailHtml(post)}
      ${sourceHtml(post)}
      <div class="enimerosi-actions">
        <button type="button" class="enimerosi-heart${liked ? ' is-liked' : ''}" data-like="${esc(post.id)}" aria-pressed="${liked}" aria-label="${liked ? 'Αφαίρεση καρδιάς' : 'Καρδιά'}: ${esc(post.title)}">${icon('heart')}</button>
        ${go}
        <button type="button" class="enimerosi-share" data-share="${esc(post.id)}" aria-label="Κοινοποίηση: ${esc(post.title)}">${icon('share')}<span>Κοινοποίηση</span></button>
        <time class="enimerosi-time" datetime="${esc(post.date)}">${esc(relativeTime(post.date))}</time>
        <button type="button" class="enimerosi-info" data-info="${esc(post.id)}" aria-label="Πληροφορίες πηγής">${icon('info')}</button>
      </div>
      <p class="enimerosi-source-panel" hidden>Πηγή: <a href="${esc(post.source.url)}" target="_blank" rel="noopener">${esc(post.source.name)}</a>${post.source.date ? ` · ${esc(post.source.date)}` : ''}</p>
    </div>
  </article>`;
}

export function initEnimerosi() {
  const root = document.querySelector('[data-enimerosi]');
  if (!root) return;
  const list = root.querySelector('.enimerosi-list');
  const status = root.querySelector('.enimerosi-status');
  const say = (message) => { if (status) status.textContent = message; };
  let posts = [];
  let likes = {};
  const liked = likedSet();
  let group = 'all';
  let query = '';

  /* Search + the six screen-group chips, built once above the list. On a
     phone they show only in the full feed, never in the home preview. */
  const tools = document.createElement('div');
  tools.className = 'enimerosi-tools';
  tools.innerHTML = `<label class="enimerosi-search"><span class="enimerosi-search-label">Αναζήτηση στη Ροή</span><input type="search" data-feed-search placeholder="Αναζήτηση στη Ροή" autocomplete="off"></label><div class="enimerosi-filters" role="group" aria-label="Ομάδες θεμάτων">${[{ id: 'all', label: 'Όλα' }, ...TOPIC_GROUPS].map((item) => `<button type="button" class="enimerosi-chip${item.id === 'all' ? ' is-active' : ''}" data-feed-group="${item.id}" aria-pressed="${item.id === 'all'}">${esc(item.label)}</button>`).join('')}</div>`;
  list.before(tools);
  tools.addEventListener('input', (event) => {
    if (event.target.matches('[data-feed-search]')) { query = event.target.value; render(); }
  });
  tools.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-feed-group]');
    if (!chip) return;
    group = chip.dataset.feedGroup;
    tools.querySelectorAll('[data-feed-group]').forEach((item) => {
      const active = item === chip;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    render();
  });

  const render = () => {
    const visible = filterPosts(rankPosts(posts, likes), { group, query });
    list.innerHTML = visible.length
      ? visible.map((post) => cardHtml(post, liked.has(post.id))).join('')
      : '<p class="enimerosi-empty">Δεν βρέθηκε κάτι στη Ροή με αυτά τα κριτήρια. Δοκίμασε άλλη λέξη ή ομάδα.</p>';
  };

  list.addEventListener('click', async (event) => {
    const shareButton = event.target.closest('[data-share]');
    if (shareButton) {
      const post = posts.find((item) => item.id === shareButton.dataset.share);
      if (!post) return;
      const url = `${location.origin}${location.pathname}#enimerosi`;
      const shareData = { title: post.title, text: `${post.title} — ${post.text} (Πηγή: ${post.source.name})`, url };
      try {
        if (navigator.share) { await navigator.share(shareData); return; }
        await navigator.clipboard.writeText(`${shareData.text} ${url}`);
        say('Ο σύνδεσμος της κάρτας αντιγράφηκε.');
      } catch { /* the person closed the share sheet, or copying was refused */ }
      return;
    }
    const infoButton = event.target.closest('[data-info]');
    if (infoButton) {
      const panel = infoButton.closest('.enimerosi-card')?.querySelector('.enimerosi-source-panel');
      if (panel) panel.hidden = !panel.hidden;
      return;
    }
    const button = event.target.closest('[data-like]');
    if (!button) return;
    const postId = button.dataset.like;
    const nowLiked = !liked.has(postId);
    if (nowLiked) liked.add(postId); else liked.delete(postId);
    saveLiked(liked);
    button.classList.toggle('is-liked', nowLiked);
    button.setAttribute('aria-pressed', String(nowLiked));
    const total = await sendLike(postId, nowLiked);
    if (total !== null) likes[postId] = total;
  });

  const openButton = root.querySelector('[data-enimerosi-open]');
  const closeButton = root.querySelector('[data-enimerosi-close]');
  const setOpen = (open) => {
    if (open) root.dataset.open = 'true'; else delete root.dataset.open;
    document.body.classList.toggle('enimerosi-lock', open);
    if (open) closeButton?.focus(); else openButton?.focus();
  };
  openButton?.addEventListener('click', () => setOpen(true));
  closeButton?.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.dataset.open) setOpen(false);
  });
  if (location.hash === '#enimerosi' && matchMedia('(max-width: 1100px)').matches) setOpen(true);

  (async () => {
    try {
      const [feedResponse, fetchedLikes] = await Promise.all([
        fetch('content/enimerosi/posts.json', { headers: { accept: 'application/json' } }),
        fetchLikes(),
      ]);
      if (!feedResponse.ok) throw new Error('feed');
      const feed = await feedResponse.json();
      const check = validateFeed(feed);
      if (!check.ok) throw new Error(check.errors.join('; '));
      posts = feed.posts;
      likes = fetchedLikes;
      render();
    } catch {
      list.innerHTML = '<p class="enimerosi-empty">Η Ροή δεν φόρτωσε τώρα. Δοκίμασε ξανά σε λίγο.</p>';
    }
  })();
}
