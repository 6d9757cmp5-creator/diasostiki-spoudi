import { TOPIC_GROUPS, filterPosts, iconForPost, isPinned, rankPosts, relativeTime, validateFeed } from './enimerosi-core.mjs?v=2';

/* «Ροή» (final plan, step 1): Muse-Feed card — one icon on the left (topic
   override, else kind), topic, title, summary, visible source, image where
   needed, heart without a number, «Πάμε», share, small date. The six screen
   groups filter the 89 topics and search is accent-insensitive. Hearts are
   group likes: only an anonymous total per post is kept server-side (one
   per device) and the common order follows it; the number is never shown. */
const ICONS = {
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 8h3v9a2 2 0 0 1-2 2"/><path d="M7 9h7M7 13h7M7 17h4"/>',
  event: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  protocol: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 2 2 3-3M3 12l2 2 3-3M3 18l2 2 3-3"/>',
  drug: '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="m8.5 8.5 7 7"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.8.3-.9 1-.9 1.7"/><path d="M12 17h.01"/>',
  lesson: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  announcement: '<path d="m3 11 14-5v12L3 13z"/><path d="M7 13v5a2 2 0 0 0 4 0v-4"/>',
  diagram: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  heart: '<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>',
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
const HEART = '<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>';
const PIN = '<path d="M9 4h6l-1 7 3 3H7l3-3z"/><path d="M12 14v7"/>';
const INFO = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>';
const SHARE = '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="m8.7 10.7 6.6-3.4M8.7 13.3l6.6 3.4"/>';
const LIKES_URL = 'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/enimerosi/likes';
const DEVICE_KEY = 'ekab.enimerosi.device.v1';
const LIKED_KEY = 'ekab.enimerosi.liked.v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function icon(paths) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode */ } },
};

function deviceId() {
  let id = store.get(DEVICE_KEY);
  if (!id || !UUID.test(id)) {
    id = crypto.randomUUID();
    store.set(DEVICE_KEY, id);
  }
  return id;
}

function likedSet() {
  try { return new Set(JSON.parse(store.get(LIKED_KEY) || '[]')); } catch { return new Set(); }
}

function saveLiked(set) {
  store.set(LIKED_KEY, JSON.stringify([...set].slice(-500)));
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
      body: JSON.stringify({ postId, device: deviceId(), action: liked ? 'like' : 'unlike' }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return typeof data.total === 'number' ? { status: data.status, total: data.total } : null;
  } catch { return null; }
}

/* The summary may end with «{source}» where the source name belongs; it
   becomes a link, and the full source also sits on its own visible line. */
function textWithSource(post) {
  const paragraph = document.createElement('p');
  paragraph.className = 'enimerosi-text';
  const parts = post.text.split('{source}');
  parts.forEach((part, index) => {
    if (part) paragraph.append(part);
    if (index < parts.length - 1) {
      const link = document.createElement('a');
      link.href = post.source.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = post.source.name;
      paragraph.append(link);
    }
  });
  return paragraph;
}

