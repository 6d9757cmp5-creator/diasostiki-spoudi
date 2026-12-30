import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  TOPICS, validateFeed, isPinned, rankPosts, deadlineLabel, relativeTime,
  telegramCandidates, telegramText, athensDateKey, frontPage, scheduleLabel
} from './enimerosi-core.mjs';

const feed = JSON.parse(readFileSync(
  new URL('../../content/enimerosi/posts.json', import.meta.url), 'utf8'));
const NOW = new Date('2026-12-14T10:00:00+02:00');

const post = (overrides = {}) => ({
  id: 'test-post', topic: 'Νέα ΕΚΑΒ', kind: 'news', title: 'Τίτλος δοκιμής',
  text: 'Σύντομο κείμενο δοκιμής με πηγή από το {source} για έλεγχο.',
  publishedAt: '2026-12-14',
  source: { name: 'ΕΚΑΒ', url: 'https://www.ekab.gr/' },
  action: { label: 'Πάμε', url: 'https://www.ekab.gr/' },
  detail: { label: 'Στοιχείο', value: 'Τιμή δοκιμής' },
  importance: 'normal', telegram: false, ...overrides
});

test('the data file holds the exact 89 topics and only valid posts', () => {
  assert.equal(TOPICS.length, 89);
  assert.equal(new Set(TOPICS).size, 89);
  const { posts, errors } = validateFeed(feed);
  assert.deepEqual(errors, []);
  assert.equal(posts.length, feed.posts.length);
  assert.ok(posts.some(item => item.telegram && item.importance === 'high'));
});

test('validation rejects unofficial sources, unknown topics and duplicate ids', () => {
  const bad = { posts: [
    post({ id: 'bad-source', source: { name: 'Blog', url: 'https://example.com/x' } }),
    post({ id: 'bad-topic', topic: 'Άγνωστο θέμα' }),
    post({ id: 'same-id' }), post({ id: 'same-id' })
  ] };
  const { posts, errors } = validateFeed(bad);
  assert.equal(posts.length, 1);
  assert.equal(errors.length, 3);
});

test('pinning follows only the five rules and expires on its own', () => {
  assert.equal(isPinned(post({ pinReason: 'sos' }), NOW), true);
  assert.equal(isPinned(post({ pinReason: 'sos', publishedAt: '2026-12-01' }), NOW), false);
  assert.equal(isPinned(post({
    pinReason: 'event-7-days', eventStart: '2026-12-20', eventEnd: '2026-12-20'
  }), NOW), true);
  assert.equal(isPinned(post({
    pinReason: 'event-7-days', eventStart: '2026-12-25', eventEnd: '2026-12-25'
  }), NOW), false);
  assert.equal(isPinned(post({ pinReason: 'deadline', deadline: '2026-12-18' }), NOW), true);
  assert.equal(isPinned(post({ pinReason: 'deadline', deadline: '2027-01-18' }), NOW), false);
  assert.equal(isPinned(post({ pinReason: 'new-guideline', publishedAt: '2026-11-20' }), NOW), true);
  assert.equal(isPinned(post({ pinReason: 'new-guideline', publishedAt: '2025-10-22' }), NOW), false);
  assert.equal(isPinned(post({ pinReason: 'ekab-proclamation', deadline: '2026-12-30' }), NOW), true);
  assert.equal(isPinned(post({}), NOW), false);
});

test('pinned first, then newest first; hearts never change the order (R4-44)', () => {
  const posts = [
    post({ id: 'pin-a', pinReason: 'sos' }),
    post({ id: 'pin-b', pinReason: 'deadline', deadline: '2026-12-16' }),
    post({ id: 'pin-c', pinReason: 'new-guideline' }),
    post({ id: 'liked-old', topic: 'Φάρμακα', publishedAt: '2026-11-14' }),
    post({ id: 'fresh', topic: 'Τραύμα' })
  ];
  const ranked = rankPosts(posts, { 'liked-old': { count: 20, score: 10 } }, NOW);
  assert.deepEqual(ranked.slice(0, 3).map(item => item.id), ['pin-a', 'pin-b', 'pin-c']);
  assert.ok(ranked.findIndex(item => item.id === 'fresh') < ranked.findIndex(item => item.id === 'liked-old'));
  assert.equal(ranked.length, posts.length);
});

