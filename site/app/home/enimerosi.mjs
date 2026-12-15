import { ENIMEROSI_KINDS, TOPIC_GROUPS, filterPosts, iconForPost, isPinned, rankPosts, relativeTime, validateFeed } from './enimerosi-core.mjs?v=2';

/* «Ροή» (final plan, step 1): Muse-Feed card — one icon on the left (topic
   override, else kind), topic, title, summary, visible source, image where
   needed, heart without a number, «Πάμε», share, small date. The six screen
   groups filter the 89 topics and search is accent-insensitive. Hearts are
   group likes: only an anonymous total per post is kept server-side (one
   per device) and the common order follows it; the number is never shown. */
const ICON_PATHS = {
  announcement: '<path d="m3 11 18-5v12L3 13v-2Z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  news: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V9"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8z"/>',
  lesson: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  question: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  event: '<path d="M8 2v4M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18"/>',
  protocol: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15l2 2 4-4"/>',
  story: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  drug: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
  zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  bandage: '<rect x="2" y="8" width="20" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M12 10h.01M10 12h.01M14 12h.01M12 14h.01"/>',
  baby: '<circle cx="12" cy="13" r="7"/><path d="M12 6c0-2 2-3 3-2"/><path d="M9.5 13h.01M14.5 13h.01M10 16c.7.6 3.3.6 4 0"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  briefcase: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M3 13h18"/>',
  scale: '<path d="M12 3v18M5 21h14M12 6H5m7 0h7"/><path d="m5 6-3 6a3.5 3.5 0 0 0 6 0zM19 6l-3 6a3.5 3.5 0 0 0 6 0z"/>',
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
};
const PIN_PATH = '<path d="M12 17v5"/><path d="M9 3h6l1 7 3 3H5l3-3z"/>';
const INFO_PATH = '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>';
const SHARE_PATH = '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="m8.7 10.7 6.6-3.4M8.7 13.3l6.6 3.4"/>';
const LIKES_URL = 'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/enimerosi/likes';
const DEVICE_KEY = 'ekab.enimerosi.device.v1';
const LIKED_KEY = 'ekab.enimerosi.liked.v1';

function icon(paths) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

function deviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).slice(0, 64);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'anonymous-device';
  }
}

function likedSet() {
  try { return new Set(JSON.parse(localStorage.getItem(LIKED_KEY) || '[]')); } catch { return new Set(); }
}

function saveLiked(set) {
  try { localStorage.setItem(LIKED_KEY, JSON.stringify([...set].slice(-500))); } catch { /* private mode */ }
}

async function fetchLikes() {
  try {
    const response = await fetch(LIKES_URL, { headers: { accept: 'application/json' } });
    if (!response.ok) return {};
    const data = await response.json();
    return data && typeof data.likes === 'object' ? data.likes : {};
  } catch {
    return {};
  }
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
  } catch {
    return null;
  }
}

function card(post, { liked }) {
  const article = document.createElement('article');
  article.className = `enimerosi-card${isPinned(post) ? ' is-pinned' : ''}`;
  article.dataset.post = post.id;

  const top = document.createElement('div');
  top.className = 'enimerosi-card-top';
  const iconBox = document.createElement('span');
  iconBox.className = 'enimerosi-kind-icon';
  iconBox.innerHTML = icon(ICON_PATHS[iconForPost(post)] || ICON_PATHS.news);
  const topic = document.createElement('span');
  topic.className = 'enimerosi-topic';
  topic.textContent = post.topic;
  top.append(iconBox, topic);
  if (isPinned(post)) {
    const pin = document.createElement('span');
    pin.className = 'enimerosi-pin';
    pin.title = 'Σημαντικό';
    pin.innerHTML = icon(PIN_PATH);
    top.append(pin);
  }

  const title = document.createElement('h3');
  title.textContent = post.title;
  const text = document.createElement('p');
  text.className = 'enimerosi-text';
  text.textContent = post.text;
  article.append(top, title, text);

  if (post.image) {
    const figure = document.createElement('figure');
    figure.className = 'enimerosi-image';
    const img = document.createElement('img');
    img.src = post.image.src;
    img.alt = post.image.alt;
    img.loading = 'lazy';
    figure.append(img);
    if (post.image.caption) {
      const caption = document.createElement('figcaption');
      caption.textContent = post.image.caption;
      figure.append(caption);
    }
    article.append(figure);
  }

  if (post.detail) {
    const detail = document.createElement('p');
    detail.className = 'enimerosi-detail';
    const label = document.createElement('span');
    label.textContent = post.detail.label;
    const value = document.createElement('b');
    value.textContent = post.detail.value;
    detail.append(label, value);
    article.append(detail);
  }

  /* The source is always visible on the card, not hidden behind the ⓘ. */
  const sourceLine = document.createElement('p');
  sourceLine.className = 'enimerosi-source-line';
  const sourceLink = document.createElement('a');
  sourceLink.href = post.source.url;
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener';
  sourceLink.textContent = post.source.name;
  sourceLine.append('Πηγή: ', sourceLink);
  article.append(sourceLine);

  const actions = document.createElement('div');
  actions.className = 'enimerosi-actions';
  const heart = document.createElement('button');
  heart.type = 'button';
  heart.className = `enimerosi-heart${liked ? ' is-liked' : ''}`;
  heart.dataset.like = post.id;
  heart.setAttribute('aria-pressed', String(liked));
  heart.setAttribute('aria-label', `${liked ? 'Αφαίρεση καρδιάς' : 'Καρδιά'}: ${post.title}`);
  heart.innerHTML = icon(ICON_PATHS.story);
  actions.append(heart);

  if (post.action) {
    const go = document.createElement('a');
    go.className = 'enimerosi-go';
    go.href = post.action.url;
    go.textContent = post.action.label || 'Πάμε';
    actions.append(go);
  }

  const share = document.createElement('button');
  share.type = 'button';
  share.className = 'enimerosi-share';
  share.dataset.share = post.id;
  share.setAttribute('aria-label', `Κοινοποίηση: ${post.title}`);
  share.innerHTML = `${icon(SHARE_PATH)}<span>Κοινοποίηση</span>`;
  actions.append(share);

  const time = document.createElement('time');
  time.className = 'enimerosi-time';
  time.dateTime = post.publishedAt;
  time.textContent = relativeTime(post.publishedAt);
  const info = document.createElement('button');
  info.type = 'button';
  info.className = 'enimerosi-info';
  info.dataset.info = post.id;
  info.setAttribute('aria-label', 'Πληροφορίες πηγής');
  info.innerHTML = icon(INFO_PATH);
  actions.append(time, info);
  article.append(actions);

  const panel = document.createElement('p');
  panel.className = 'enimerosi-source';
  panel.hidden = true;
  const sourceDate = post.source.date ? ` · ${post.source.date}` : '';
  panel.append(`Πηγή: ${post.source.name}${sourceDate} — `);
  const link = document.createElement('a');
  link.href = post.source.url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Άνοιγμα πηγής';
  panel.append(link);
  article.append(panel);
  return article;
}