function card(post, { liked }) {
  const article = document.createElement('article');
  article.className = `enimerosi-card${isPinned(post) ? ' is-pinned' : ''}`;
  article.dataset.post = post.id;

  const top = document.createElement('div');
  top.className = 'enimerosi-card-top';
  const iconBox = document.createElement('span');
  iconBox.className = 'enimerosi-icon';
  iconBox.innerHTML = icon(ICONS[iconForPost(post)] || ICONS.news);
  const topic = document.createElement('span');
  topic.className = 'enimerosi-topic';
  topic.textContent = post.topic;
  top.append(iconBox, topic);
  if (isPinned(post)) {
    const pin = document.createElement('span');
    pin.className = 'enimerosi-pin';
    pin.title = 'Σημαντικό';
    pin.innerHTML = icon(PIN);
    top.append(pin);
  }

  const title = document.createElement('h3');
  title.textContent = post.title;
  article.append(top, title, textWithSource(post));

  if (post.image) {
    const figure = document.createElement('figure');
    figure.className = 'enimerosi-figure';
    const img = document.createElement('img');
    img.src = post.image.url;
    img.alt = post.image.alt;
    img.loading = 'lazy'; img.decoding = 'async'; img.width = 1120; img.height = 760;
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
    const value = document.createElement('b');
    value.textContent = post.detail.value;
    const label = document.createElement('span');
    label.textContent = post.detail.label;
    detail.append(value, label);
    article.append(detail);
  }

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
  heart.innerHTML = icon(HEART);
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
  share.innerHTML = `${icon(SHARE)}<span>Κοινοποίηση</span>`;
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
  info.innerHTML = icon(INFO);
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
  const notifyKey='ekab.enimerosi.notify.v1'; const notifyPrefs=(()=>{try{return JSON.parse(localStorage.getItem(notifyKey)||'[]')}catch{return[]}})(); const notifyButton=document.createElement('button'); notifyButton.type='button'; notifyButton.className='enimerosi-chip'; notifyButton.textContent='Ειδοποιήσεις: έκτακτα + θέματα'; const notifyPanel=document.createElement('div'); notifyPanel.className='enimerosi-filters'; notifyPanel.hidden=true; for(const group of TOPIC_GROUPS){const label=document.createElement('label'); const box=document.createElement('input'); box.type='checkbox'; box.value=group.id; box.checked=notifyPrefs.includes(group.id); box.addEventListener('change',()=>{const chosen=[...notifyPanel.querySelectorAll('input:checked')].map((item)=>item.value); try{localStorage.setItem(notifyKey,JSON.stringify(chosen))}catch{} if('Notification' in window&&Notification.permission==='default')void Notification.requestPermission();}); label.append(box,document.createTextNode(` ${group.icon} ${group.label}`)); notifyPanel.append(label);} notifyButton.addEventListener('click',()=>{notifyPanel.hidden=!notifyPanel.hidden; if('Notification' in window&&Notification.permission==='default')void Notification.requestPermission();}); tools.append(searchLabel, filters, notifyButton, notifyPanel); function notifyFeed(list){let chosen=[]; try{chosen=JSON.parse(localStorage.getItem(notifyKey)||'[]')}catch{} const seenKey='ekab.enimerosi.notify.seen.v1'; let seen=[]; try{seen=JSON.parse(localStorage.getItem(seenKey)||'[]')}catch{} const fresh=list.filter((post)=>!seen.includes(post.id)&&(post.importance==='sos'||post.importance==='high'||chosen.includes(TOPIC_GROUPS.find((group)=>group.topics.includes(post.topic))?.id))); for(const post of fresh.slice(0,3)){globalThis.EkabBell?.add?.({id:`enimerosi-${post.id}`,title:post.title,body:post.text,href:'#enimerosi'}); if('Notification' in window&&Notification.permission==='granted')new Notification(post.title,{body:post.text});} try{localStorage.setItem(seenKey,JSON.stringify([...seen,...list.map((post)=>post.id)].slice(-300)))}catch{}}
  list.before(tools);

  const render = () => {
    const focusedId = document.activeElement?.closest?.('[data-post]')?.dataset.post;
    const scrollTop = list.scrollTop;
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
    list.scrollTop = scrollTop;
    if (focusedId) list.querySelector(`[data-post="${CSS.escape(focusedId)}"] [data-like]`)?.focus({ preventScroll: true });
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
      const text = post.text.replace('{source}', post.source.name);
      const shareData = { title: post.title, text: `${post.title} — ${text} (Πηγή: ${post.source.name})`, url };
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
    const result = await sendLike(postId, nowLiked);
    if (result) {
      likes[postId] = result.total;
      if (result.status === 'liked') liked.add(postId);
      if (result.status === 'unliked') liked.delete(postId);
      saveLiked(liked);
    }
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

  try {
    const [response, fetchedLikes] = await Promise.all([
      fetch('content/enimerosi/posts.json', { headers: { accept: 'application/json' } }),
      fetchLikes(),
    ]);
    if (!response.ok) throw new Error('feed');
    const feed = await response.json();
    const check = validateFeed(feed);
    if (check.errors.length) throw new Error(check.errors.join('; '));
    posts = feed.posts; notifyFeed(posts);
    likes = fetchedLikes;
    render();
  } catch {
    const state = document.createElement('p');
    state.className = 'enimerosi-state';
    state.textContent = 'Η Ροή δεν φόρτωσε τώρα. Δοκίμασε ξανά σε λίγο.';
    list.replaceChildren(state);
  }
}

if (typeof document !== 'undefined') void bootEnimerosi();
/* Step 2: live sections + menu + personal weather card. The narrow right
   column scrolls as one: menu (Τώρα · Σημαντικά · Ροή · Επόμενα · Καιρός),
   live sections pointing into the feed, the weather card, then search,
   filters and the full feed. On a phone the same block shows only inside
   the full feed, never in the home preview. Weather is personal: location
   is asked only when the person presses the button; after a yes the rounded
   position stays on the device and the card loads by itself next time,
   without asking again. A no asks again next time: the card and its button return on the next visit. */
import { liveSections, weatherLabel } from './enimerosi-core.mjs?v=3';

const WEATHER_KEY = 'ekab.enimerosi.weather.v1';

function sectionBlock(id, label, items, emptyText) {
  const section = document.createElement('section');
  section.className = 'enimerosi-section';
  section.dataset.feedSection = id;
  const heading = document.createElement('h3');
  heading.textContent = label;
  section.append(heading);
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'enimerosi-section-empty';
    empty.textContent = emptyText;
    section.append(empty);
    return section;
  }
  for (const post of items.slice(0, 5)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'enimerosi-section-item';
    button.dataset.feedJump = post.id;
    const topic = document.createElement('span');
    topic.textContent = post.topic;
    const title = document.createElement('strong');
    title.textContent = post.title;
    button.append(topic, title);
    section.append(button);
  }
  return section;
}