test('deadline label counts days left', () => {
  assert.equal(deadlineLabel(post({ deadline: '2026-12-16' }), NOW), 'Λήγει σε 2 ημέρες');
  assert.equal(deadlineLabel(post({ deadline: '2026-12-15' }), NOW), 'Λήγει αύριο');
  assert.equal(deadlineLabel(post({ deadline: '2026-12-10' }), NOW), '');
  assert.equal(deadlineLabel(post({}), NOW), '');
});

test('relative time is short and Greek', () => {
  assert.equal(relativeTime('2026-12-14T09:30:00+02:00', NOW), 'πριν 30 λεπτά');
  assert.equal(relativeTime('2026-12-12', NOW), 'πριν 1 ημέρα');
});

test('telegram filter: important only, dedupe, stale out, six per Athens day', () => {
  const many = Array.from({ length: 9 }, (_, i) => post({
    id: 'important-' + i, importance: 'high', telegram: true
  }));
  const normal = post({ id: 'normal-one', telegram: true });
  const stale = post({
    id: 'stale-one', importance: 'high', telegram: true, publishedAt: '2026-11-01'
  });
  const state = { sent: { 'important-0': { sentAt: '2026-12-14T08:00:00+02:00' } } };
  const picked = telegramCandidates([...many, normal, stale], state, NOW);
  assert.equal(picked.length, 5);
  assert.ok(!picked.some(item => item.id === 'important-0'));
  assert.ok(!picked.some(item => item.id === 'normal-one'));
  assert.ok(!picked.some(item => item.id === 'stale-one'));
  assert.equal(athensDateKey(new Date('2026-12-14T23:30:00Z')), '2026-12-15');
});

test('telegram text carries label, source and Πάμε link', () => {
  const text = telegramText(post({ action: { label: 'Πάμε', url: 'eoppep.html' } }));
  assert.match(text, /<b>Νέα ΕΚΑΒ<\/b>/);
  assert.match(text, /Πηγή: <a href=/);
  assert.doesNotMatch(text, /Πάμε: https/);
});

test('detail and image are optional; image must be official with alt and caption', () => {
  const bare = post({ id: 'bare-post' }); delete bare.detail;
  const withImage = post({ id: 'image-post', image: {
    url: 'https://www.ekab.gr/photo.jpg', alt: 'Ασθενοφόρο ΕΚΑΒ σε δράση',
    caption: 'Φωτογραφία: ΕΚΑΒ' } });
  const badImage = post({ id: 'bad-image', image: {
    url: 'https://example.com/x.jpg', alt: 'Τυχαία εικόνα', caption: 'Άγνωστη' } });
  const { posts, errors } = validateFeed({ posts: [bare, withImage, badImage] });
  assert.deepEqual(posts.map(item => item.id), ['bare-post', 'image-post']);
  assert.equal(errors.length, 1);
  assert.doesNotMatch(telegramText(bare), /blockquote/);
});
test('six screen groups cover the 89 topics exactly once', async () => {
  const { TOPIC_GROUPS, topicGroup } = await import('./enimerosi-core.mjs');
  assert.equal(TOPIC_GROUPS.length, 6);
  const grouped = TOPIC_GROUPS.flatMap((group) => group.topics);
  assert.equal(grouped.length, 89);
  assert.equal(new Set(grouped).size, 89);
  assert.deepEqual([...grouped].sort(), [...TOPICS].sort());
  for (const topic of TOPICS) assert.ok(topicGroup(topic), topic);
});

