import { impactFor } from './enimerosi-reader.mjs?v=7';
import { cardPhoto, createNewsFigure, newsSource, readerDiagram } from './enimerosi-media.mjs?v=1';
import { reviewedSummary } from './enimerosi-display.mjs?v=1';
import { frontPage, isActiveSos, scheduleLabel, iconForPost, newsDate, validateFeed } from './enimerosi-core.mjs?v=14';

/* News cards keep original source links, available visuals, and anonymous reactions. */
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

function textWithSource(post) {
  const paragraph = document.createElement('p');
  paragraph.className = 'enimerosi-text';
  paragraph.textContent = post.text.split('{source}').join(post.source.name);
  return paragraph;
}

const chapterLinks = new Map();

function card(post, { liked }) {
  const article = document.createElement('article');
  article.className = 'enimerosi-card';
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

  const title = document.createElement('h3');
  title.textContent = post.title;
  article.tabIndex = -1;
  article.append(top, title);
  const schedule = scheduleLabel(post);
  if (schedule) {
    const dates = document.createElement('p');
    dates.className = 'news-schedule';
    dates.textContent = schedule;
    article.append(dates);
  }
  article.append(textWithSource(post));
  const impact = impactFor(post);
  if (impact) {
    const note = document.createElement('p');
    note.className = 'news-impact';
    note.textContent = impact;
    article.append(note);
  }
  if (readerDiagram(post)) {
    const chart = document.createElement('details');
    chart.className = 'news-chart';
    const label = document.createElement('summary');
    label.textContent = 'Διάγραμμα';
    chart.append(label, createNewsFigure(post));
    article.append(chart);
  }

  const photo = cardPhoto(post);
  if (photo) article.append(createNewsFigure({ id: post.id, image: photo }));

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

  const go = document.createElement('a');
  go.className = 'enimerosi-go';
  go.href = post.source.url;
  go.textContent = 'Πάμε';
  go.setAttribute('aria-label', 'Πάμε στο άρθρο: ' + post.title);
  actions.append(go);
  if (post.action.url === 'protocols.html' || post.action.url === 'eoppep.html') {
    const related = document.createElement('a');
    related.className = 'enimerosi-go';
    related.href = post.action.url;
    related.textContent = post.action.url === 'protocols.html' ? 'Πρωτόκολλα' : 'ΕΟΠΠΕΠ';
    actions.append(related);
  }
  const chapter = chapterLinks.get(post.id);
  if (chapter) {
    const study = document.createElement('a');
    study.className = 'enimerosi-go enimerosi-chapter';
    study.href = `saek-course-${String(chapter.course).padStart(2, '0')}.html#lesson-${chapter.lesson}`;
    study.textContent = 'Δες το κεφάλαιο';
    study.setAttribute('aria-label', `Δες το κεφάλαιο: ${chapter.chapter}`);
    actions.append(study);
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
  const sos = isActiveSos(post);
  time.textContent = (sos ? 'SOS · ' : '') + newsDate(post.publishedAt);
  top.append(time);
  actions.append(newsSource(post));
  article.append(actions);
  return article;
}

export function bindFeedRoute(root, { document = globalThis.document, window = globalThis.window, location = globalThis.location, history = globalThis.history } = {}) {
  const openButton = root.querySelector('[data-enimerosi-open]');
  const closeButton = root.querySelector('[data-enimerosi-close]');
  let directOpen = location.hash === '#enimerosi';
  // The full-screen feed covers the home page. Keep its background out
  // of keyboard navigation, including controls mounted after the initial load.
  let returnTo;
  const background = new Set();
  const isolate = () => {
    for (let el = root; el?.parentElement && el !== document.body; el = el.parentElement) {
      for (const other of el.parentElement.children) {
        if (other === el || other.inert || other.matches('dialog,script,style,link')) continue;
        other.inert = true;
        background.add(other);
      }
    }
  };
  const observer = new window.MutationObserver(isolate);
  const setOpen = (open) => {
    if (Boolean(root.dataset.open) === open) return;
    if (closeButton) closeButton.hidden = !open;
    document.body.classList.toggle('enimerosi-lock', open);
    if (open) {
      returnTo = document.activeElement;
      root.dataset.open = 'true';
      closeButton?.focus();
      isolate();
      for (let el = root.parentElement; el; el = el.parentElement) {
        observer.observe(el, { childList: true });
        if (el === document.body) break;
      }
    } else {
      for (const fold of root.querySelectorAll?.('.news-source[open]') || []) fold.open = false;
      observer.disconnect();
      for (const el of background) el.inert = false;
      background.clear();
      delete root.dataset.open;
      const candidates = [returnTo, ...document.querySelectorAll('a[href$="#enimerosi"], [data-peek-all], .b-continue-sec a')];
      candidates.find(el => el && el !== document.body && !root.contains(el) &&
        el.getClientRects().length && !el.closest('[inert]'))?.focus();
    }
  };
  const syncRoute = () => setOpen(location.hash === '#enimerosi');
  const openFeed = () => {
    if (location.hash !== '#enimerosi') location.hash = 'enimerosi';
    syncRoute();
  };
  const closeFeed = () => {
    if (location.hash === '#enimerosi') {
      if (directOpen) {
        directOpen = false;
        history.replaceState(history.state, '', location.pathname + location.search);
        syncRoute();
      } else history.back();
    }
  };
  openButton?.addEventListener('click', openFeed);
  closeButton?.addEventListener('click', closeFeed);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.dataset.open && !document.querySelector('dialog.enimerosi-reader[open]')) closeFeed();
  }, true);
  window.addEventListener('hashchange', syncRoute);
  syncRoute();
}