export async function bootEnimerosi() {
  const root = document.querySelector('[data-enimerosi]');
  if (!root) return;
  const list = root.querySelector('[data-enimerosi-list]');
  const note = root.querySelector('[data-enimerosi-note]');
  if (!list) return;
  const liked = likedSet();
  let posts = [];
  let likes = {};
  let group = 'all';
  let query = '';

  /* Search + the six screen-group chips above the list. On a phone they
     show only in the full feed, never in the home preview. */
  const tools = document.createElement('div');
  tools.className = 'enimerosi-tools';
  const searchLabel = document.createElement('label');
  searchLabel.className = 'enimerosi-search';
  const searchText = document.createElement('span');
  searchText.className = 'enimerosi-search-label';
  searchText.textContent = 'Αναζήτηση στη Ροή';
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Αναζήτηση στη Ροή';
  search.autocomplete = 'off';
  search.dataset.feedSearch = '';
  searchLabel.append(searchText, search);
  const filters = document.createElement('div');
  filters.className = 'enimerosi-filters';
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Ομάδες θεμάτων');
  for (const item of [{ id: 'all', label: 'Όλα' }, ...TOPIC_GROUPS]) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `enimerosi-chip${item.id === 'all' ? ' is-active' : ''}`;
    chip.dataset.feedGroup = item.id;
    chip.setAttribute('aria-pressed', String(item.id === 'all'));
    chip.textContent = item.label;
    filters.append(chip);
  }
  tools.append(searchLabel, filters);
  list.before(tools);

  const render = () => {
    const visible = filterPosts(rankPosts(posts, likes), { group, query });
    if (!visible.length) {
      const empty = document.createElement('p');
      empty.className = 'enimerosi-state';
      empty.textContent = posts.length
        ? 'Δεν βρέθηκε κάτι στη Ροή με αυτά τα κριτήρια. Δοκίμασε άλλη λέξη ή ομάδα.'
        : 'Η Ροή δεν έχει ακόμη αναρτήσεις.';
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...visible.map((post) => card(post, { liked: liked.has(post.id) })));
  };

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
        if (note) note.textContent = 'Ο σύνδεσμος της κάρτας αντιγράφηκε.';
      } catch { /* share sheet closed, or copying was refused */ }
      return;
    }
    const infoButton = event.target.closest('[data-info]');
    if (infoButton) {
      const panel = infoButton.closest('.enimerosi-card')?.querySelector('.enimerosi-source');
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

  const previewButton = root.querySelector('[data-enimerosi-preview-open]');
  const closeButton = root.querySelector('[data-enimerosi-close]');
  const setOpen = (open) => {
    if (open) root.dataset.open = 'true'; else delete root.dataset.open;
    document.body.classList.toggle('enimerosi-lock', open);
    if (open) closeButton?.focus(); else previewButton?.focus();
  };
  previewButton?.addEventListener('click', () => setOpen(true));
  closeButton?.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.dataset.open) setOpen(false);
  });
  if (location.hash === '#enimerosi' && matchMedia('(max-width: 1100px)').matches) setOpen(true);

  try {
    const [response, fetchedLikes] = await Promise.all([
      fetch('content/enimerosi/posts.json', { headers: { accept: 'application/json' } }),
      fetchLikes(),
    ]);
    if (!response.ok) throw new Error('feed');
    const feed = await response.json();
    const check = validateFeed(feed);
    if (!check.ok) throw new Error(check.errors.join('; '));
    posts = feed.posts;
    likes = fetchedLikes;
    render();
  } catch {
    const state = document.createElement('p');
    state.className = 'enimerosi-state';
    state.textContent = 'Η Ροή δεν φόρτωσε τώρα. Δοκίμασε ξανά σε λίγο.';
    list.replaceChildren(state);
  }
}

void ENIMEROSI_KINDS;