test('filterPosts filters by group and accent-insensitive search', async () => {
  const { filterPosts } = await import('./enimerosi-core.mjs');
  const posts = [
    post({ id: 'a', topic: 'ΚΑΡΠΑ/ΑΕΑ', title: 'Νέες οδηγίες αναζωογόνησης' }),
    post({ id: 'b', topic: 'Προσλήψεις / ΑΣΕΠ', title: 'Προκήρυξη διασωστών' }),
  ];
  assert.deepEqual(filterPosts(posts, { group: 'clinical' }).map((item) => item.id), ['a']);
  assert.deepEqual(filterPosts(posts, { query: 'αναζωογονησησ' }).map((item) => item.id), ['a']);
  assert.deepEqual(filterPosts(posts, { group: 'ekab', query: 'καρπα' }), []);
  assert.equal(filterPosts(posts).length, 2);
});

test('topic icon overrides the kind icon, kind is the fallback', async () => {
  const { iconForPost } = await import('./enimerosi-core.mjs');
  assert.equal(iconForPost(post({ topic: 'Καύσωνας / ψύχος', kind: 'news' })), 'sun');
  assert.equal(iconForPost(post({ topic: 'Νέα ΕΚΑΒ', kind: 'news' })), 'news');
});
test('liveSections: today events, upcoming soonest first', async () => {
  const { liveSections, weatherLabel } = await import('./enimerosi-core.mjs');
  const posts = [
    post({ id: 'today', kind: 'event', publishedAt: '2026-12-14T09:00:00+02:00' }),
    post({ id: 'later', publishedAt: '2026-12-20T09:00:00+02:00' }),
    post({ id: 'soon', publishedAt: '2026-12-15T09:00:00+02:00' }),
    post({ id: 'old', publishedAt: '2026-12-01T09:00:00+02:00' }),
  ];
  const found = liveSections(posts, NOW);
  assert.deepEqual(found.now.map((item) => item.id), ['today']);
  assert.deepEqual(found.upcoming.map((item) => item.id), ['soon', 'later']);
  assert.equal(weatherLabel(0), 'Αίθριος');
  assert.equal(weatherLabel(63), 'Βροχή');
  assert.equal(weatherLabel(95), 'Καταιγίδα');
});
test('digest two slots 10:00+21:30, important repeated under Ektakta', async () => {
  const { digestSelection, digestText, digestSlot } = await import('./enimerosi-core.mjs');
  const feed = { posts: [
    post({ id: 'normal', telegram: true }),
    post({ id: 'important', telegram: true, importance: 'high' }),
    post({ id: 'already', telegram: true }),
    post({ id: 'web-only', telegram: false }),
  ] };
  const picked = digestSelection(feed, { sent: { already: {}, important: { sentAt: 'x' } } }, NOW);
  assert.deepEqual(picked.map((item) => item.id).sort(), ['important', 'normal']); assert.match(digestText(picked, '10:00'), /Έκτακτα/); assert.deepEqual(digestSelection(feed, { sent: { already: {}, important: { digest: 'k' } } }, NOW).map((item) => item.id), ['normal']);
  assert.match(digestText(picked, '10:00'), /σύνοψη 10:00/);
  assert.equal(digestSlot(new Date('2026-12-14T10:05:00+02:00')), '10:00');
  assert.equal(digestSlot(new Date('2026-12-14T17:40:00+02:00')), null); assert.equal(digestSlot(new Date('2026-12-14T21:40:00+02:00')), '21:30');
  assert.equal(digestSlot(new Date('2026-12-14T12:00:00+02:00')), null);
  // A late GitHub schedule run still belongs to its slot (sent once via state).
  assert.equal(digestSlot(new Date('2026-12-14T11:20:00+02:00')), '10:00');
  assert.equal(digestSlot(new Date('2026-12-14T22:20:00+02:00')), '21:30');
  assert.equal(digestSlot(new Date('2026-12-14T23:05:00+02:00')), null);
});

