/* «Ενημέρωση» on the home page: one common feed for everyone.
   Cards come from content/enimerosi/posts.json. Hearts are group likes: the
   server keeps only an anonymous total per post (one per device), and the
   common order follows those totals plus freshness. No discussion, no
   personal targeting: this device only remembers which hearts it pressed. */
import { validateFeed, rankPosts, relativeTime, isPinned } from './enimerosi-core.mjs?v=1';

const LIKES_URL = 'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/enimerosi/likes';
const DEVICE_KEY = 'ekab.enimerosi.device.v1';
const LIKED_KEY = 'ekab.enimerosi.liked.v1';

const ICONS = {
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 8h3v9a2 2 0 0 1-2 2M7 9h7M7 13h7M7 17h4"/>',
  event: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  protocol: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  drug: '<path d="m10.5 20.5-7-7a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7zM7 10l7 7"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
  lesson: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 5v16"/>',
  announcement: '<path d="m3 11 14-5v12L3 13zM7 13v5a2 2 0 0 0 4 0v-3.5"/>',
  diagram: '<path d="M3 12h4l2-5 4 10 2-5h6"/>'
};
const HEART = '<path d="M12 20.5S3.5 15.4 3.5 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.9c0 5.8-8.5 10.9-8.5 10.9z"/>';
const INFO = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>';

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode */ } }
};

function deviceId() {
  let id = store.get(DEVICE_KEY);
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    id = crypto.randomUUID ? crypto.randomUUID() :
      'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.trunc(Math.random() * 16);
        return (c === 'x' ? r : (r & 3 | 8)).toString(16);
      });
    store.set(DEVICE_KEY, id);
  }
  return id;
}

function likedSet() {
  try {
    const value = JSON.parse(store.get(LIKED_KEY) || '[]');
    return new Set(Array.isArray(value) ? value.filter(id => typeof id === 'string') : []);
  } catch { return new Set(); }
}
const saveLiked = set => store.set(LIKED_KEY, JSON.stringify([...set]));