function showArticle(container, id) {
  const article = container.querySelector(`[data-post="${CSS.escape(id)}"]`);
  article?.focus({ preventScroll: true });
  article?.scrollIntoView({ block: 'start' });
}

// R4-41: the home page shows only the three latest titles (one on a phone, by CSS) and a button to the full page.
function paintPeek(visible, doc = globalThis.document) {
  const box = doc?.querySelector?.('[data-enimerosi-peek]');
  if (!box) return;
  const ul = box.querySelector('.b-peek-list');
  const open = () => { if (globalThis.location.hash !== '#enimerosi') globalThis.location.hash = 'enimerosi'; };
  ul.replaceChildren(...visible.slice(0, 3).map((post) => {
    const li = doc.createElement('li');
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'b-peek-item';
    const topic = doc.createElement('span');
    topic.textContent = post.topic;
    const title = doc.createElement('b');
    title.textContent = post.title;
    button.append(topic, title);
    button.addEventListener('click', () => {
      open();
      window.addEventListener('hashchange', () => {
        if (location.hash === '#enimerosi') showArticle(doc, post.id);
      }, { once: true });
    });
    li.append(button);
    return li;
  }));
  box.querySelector('[data-peek-all]').onclick = open;
  box.hidden = false;
}

export async function bootEnimerosi() {
  const root = document.querySelector('[data-enimerosi]');
  if (!root) return;
  const list = root.querySelector('[data-enimerosi-list]');
  const note = root.querySelector('[data-enimerosi-note]');
  if (!list) return;
  const liked = likedSet();
  const requested = location.hash === '#enimerosi' ? new URLSearchParams(location.search).get('post') : null;
  let posts = [];
  let shown = 10; // R4-42: ten at a time, nothing is deleted
  const markAll = document.createElement('button');
  markAll.type = 'button'; markAll.dataset.readAll = '1'; markAll.hidden = true;
  markAll.textContent = 'Όλα διαβασμένα';
  markAll.setAttribute('aria-label', 'Σήμανση όλων των αναρτήσεων ως διαβασμένων');
  markAll.className = 'press-read';
  root.querySelector('.enimerosi-head').insertBefore(markAll, root.querySelector('[data-enimerosi-close]'));
  root.addEventListener('ekab:unread-change', () => { markAll.hidden = !root.unreadIds.length; });
  markAll.addEventListener('click', () => {
    root.dispatchEvent(new Event('ekab:read-all'));
    root.querySelector('[data-enimerosi-close]')?.focus();
  });
  const render = () => {
    const focusedId = document.activeElement?.closest?.('[data-post]')?.dataset.post;
    const scrollTop = list.scrollTop;
    const visible = frontPage(posts);
    if (!visible.length) {
      const empty = document.createElement('p');
      empty.className = 'enimerosi-state';
      empty.textContent = 'Η Ενημέρωση δεν έχει ακόμη αναρτήσεις.';
      list.replaceChildren(empty);
      root.dispatchEvent(new Event('ekab:feed-ready'));
      return;
    }
    // A direct link from a chapter or search can refer to an older item.
    const target = requested ? visible.findIndex(p => p.id === requested) : -1;
    if (target >= shown) shown = 10 * Math.ceil((target + 1) / 10);
    const cards = visible.slice(0, shown).map((post) => card(post, { liked: liked.has(post.id) }));
    if (visible.length > shown) {
      const more = document.createElement('button');
      more.type = 'button'; more.className = 'enimerosi-more'; more.dataset.more = '1';
      more.textContent = 'Δες παλιότερα';
      cards.push(more);
    }
    list.replaceChildren(...cards);
    paintPeek(visible);
    list.scrollTop = scrollTop;
    root.dispatchEvent(new Event('ekab:feed-ready'));
    if (focusedId) list.querySelector(`[data-post="${CSS.escape(focusedId)}"] [data-like]`)?.focus({ preventScroll: true });
  };

  list.addEventListener('click', async (event) => {
    if (event.target.closest('[data-more]')) { shown += 10; render(); return; }
    const shareButton = event.target.closest('[data-share]');
    if (shareButton) {
      const post = posts.find((item) => item.id === shareButton.dataset.share);
      if (!post) return;
      const url = `${location.origin}${location.pathname}?post=${encodeURIComponent(post.id)}#enimerosi`;
      const text = post.text.replace('{source}', post.source.name);
      const shareData = { title: post.title, text: `${post.title} — ${text} (Πηγή: ${post.source.name})`, url };
      try {
        if (navigator.share) { await navigator.share(shareData); return; }
        await navigator.clipboard.writeText(`${shareData.text} ${url}`);
        if (note) note.textContent = 'Ο σύνδεσμος της κάρτας αντιγράφηκε.';
      } catch { /* share sheet closed, or copying was refused */ }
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
      if (result.status === 'liked') liked.add(postId);
      if (result.status === 'unliked') liked.delete(postId);
      saveLiked(liked);
    }
  });

  bindFeedRoute(root);

  try {
    const response = await fetch('content/enimerosi/posts.json', { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('feed');
    const feed = await response.json();
    const check = validateFeed(feed, { forDisplay: true });
    if (check.errors.length) throw new Error(check.errors.join('; '));
    posts = check.posts.map(reviewedSummary);
    try {
      const linked = await (await fetch('content/enimerosi/chapter-links.json', { headers: { accept: 'application/json' } })).json();
      for (const item of linked.links || []) chapterLinks.set(item.post, item);
    } catch { /* optional */ }
    const byId = new Map(posts.map(post => [post.id, post]));
    const refreshDates = () => {
      if (!root.dataset.open || document.hidden) return;
      for (const dates of list.querySelectorAll('.news-schedule')) {
        const post = byId.get(dates.closest('[data-post]').dataset.post);
        const label = scheduleLabel(post);
        if (dates.textContent !== label) dates.textContent = label;
      }
    };
    document.addEventListener('visibilitychange', refreshDates);
    window.addEventListener('hashchange', refreshDates);
    window.addEventListener('pageshow', refreshDates);
    window.setInterval(refreshDates, 60000);
    root.newsIds = posts.map(post => post.id);
    render();
    if (requested && posts.some(post => post.id === requested) && location.hash === '#enimerosi') {
      showArticle(list, requested);
    }
  } catch {
    const state = document.createElement('p');
    state.className = 'enimerosi-state';
    state.textContent = 'Η Ροή δεν φόρτωσε τώρα. Δοκίμασε ξανά σε λίγο.';
    list.replaceChildren(state);
  }
}

if (typeof document !== 'undefined') void bootEnimerosi();