async function loadWeather(card, lat, lon) {
  const text = card.querySelector('[data-weather-text]');
  try {
    const safeLat = Math.min(90, Math.max(-90, Number(lat))); const safeLon = Math.min(180, Math.max(-180, Number(lon))); if (!Number.isFinite(safeLat) || !Number.isFinite(safeLon)) throw new Error('weather'); const url = new URL('https://api.open-meteo.com/v1/forecast'); url.searchParams.set('latitude', safeLat.toFixed(2)); url.searchParams.set('longitude', safeLon.toFixed(2)); url.searchParams.set('current', 'temperature_2m,weather_code,wind_speed_10m'); url.searchParams.set('timezone', 'Europe/Athens');
    const response = await fetch(url, { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('weather');
    const data = await response.json();
    const current = data.current || {};
    text.textContent = `${weatherLabel(current.weather_code)} · ${Math.round(current.temperature_2m)}°C · άνεμος ${Math.round(current.wind_speed_10m)} km/h`;
  } catch {
    text.textContent = 'Ο καιρός δεν φόρτωσε τώρα. Δοκίμασε ξανά σε λίγο.';
  }
}

function weatherCard() {
  const card = document.createElement('section');
  card.className = 'enimerosi-weather';
  card.dataset.feedSection = 'weather';
  const heading = document.createElement('h3');
  heading.textContent = 'Καιρός';
  const text = document.createElement('p');
  text.dataset.weatherText = '';
  text.textContent = 'Προσωπική κάρτα: ο καιρός εκεί που βρίσκεσαι. Η θέση μένει στη συσκευή σου.';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'enimerosi-weather-button';
  button.textContent = 'Δείξε τον καιρό μου';
  card.append(heading, text, button);

  const rememberAndLoad = (position) => {
    const lat = Math.round(position.coords.latitude * 100) / 100;
    const lon = Math.round(position.coords.longitude * 100) / 100;
    store.set(WEATHER_KEY, JSON.stringify({ lat, lon }));
    button.hidden = true;
    void loadWeather(card, lat, lon);
  };
  const ask = () => {
    if (!navigator.geolocation) {
      text.textContent = 'Η συσκευή δεν δίνει τοποθεσία, οπότε ο καιρός δεν μπορεί να φορτώσει.';
      return;
    }
    text.textContent = 'Αναζήτηση θέσης…';
    navigator.geolocation.getCurrentPosition(rememberAndLoad, () => {
      text.textContent = 'Δεν δόθηκε άδεια τοποθεσίας. Μπορείς να δοκιμάσεις ξανά όποτε θες.';
      button.hidden = false;
    }, { timeout: 10000, maximumAge: 600000 });
  };
  button.addEventListener('click', ask);

  let saved = null;
  try { saved = JSON.parse(store.get(WEATHER_KEY) || 'null'); } catch { saved = null; }
  if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lon)) {
    button.hidden = true;
    void loadWeather(card, saved.lat, saved.lon);
  } else if (navigator.permissions?.query) {
    navigator.permissions.query({ name: 'geolocation' }).then((result) => {
      if (result.state === 'granted') ask();
    }).catch(() => {});
  }
  return card;
}