async function likesRequest(body) {
  const response = await fetch(LIKES_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('likes unavailable');
  return response.json();
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function svgIcon(path) {
  const span = el('span', 'enimerosi-icon');
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
  return span;
}
function actionIcon(path) {
  const span = el('span');
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
  return span.firstChild;
}

/* The official source is linked inside the text, where {source} stands. */
function textWithSource(post) {
  const paragraph = el('p', 'enimerosi-text');
  const parts = post.text.split('{source}');
  parts.forEach((part, index) => {
    if (part) paragraph.append(document.createTextNode(part));
    if (index < parts.length - 1) {
      const link = el('a', '', post.source.name);
      link.href = post.source.url;
      if (/^https:/.test(post.source.url)) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      paragraph.append(link);
    }
  });
  return paragraph;
}

export function bootEnimerosi(root = document.querySelector('[data-enimerosi]')) {
  if (!root) return;
  const list = root.querySelector('[data-enimerosi-list]');
  const note = root.querySelector('[data-enimerosi-note]');
  const openButton = root.querySelector('[data-enimerosi-open]');
  const closeButton = root.querySelector('[data-enimerosi-close]');
  const previewButton = root.querySelector('[data-enimerosi-preview]');
  let posts = [];
  let likes = {};
  let liked = likedSet();
  let opener = null;

  const say = text => { note.textContent = text; note.hidden = !text; };

  function open(openerElement) {
    opener = openerElement || openButton;
    root.dataset.open = 'true';
    document.body.classList.add('enimerosi-lock');
    closeButton.hidden = false;
    closeButton.focus();
  }
  function close() {
    delete root.dataset.open;
    document.body.classList.remove('enimerosi-lock');
    closeButton.hidden = true;
    if (location.hash === '#enimerosi') history.replaceState(null, '', location.pathname + location.search);
    if (opener) opener.focus();
  }
  const openFromHash = () => { if (location.hash === '#enimerosi' && root.dataset.open !== 'true') open(openButton); };
  addEventListener('hashchange', openFromHash);
  openFromHash();
  openButton?.addEventListener('click', () => open(openButton));
  previewButton?.addEventListener('click', () => open(previewButton));
  closeButton?.addEventListener('click', close);
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && root.dataset.open === 'true') close();
  });

  function card(post) {
    const article = el('article', 'enimerosi-card');
    article.dataset.postId = post.id;

    article.dataset.kind = post.kind || 'news';
    const hero = el('div', 'enimerosi-hero');
    hero.append(svgIcon(ICONS[post.kind] || ICONS.news));
    const heroText = el('div', 'enimerosi-hero-text');
    heroText.append(el('span', 'enimerosi-topic', post.topic));
    heroText.append(el('span', 'enimerosi-hero-source', post.source.name));
    hero.append(heroText);
    if (isPinned(post)) hero.append(el('span', 'enimerosi-pin', 'Σημαντικό'));
    article.append(hero);

    article.append(el('h3', '', post.title));
    article.append(textWithSource(post));

    const detail = el('div', 'enimerosi-detail');
    detail.append(el('b', '', post.detail.label), el('span', '', post.detail.value));
    article.append(detail);

    const sourcePanel = el('div', 'enimerosi-source');
    sourcePanel.hidden = true;
    const published = new Date(post.publishedAt.length === 10 ?
      post.publishedAt + 'T12:00:00+02:00' : post.publishedAt)
      .toLocaleDateString('el-GR', { day: 'numeric', month: 'long', year: 'numeric' });
    sourcePanel.append(el('b', '', 'Πηγή: ' + post.source.name + ' · ' + published));
    const sourceLink = el('a', '', post.source.url);
    sourceLink.href = post.source.url;
    if (/^https:/.test(post.source.url)) {
      sourceLink.target = '_blank';
      sourceLink.rel = 'noopener noreferrer';
    }
    sourcePanel.append(sourceLink);
    article.append(sourcePanel);

    const actions = el('div', 'enimerosi-actions');
    const heart = el('button', 'enimerosi-heart');
    heart.type = 'button';
    heart.dataset.heart = post.id;
    const count = Number(likes[post.id]?.count ?? likes[post.id] ?? 0) || 0;
    heart.setAttribute('aria-pressed', String(liked.has(post.id)));
    heart.setAttribute('aria-label', (liked.has(post.id) ? 'Αφαίρεση καρδιάς: ' : 'Καρδιά: ') +
      post.title + '. Σύνολο ' + count);
    heart.append(actionIcon(HEART), el('span', '', String(count)));
    heart.addEventListener('click', () => toggleHeart(post, heart));
    actions.append(heart);

    const go = el('a', 'enimerosi-go', 'Πάμε');
    go.href = post.action.url;
    go.setAttribute('aria-label', 'Πάμε: ' + post.title);
    if (/^https:/.test(post.action.url)) {
      go.target = '_blank';
      go.rel = 'noopener noreferrer';
    }
    actions.append(go);

    const time = el('time', 'enimerosi-time', relativeTime(post.publishedAt));
    time.dateTime = post.publishedAt;
    actions.append(time);

    const info = el('button', 'enimerosi-info');
    info.type = 'button';
    info.setAttribute('aria-label', 'Πληροφορία και πηγή: ' + post.title);
    info.setAttribute('aria-expanded', 'false');
    info.append(actionIcon(INFO));
    info.addEventListener('click', () => {
      const show = sourcePanel.hidden;
      root.querySelectorAll('.enimerosi-source').forEach(panel => { panel.hidden = true; });
      root.querySelectorAll('.enimerosi-info').forEach(button =>
        button.setAttribute('aria-expanded', 'false'));
      sourcePanel.hidden = !show;
      info.setAttribute('aria-expanded', String(show));
    });
    actions.append(info);
    article.append(actions);
    return article;
  }

  function render(focusHeartId) {
    const scrollTop = root.scrollTop;
    const ordered = rankPosts(posts, likes);
    list.replaceChildren(...ordered.map(card));
    root.scrollTop = scrollTop;
    if (focusHeartId) {
      root.querySelector('[data-heart="' + CSS.escape(focusHeartId) + '"]')?.focus();
    }
  }

  async function toggleHeart(post, heart) {
    const desired = !liked.has(post.id);
    heart.disabled = true;
    try {
      const result = await likesRequest({
        action: 'toggle', deviceId: deviceId(), postId: post.id, liked: desired
      });
      if (result.liked !== desired || !Number.isInteger(result.count)) throw new Error('bad reply');
      if (desired) liked.add(post.id); else liked.delete(post.id);
      saveLiked(liked);
      likes[post.id] = { count: result.count, score: Number(result.score ?? result.count) };
      say('');
      render(post.id);
    } catch {
      heart.disabled = false;
      say('Η καρδιά δεν αποθηκεύτηκε. Δοκίμασε ξανά.');
    }
  }

  void (async () => {
    try {
      const response = await fetch(new URL('content/enimerosi/posts.json', document.baseURI),
        { cache: 'no-cache' });
      if (!response.ok) throw new Error('feed unavailable');
      const { posts: valid, errors } = validateFeed(await response.json());
      if (errors.length) console.warn('Ενημέρωση:', errors.join('; '));
      posts = valid;
      if (!posts.length) throw new Error('empty feed');
      render();
      /* Ζωντανό feed: κάθε μέρα αναβιώνει υλικό της εφαρμογής — συμβουλές και όροι
         εναλλάσσονται με την ημέρα, ίδιοι για όλους, με την πηγή τους. */
      try {
        const day = Math.floor(Date.now() / 86400000);
        const today = new Date().toISOString().slice(0, 10);
        const pick = (list, n, salt) => Array.from({ length: Math.min(n, list.length) },
          (_, i) => list[(day * 7 + salt + i * 13) % list.length]);
        const [tipsRes, termsRes] = await Promise.all([
          fetch(new URL('tools/telegram/tips.json', document.baseURI)),
          fetch(new URL('medical-terms.json', document.baseURI))
        ]);
        const revival = [];
        if (tipsRes.ok) {
          const tips = await tipsRes.json();
          pick(tips, 3, 1).forEach((tip, i) => revival.push({
            id: 'revival-tip-' + today + '-' + i, kind: 'lesson', topic: 'Συμβουλή της ημέρας',
            title: tip.title, text: tip.text + ' Πηγή: {source}.',
            detail: { label: 'Από την ύλη', value: tip.source },
            source: { name: tip.source, url: 'study.html' },
            action: { url: 'study.html' }, publishedAt: today, importance: 'normal'
          }));
        }
        if (termsRes.ok) {
          const terms = (await termsRes.json()).items
            .filter(x => x.sourceType === 'direct-section' && /^https:/.test(x.source || ''));
          pick(terms, 3, 5).forEach((term, i) => revival.push({
            id: 'revival-term-' + today + '-' + i, kind: 'diagram', topic: 'Όρος της ημέρας · ' + term.category,
            title: term.term + (term.en ? ' (' + term.en + ')' : ''),
            text: term.definition + ' Πηγή: {source}.',
            detail: { label: 'Ιατρικό λεξικό', value: term.category },
            source: { name: new URL(term.source).hostname.replace(/^www\./, ''), url: term.source },
            action: { url: 'study.html' }, publishedAt: today, importance: 'normal'
          }));
        }
        if (revival.length) { posts = [...revival, ...posts]; render(); }
      } catch { /* το feed μένει με τις αναρτήσεις */ }
    } catch {
      list.replaceChildren(el('p', 'enimerosi-state',
        'Η Ενημέρωση δεν φορτώθηκε. Έλεγξε τη σύνδεσή σου και ανανέωσε τη σελίδα.'));
      return;
    }
    /* Group totals decide the common order. If the counter is unreachable the
       feed still shows, ordered by freshness, and hearts say so on tap. */
    try {
      const result = await likesRequest({
        action: 'status', deviceId: deviceId(), postIds: posts.map(post => post.id)
      });
      if (result && typeof result.likes === 'object') likes = result.likes;
      if (Array.isArray(result.liked)) {
        liked = new Set(result.liked.filter(id => posts.some(post => post.id === id)));
        saveLiked(liked);
      }
      render();
    } catch { /* freshness order until the counter answers */ }
  })();
}

bootEnimerosi();