test('main-menu hash, back navigation and close button toggle the news panel', async () => {
  const { bindFeedRoute } = await import('./enimerosi.mjs');
  const handlers = {};
  const root = { dataset: {}, querySelector: (selector) => selector.endsWith('close]') ? close : null };
  const close = { hidden: true, focus() {}, addEventListener(_type, fn) { handlers.close = fn; } };
  const location = { hash: '', pathname: '/index.html', search: '?x=1' };
  let readerOpen = false;
  let backCalls = 0;
  const document = { querySelectorAll: () => [], body: { classList: { toggle() {} } }, querySelector(selector) { return selector === 'dialog.enimerosi-reader[open]' && readerOpen ? {} : null; }, addEventListener(type, fn) { handlers[type] = fn; } };
  const window = { MutationObserver: class { observe() {} disconnect() {} }, addEventListener(type, fn) { handlers[type] = fn; } };
  const history = { state: null, replaceState(_state, _title, url) {
    assert.equal(url, '/index.html?x=1');
    location.hash = '';
  }, back() { backCalls++; location.hash = ''; handlers.hashchange(); } };
  const sibling = { inert: false, matches: () => false };
  const existing = { inert: true };
  root.parentElement = document.body;
  document.body.children = [root, sibling, existing];
  bindFeedRoute(root, { document, window, location, history });
  assert.equal(root.dataset.open, undefined);
  location.hash = '#enimerosi';
  handlers.hashchange();
  assert.equal(root.dataset.open, 'true');
  assert.equal(close.hidden, false);
  assert.equal(sibling.inert, true);
  readerOpen = true;
  handlers.keydown({ key: 'Escape' });
  assert.equal(root.dataset.open, 'true', 'Escape leaves the feed open while its summary panel is open');
  readerOpen = false;
  handlers.keydown({ key: 'Escape' });
  assert.equal(root.dataset.open, undefined);
  assert.equal(sibling.inert, false);
  assert.equal(existing.inert, true);
  assert.equal(backCalls, 1);
  location.hash = '#enimerosi';
  handlers.hashchange();
  handlers.close();
  assert.equal(root.dataset.open, undefined);
  assert.equal(close.hidden, true);
  assert.equal(location.hash, '');
  location.hash = '#enimerosi';
  handlers.hashchange();
  location.hash = '';
  handlers.hashchange();
  assert.equal(root.dataset.open, undefined);
});

test('a direct #enimerosi link closes to Home without leaving the page', async () => {
  const { bindFeedRoute } = await import('./enimerosi.mjs');
  const handlers = {};
  const close = { hidden: true, focus() {}, addEventListener(_type, fn) { handlers.close = fn; } };
  const root = { dataset: {}, querySelector: (selector) => selector.endsWith('close]') ? close : null };
  const location = { hash: '#enimerosi', pathname: '/index.html', search: '' };
  const history = { state: null, back() { throw Error('A direct link has no Home history entry'); }, replaceState(_state, _title, url) { assert.equal(url, '/index.html'); location.hash = ''; } };
  const document = { querySelectorAll: () => [], body: { classList: { toggle() {} } }, querySelector() { return null; }, addEventListener() {} };
  const window = { MutationObserver: class { observe() {} disconnect() {} }, addEventListener() {} };
  bindFeedRoute(root, { document, window, location, history });
  assert.equal(root.dataset.open, 'true');
  handlers.close();
  assert.equal(root.dataset.open, undefined);
  assert.equal(location.hash, '');
});