async function bootLiveSections() {
  const root = document.querySelector('[data-enimerosi]');
  const list = root?.querySelector('[data-enimerosi-list]');
  if (!root || !list || root.querySelector('.enimerosi-live')) return;
  const live = document.createElement('div');
  live.className = 'enimerosi-live';
  const menu = document.createElement('nav');
  menu.className = 'enimerosi-menu';
  menu.setAttribute('aria-label', 'Ενότητες Ροής');
  for (const [id, label] of [['now', 'Τώρα'], ['important', 'Σημαντικά'], ['feed', 'Ροή'], ['upcoming', 'Επόμενα'], ['weather', 'Καιρός']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.feedMenu = id;
    button.textContent = label;
    menu.append(button);
  }
  const sections = document.createElement('div');
  sections.className = 'enimerosi-sections';
  const weather = weatherCard();
  const selectorLabel = document.createElement('p');  selectorLabel.className = 'enimerosi-selector-label';  selectorLabel.textContent = 'Επιλογή ενότητας';  live.append(selectorLabel, menu, weather, sections);
  const tools = root.querySelector('.enimerosi-tools');
  if (tools) tools.before(live); else list.before(live);

  menu.addEventListener('click', (event) => {
    const button = event.target.closest('[data-feed-menu]');
    if (!button) return;
    const id = button.dataset.feedMenu;
    if (window.matchMedia('(max-width: 1100px)').matches) { root.dataset.open = 'true'; document.body.classList.add('enimerosi-lock'); } const target = id === 'feed' ? (tools || list) : live.querySelector(`[data-feed-section="${id}"]`); requestAnimationFrame(() => target?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  sections.addEventListener('click', (event) => {
    const button = event.target.closest('[data-feed-jump]');
    if (!button) return;
    root.querySelector('[data-feed-group="all"]')?.click();
    const search = root.querySelector('[data-feed-search]');
    if (search && search.value) { search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true })); }
    const card = list.querySelector(`[data-post="${CSS.escape(button.dataset.feedJump)}"]`);
    card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    card?.querySelector('[data-like]')?.focus({ preventScroll: true });
  });

  try {
    const response = await fetch('content/enimerosi/posts.json', { headers: { accept: 'application/json' } });
    if (!response.ok) return;
    const feed = await response.json();
    if (!validateFeed(feed).ok) return;
    const found = liveSections(feed.posts);
    sections.replaceChildren(
      sectionBlock('now', 'Τώρα', found.now, 'Τίποτα ζωντανό για τώρα.'),
      sectionBlock('important', 'Σημαντικά', found.important, 'Δεν υπάρχουν σημαντικά τώρα.'),
      sectionBlock('upcoming', 'Επόμενα', found.upcoming, 'Δεν υπάρχουν επόμενα ακόμη.'),
    );
  } catch { /* the feed itself already reports loading problems */ }
}

if (typeof document !== 'undefined') void bootLiveSections();