test('R4-43: an unavailable source image leaves only the text of the card', async () => {
  const { createNewsFigure } = await import('./enimerosi-media.mjs');
  const doc = { createElement(tag) {
    return { tag, children: [], events: {},
      setAttribute(key, value) { this[key] = value; },
      append(...children) { this.children.push(...children); },
      remove() { this.removed = true; },
      addEventListener(type, fn) { this.events[type] = fn; }
    };
  } };
  assert.equal(createNewsFigure(post(), doc), null);
  const figure = createNewsFigure(post({ image: {
    url: 'https://www.ekab.gr/img.jpg', alt: 'Φωτογραφία ΕΚΑΒ', caption: 'Φωτογραφία ΕΚΑΒ'
  } }), doc);
  const [img, caption] = figure.children;
  assert.equal(img.tag, 'img');
  assert.equal(img.alt, 'Φωτογραφία ΕΚΑΒ');
  assert.equal(img.src, 'https://www.ekab.gr/img.jpg');
  assert.equal(caption.textContent, 'Φωτογραφία ΕΚΑΒ');
  img.events.error();
  assert.equal(figure.removed, true);
});

test('R4-45: only a short editorial note can describe the effect on rescuers', async () => {
  const { impactFor } = await import('./enimerosi-reader.mjs');
  for (const impact of [null, 12, {}, '   ', 'x'.repeat(241)]) assert.equal(impactFor({ impact }), '');
  assert.equal(impactFor({ impact: '  Σύντομη διευκρίνιση. ' }), 'Σύντομη διευκρίνιση.');
  assert.equal(impactFor(post()), '');
});

test('R4-47: a new ID is unread even on the same day. Reordering is harmless', async () => {
  const { hasUnread } = await import('../ui/news-dot.mjs');
  const stored = JSON.stringify(['a', 'b']);
  assert.equal(hasUnread(['b', 'a'], stored), false);
  assert.equal(hasUnread(['a'], stored), false);
  assert.equal(hasUnread(['b', 'c'], stored), true);
  assert.equal(hasUnread(['a'], 'corrupt'), true);
  assert.equal(hasUnread(['a'], '{}'), true);
});

test('R4-47: cards beyond the first page and outside a topic remain unread', async () => {
  const { remainingNews } = await import('../ui/news-dot.mjs');
  const ids = Array.from({length: 115}, (_, i) => String(i));
  const before = JSON.stringify(['0','1','105','removed']);
  const remaining = remainingNews(ids, before, ids.slice(0,10));
  assert.equal(remaining.length,104);
  assert.equal(remaining[0],'10');
  assert.equal(remaining.includes('105'),false);
  assert.deepEqual(remainingNews(ids, before, ids),[]);
  assert.deepEqual(remainingNews(['a','b'], 'invalid', ['b']),['a']);
});

test('priority view keeps active SOS, nearest deadlines and then newest, without changing the source', async () => {
  const {priorityPosts} = await import('./enimerosi-core.mjs');
  const items = [
    post({id:'recent',publishedAt:'2026-12-14T09:00:00+02:00'}),
    post({id:'later',deadline:'2026-12-27',publishedAt:'2026-12-01'}),
    post({id:'old-sos',pinReason:'sos',publishedAt:'2026-12-07'}),
    post({id:'today',deadline:'2026-12-14',publishedAt:'2026-12-03'}),
    post({id:'urgent',pinReason:'sos',publishedAt:'2026-12-13'}),
    post({id:'past',deadline:'2026-12-13',publishedAt:'2026-12-10'}),
  ];
  const order = items.map(p=>p.id);
  assert.deepEqual(priorityPosts(items,NOW).map(p=>p.id),['urgent','today','later','recent','past','old-sos']);
  assert.deepEqual(items.map(p=>p.id),order);
  assert.equal(priorityPosts(items,new Date('2026-12-15T00:01:00+02:00'))[1].id,'later');
});

test('R4-43: unconfirmed photo pairs are never requested, a different image can render', async () => {
  const {createNewsFigure} = await import('./enimerosi-media.mjs');
  const doc = {createElement: tag => ({tag, append(){}, addEventListener(){}})};
  for (const [id,url] of [
    ['ekab-era-oloklirosi-2026', 'https://www.ekab.gr/files/2026/11/1.jpg'],
    ['ekab-erasmus-era-2026', 'https://www.ekab.gr/files/2026/11/3.jpg'],
    ['ifrc-mali-ekklisi-2026', 'content/enimerosi/images/ifrc-mali-ekklisi-2026.jpg']
  ]) {
    const item = post({id,image:{url,alt:'Εικόνα',caption:'Πηγή'}});
    assert.equal(createNewsFigure(item,doc),null);
    assert.equal(item.image.url,url);
    item.image.url='content/enimerosi/images/replacement.jpg';
    assert.equal(createNewsFigure(item,doc).tag,'figure');
  }
});

test('R4-43: a bad image cannot take down the reader or bypass publication checks', () => {
  const valid = { url: 'https://www.ekab.gr/img.jpg', alt: 'Εικόνα ΕΚΑΒ', caption: 'ΕΚΑΒ' };
  const good = post({ id: 'good', image: valid });
  for (const image of [null, { ...valid, alt: '' }, { ...valid, caption: '' },
    { ...valid, url: 'index.html' }, { ...valid, url: 'https://example.com/image.jpg' }]) {
    const broken = post({ id: 'broken', image });
    const data = { posts: [broken, good] };
    const view = validateFeed(data, { forDisplay: true });
    assert.deepEqual(view.errors, []);
    assert.deepEqual(view.posts.map(item => item.id), ['broken', 'good']);
    assert.equal('image' in view.posts[0], false);
    assert.deepEqual(view.posts[0].source, broken.source);
    assert.equal(view.posts[1].image, valid);
    assert.equal(broken.image, image);
    assert.equal(validateFeed(data).errors.length, 1);
    const badSource = { ...broken, source: null };
    assert.equal(validateFeed({ posts: [badSource] }, { forDisplay: true }).posts.length, 0);
  }
});

test('complete two truncated chart descriptions and respect later replacements', async () => {
  const { diagramDescription } = await import('./enimerosi-media.mjs');
  for (const [id, pattern] of [['who-score-2026', /54%.*74%.*2025/], ['ec-talzenna-prostatis-2026', /69%.*47%/]]) {
    const ending = id === 'who-score-2026' ? 'Καταγραφή 202' : 'Χωρίς εξέλιξη στα 4 έτη ';
    const item = { id, image: { url: 'content/enimerosi/images/' + id + '.png', alt: ending.padStart(160, '.') } };
    assert.match(diagramDescription(item), pattern);
    const revised = { ...item.image, alt: 'Νέα περιγραφή' };
    assert.equal(diagramDescription({ id, image: revised }), revised.alt);
    const other = { ...item.image, url: 'content/enimerosi/images/replacement.png' };
    assert.equal(diagramDescription({ id, image: other }), other.alt);
  }
});

test('news source details start closed and keep each publisher and official destination together', async()=>{
  const {newsSource} = await import('./enimerosi-display.mjs');
  const doc = {createElement: tag => ({
    tag, children: [], append(...nodes){this.children.push(...nodes)},
    setAttribute(key,value){this[key]=value}
  })};
  for (const item of feed.posts) {
    const details = newsSource(item,doc);
    assert.equal(details.tag,'details');
    assert.ok(!details.open);
    const [summary,body] = details.children;
    assert.equal(summary.tag,'summary');
    assert.ok(summary['aria-label'].includes(item.title));
    const [line,link] = body.children;
    assert.ok(line.textContent.includes(item.source.name));
    if(item.source.date)assert.ok(line.textContent.includes(item.source.date));
    assert.equal(link.href,item.source.url);
    assert.equal(link.rel,'noopener noreferrer');
    assert.equal(link.textContent,'Επίσημη σελίδα');
  }
});

test('R4-45: switching layouts reopens the same dialog and preserves the focused control', async () => {
  const { setReaderLayout } = await import('./enimerosi-reader.mjs');
  const log = [];
  const back = {focus() { log.push('back'); }};
  const source = {focus() { log.push('source'); }};
  const dialog = {
    ownerDocument: { body: { classList: { toggle(name, wide) {
      assert.equal(name, 'enimerosi-reader-open');
      log.push(wide);
    } } } },
    scrollTop: 57,
    contains(node) { return node === source; },
    close() { this.open = false; this.scrollTop = 0; log.push('close'); },
    showModal() { assert.ok(!this.open); this.open = true; log.push('modal'); },
    show() { assert.ok(!this.open); this.open = true; log.push('side'); }
  };
  setReaderLayout(dialog, false, back);
  dialog.ownerDocument.activeElement = source;
  setReaderLayout(dialog, true, back);
  setReaderLayout(dialog, false, back);
  assert.deepEqual(log, [false, 'modal', 'back', 'close', true, 'side', 'source', 'close', false, 'modal', 'source']);
  assert.equal(dialog.scrollTop, 57);
});

test('R4-44: both SOS fields use the same expiry without promoting other editorial pins', async () => {
  const { isActiveSos, priorityPosts } = await import('./enimerosi-core.mjs');
  const flag = post({ id: 'flag', importance: 'sos', publishedAt: '2026-12-13' });
  const closed = post({ ...flag, id: 'closed', expiresAt: '2026-12-13T23:59:00+02:00' });
  const pin = post({ id: 'pin', pinReason: 'new-guideline', publishedAt: '2026-12-01' });
  const recent = post({ id: 'new', publishedAt: '2026-12-14T09:00:00+02:00' });
  assert.equal(isActiveSos(flag, NOW), true);
  assert.equal(isActiveSos(closed, NOW), false);
  assert.equal(isActiveSos(flag, new Date('2026-12-18T12:00:00Z')), false);
  assert.deepEqual(priorityPosts([pin, recent, closed, flag], NOW).map(p => p.id), ['flag', 'new', 'closed', 'pin']);
  assert.equal(flag.pinReason, undefined);
});

test('R4-43: a remote image must come from the article publisher', () => {
  const withRemote = (source, url) => post({
    source: {name:'Δελτίο', url:source},
    image: {url, alt:'Εικόνα δημοσίευσης', caption:'Φωτογραφία φορέα'}
  });
  const ekab = 'https://www.ekab.gr/';
  for (const [source, url] of [
    [ekab, 'https://www.who.int/sample.jpg'],
    ['https://moh.gov.gr/', 'https://eody.gov.gr/sample.jpg'],
    ['index.html', 'https://www.ekab.gr/sample.jpg']
  ]) {
    const item = withRemote(source, url);
    const data = {posts:[item]};
    assert.equal(validateFeed(data).errors.length, 1);
    const display = validateFeed(data, {forDisplay:true});
    assert.equal(display.posts.length, 1);
    assert.equal(display.posts[0].image, undefined);
    assert.equal(display.posts[0].source.url, source);
    assert.equal(item.image.url, url);
  }
  for (const item of [
    withRemote(ekab, 'https://ekab.gr/sample.jpg'),
    withRemote('https://www.who.int/news/', 'https://cdn.who.int/sample.jpg')
  ]) {
    const data = {posts:[item]};
    assert.deepEqual(validateFeed(data).errors, []);
    assert.equal(validateFeed(data, {forDisplay:true}).posts[0].image.url, item.image.url);
  }
});

test('R4-43: only the reviewed article and asset can use the credited original', async () => {
  const { cardPhoto } = await import('./enimerosi-media.mjs');
  const item = feed.posts.find(p => p.id === 'ps-neos-archigos-2026');
  const photo = cardPhoto(item);
  assert.equal(photo.url, 'https://civilprotection.gov.gr/sites/default/files/2026-12/arxhgos_0.jpg');
  assert.match(photo.caption, /Πολιτικής Προστασίας/);
  assert.ok(photo.alt);
  const variants = [
    { id: 'new-id' }, { source: { ...item.source, url: 'https://civilprotection.gov.gr/' } },
    { image: null }, { image: { ...item.image, caption: '' } },
    { image: { ...item.image, url: 'content/enimerosi/images/new-file.jpg' } },
    { image: { ...item.image, alt: ' ' } }
  ];
  for (const change of variants) assert.equal(cardPhoto({ ...item, ...change }), null);
  const other = post({ image: { url: 'https://www.ekab.gr/img.jpg', alt: 'ΕΚΑΒ', caption: 'ΕΚΑΒ' } });
  assert.equal(cardPhoto(other), null);
  assert.notEqual(photo.url, item.image.url);
});

test('R4-43: an existing study chart belongs in the summary, never in the card', async () => {
  const { cardPhoto, readerDiagram } = await import('./enimerosi-media.mjs');
  const { reviewedSummary } = await import('./enimerosi-display.mjs');
  for (const id of ['ecdc-ilara-oktovrios-2026', 'who-score-2026']) {
    const item = feed.posts.find(p => p.id === id);
    assert.equal(cardPhoto(item), null);
    assert.equal(readerDiagram(item), item.image);
    assert.equal(readerDiagram({ ...item, id: 'different' }), null);
    assert.equal(readerDiagram({ ...item, image: { ...item.image, caption: 'Φωτογραφία' } }), null);
  }
  for (const id of ['aha-asa-ich-guideline-2026', 'ilcor-costr-2026', 'ng112-2026', 'who-nipah-india-2026']) {
    const item = reviewedSummary(feed.posts.find(p => p.id === id));
    assert.equal(readerDiagram(item), null);
    assert.equal(cardPhoto(item), null);
  }
});

test('the newspaper keeps every topic in date order, including SOS, ties and deadlines', () => {
  const rows = [
    post({id:'due', deadline:'2026-12-31', publishedAt:'2026-12-20'}),
    post({id:'sos', importance:'sos', publishedAt:'2026-12-28'}),
    post({id:'z-health', topic:'Δημόσια υγεία', publishedAt:'2026-12-29'}),
    post({id:'a-jobs', topic:'Προσλήψεις / ΑΣΕΠ', publishedAt:'2026-12-29'}),
    post({id:'latest', publishedAt:'2026-12-30'})
  ];
  assert.deepEqual(frontPage(rows).map(p=>p.id), ['latest','z-health','a-jobs','sos','due']);
  assert.equal(rows[0].id,'due');
});

test('Athens deadlines change at the stated minute or at the end of a date-only day', () => {
  const timed = {deadline:'2026-12-31T14:00:00+02:00'};
  assert.match(scheduleLabel(timed,new Date('2026-12-31T11:59:59Z')), /^Λήγει σήμερα .*14:00$/);
  assert.match(scheduleLabel(timed,new Date('2026-12-31T12:00:00Z')), /έληξε .*14:00$/);
  const day = {deadline:'2027-01-21'};
  assert.equal(scheduleLabel(day,new Date('2027-01-21T21:59:59Z')), 'Λήγει σήμερα · 21 Ιανουαρίου 2027');
  assert.match(scheduleLabel(day,new Date('2027-01-21T22:00:00Z')), /έληξε/);
  assert.equal(scheduleLabel({expiresAt:'2026-12-30'}),'');
  assert.match(scheduleLabel({eventStart:'2026-12-21',eventEnd:'2026-12-22'},new Date('2026-12-23')), /Ολοκληρώθηκε .*21 .*22 /);
});

test('each timed application deadline agrees with its own published notice', () => {
  const timed = feed.posts.filter(p => p.deadline?.includes('T'));
  for (const p of timed) assert.ok(p.text.includes(p.deadline.slice(11,16)),p.id);
  assert.equal(feed.posts.find(p=>p.id==='asep-8k2026-amea-2026').deadline,'2027-01-20T14:00:00+02:00');
});
