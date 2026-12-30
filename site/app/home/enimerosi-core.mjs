/* «Ενημέρωση»: shared rules for the home feed and the Telegram announcements topic.
   One data file, one ranking, one importance filter — the two surfaces cannot drift apart. */

export const TOPICS = Object.freeze([
  'ΚΑΡΠΑ/ΑΕΑ', 'Απινίδωση', 'Πρώτες βοήθειες', 'Αναφυλαξία', 'Φάρμακα', 'Πρωτόκολλα',
  'Τραύμα', 'Παιδιατρικά / PBLS', 'Μετά την ανακοπή', 'ΣΑΕΚ μαθήματα', 'ΣΑΕΚ εργαστήρια',
  'ΣΑΕΚ εγγραφές', 'ΣΑΕΚ πρόγραμμα / εξετάσεις', 'Πρακτική άσκηση', 'Μαθητεία',
  'ΕΟΠΠΕΠ θεωρία', 'ΕΟΠΠΕΠ πρακτικά', 'ΕΟΠΠΕΠ τράπεζα θεμάτων', 'Πιστοποίηση / αποτελέσματα',
  'Αναγνώριση τίτλων', 'Ερώτηση της ημέρας', 'Μελέτη / επανάληψη', 'Εκδηλώσεις ΕΚΑΒ',
  'Ανακοινώσεις ΕΚΑΒ', 'Νέα ΕΚΑΒ', 'Προσλήψεις / ΑΣΕΠ', 'Επικουρικό προσωπικό',
  'Μεταθέσεις / αποσπάσεις', 'Βάρδιες / ωράριο', 'Μισθοδοσία / επιδόματα', 'Άδειες',
  'Στολή / μέσα προστασίας', 'Εκπαίδευση ΕΚΑΒ / ΚΕΚ', 'Νομοθεσία', 'ΦΕΚ υγείας',
  'ΒΑΕ / συνταξιοδότηση', 'Δικαιώματα διασώστη', 'Δικαιώματα ασθενή',
  'Ιατρικό απόρρητο / GDPR', 'Συναίνεση ασθενή', 'Σεμινάρια BLS/ILS/ALS',
  'Ασθενοφόρο / εξοπλισμός', 'Ασφάλεια πληρώματος', 'Επικοινωνία / ασύρματος', '166 / 112',
  'Κέντρο επιχειρήσεων', 'Διαλογή / triage', 'Υπουργείο Υγείας', 'ΕΣΥ / νοσοκομεία',
  'Κέντρα Υγείας', 'ΕΟΔΥ', 'Οδηγίες ERC', 'Οδηγίες AHA', 'Διεθνή πρότυπα διασώστη',
  'Έρευνα προνοσοκομειακή', 'Συνέδρια / ημερίδες', 'Έμφραγμα / καρδιολογικά', 'Εγκεφαλικό',
  'Αναπνευστικά επείγοντα', 'Σήψη', 'Διαβήτης', 'Επιληψία', 'Τοξικολογία / δηλητηριάσεις',
  'Τσιμπήματα / δαγκώματα', 'Μαιευτικά επείγοντα', 'Γηριατρική', 'Ψυχιατρικά επείγοντα',
  'Αεροδιακομιδές', 'Θαλάσσια διάσωση', 'Ορεινή διάσωση', 'Μαζικές απώλειες',
  'Πολιτική προστασία', 'Σεισμός / πλημμύρα / πυρκαγιά', 'Καύσωνας / ψύχος',
  'Τροχαία / πρόληψη', 'Αθλητικοί τραυματισμοί', 'Ναυαγοσωστική', 'Τηλεϊατρική',
  'Drones / ΑΕΑ παντού', 'Τεχνολογία ασθενοφόρου', 'Οδήγηση ασθενοφόρου', 'Εργονομία / μέση',
  'Ψυχική υγεία πληρώματος', 'Εθελοντισμός', 'Αιμοδοσία', 'Δωρεά οργάνων', 'Δημόσια υγεία',
  'Επιδημίες / λοιμώξεις', 'Κοινότητα / ομάδα Telegram'
]);

export const KINDS = Object.freeze([
  'news', 'event', 'protocol', 'drug', 'question', 'lesson', 'announcement', 'diagram'
]);

export const PIN_REASONS = Object.freeze([
  'ekab-proclamation', 'new-guideline', 'event-7-days', 'deadline', 'sos'
]);

/* Official sources only for external posts. Internal app pages are relative .html links. */
export const OFFICIAL_DOMAINS = Object.freeze([
  'ekab.gr', 'eoppep.gr', 'moh.gov.gr', 'eody.gov.gr', 'eof.gr', 'asep.gr', 'gov.gr',
  'minedu.gov.gr', 'erc.edu', 'heart.org', 'ilcor.org', 'who.int', 'eusem.org',
  'www.gov.uk', 'collegeofparamedics.co.uk', 'naemt.org', 'itls.org', 'resus.org.uk', 'ifrc.org', 'ecdc.europa.eu', 'ema.europa.eu',
  'ec.europa.eu', 'et.gr', 'europa.rs', 'civilprotection.gr','civilprotection.gov.gr', '112.gov.gr', 'fireservice.gr', 'aade.gr', 'grnet.gr', 'redcross.gr', 'ungeneva.org', 'fsa.gr', 'pamehellas.gr'
]);

const DAY = 86400000;
const ID_RE = /^[a-z0-9][a-z0-9-]{2,79}$/;
const INTERNAL_RE = /^[a-z0-9][a-z0-9-]*\.html(?:#[a-z0-9][a-z0-9-]*)?$/i;
/* Same-site copies of official press images whose hosts block hotlinking;
   the card keeps its official source link and photo credit. */
const LOCAL_IMAGE_RE = /^content\/enimerosi\/images\/[a-z0-9][a-z0-9-]*\.(?:jpg|png|webp)$/;

export const parseDate = value => {
  if (typeof value !== 'string' || !value) return null;
  const date = new Date(value.length === 10 ? value + 'T12:00:00+02:00' : value);
  return Number.isNaN(date.getTime()) ? null : date;
};

function allowedUrl(value) {
  if (typeof value !== 'string' || !value || value.length > 600) return false;
  if (INTERNAL_RE.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && OFFICIAL_DOMAINS.some(domain =>
      url.hostname === domain || url.hostname.endsWith('.' + domain));
  } catch { return false; }
}

const textOk = (value, min, max) =>
  typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;

// A trusted domain alone does not establish that a photo belongs to this post.
// Keep the editorial review of the specific photo and its credit separate.
function samePublisher(url, source) {
  if (!allowedUrl(url) || INTERNAL_RE.test(url) || INTERNAL_RE.test(source)) return false;
  const image = new URL(url);
  const publisher = new URL(source);
  if (image.username || image.password || image.port || publisher.username || publisher.password || publisher.port) return false;
  const host = image.hostname.replace(/^www\./, '');
  const origin = publisher.hostname.replace(/^www\./, '');
  return host === origin || (host === 'cdn.who.int' && origin === 'who.int');
}

function validImage(image, source) {
  return typeof image?.url === 'string' &&
    (LOCAL_IMAGE_RE.test(image.url) || samePublisher(image.url, source)) &&
    textOk(image.alt, 4, 160) && textOk(image.caption, 2, 120);
}

// Keep publishing and notifications strict. Only the reader can omit a broken image.
export function validateFeed(data, { forDisplay = false } = {}) {
  const errors = [];
  if (!data || typeof data !== 'object' || !Array.isArray(data.posts)) {
    return { posts: [], errors: ['feed: posts array is missing'] };
  }
  if (data.topics !== undefined &&
      JSON.stringify(data.topics) !== JSON.stringify(TOPICS)) {
    errors.push('feed: topics must be the exact list of 89 topics');
  }
  const seen = new Set();
  const posts = [];
  for (const post of data.posts) {
    const id = post && typeof post.id === 'string' ? post.id : '(missing id)';
    const fail = message => errors.push(id + ': ' + message);
    if (!post || typeof post !== 'object') { fail('not an object'); continue; }
    if (!ID_RE.test(post.id || '')) { fail('invalid id'); continue; }
    if (seen.has(post.id)) { fail('duplicate id'); continue; }
    seen.add(post.id);
    if (!TOPICS.includes(post.topic)) { fail('topic is not one of the 89'); continue; }
    if (!KINDS.includes(post.kind)) { fail('invalid kind'); continue; }
    if (!textOk(post.title, 4, 110)) { fail('invalid title'); continue; }
    if (!textOk(post.text, 20, 340)) { fail('invalid text'); continue; }
    if (!parseDate(post.publishedAt)) { fail('invalid publishedAt'); continue; }
    if (!post.source || !textOk(post.source.name, 2, 60) || !allowedUrl(post.source.url)) {
      fail('source must be an official https page or an app page'); continue;
    }
    if (!post.action || post.action.label !== 'Πάμε' || !allowedUrl(post.action.url)) {
      fail('action must be «Πάμε» to an official or app page'); continue;
    }
    if (post.detail !== undefined &&
        (!post.detail || !textOk(post.detail.label, 2, 42) || !textOk(post.detail.value, 2, 90))) {
      fail('detail label/value is invalid'); continue;
    }
    const omitImage = post.image !== undefined && !validImage(post.image, post.source.url);
    if (omitImage && !forDisplay) {
      fail('image needs a local copy or matching official publisher, alt and caption'); continue;
    }
    if (!['normal', 'high', 'sos'].includes(post.importance || 'normal')) {
      fail('invalid importance'); continue;
    }
    if (post.pinReason !== undefined && !PIN_REASONS.includes(post.pinReason)) {
      fail('invalid pinReason'); continue;
    }
    let badDate = false;
    for (const field of ['eventStart', 'eventEnd', 'deadline', 'expiresAt']) {
      if (post[field] !== undefined && !parseDate(post[field])) badDate = true;
    }
    if (badDate) { fail('invalid optional date'); continue; }
    if (post.telegram !== undefined && typeof post.telegram !== 'boolean') {
      fail('telegram must be boolean'); continue;
    }
    if (omitImage) {
      const card = { ...post };
      delete card.image;
      posts.push(card);
    } else posts.push(post);
  }
  return { posts, errors };
}

const ageDays = (post, now) => (now - parseDate(post.publishedAt)) / DAY;
const untilDays = (value, now) => value ? (parseDate(value) - now) / DAY : null;

/** Automatic pinning, only for the five agreed reasons, and it expires on its own. */
export function isPinned(post, now = new Date()) {
  if (!post.pinReason) return false;
  if (post.expiresAt && parseDate(post.expiresAt) < now) return false;
  const age = ageDays(post, now);
  if (age < -1) return false;
  switch (post.pinReason) {
    case 'sos': return age <= 3;
    case 'deadline': {
      const left = untilDays(post.deadline, now);
      return left !== null && left >= -1 && left <= 7;
    }
    case 'event-7-days': {
      const start = untilDays(post.eventStart, now);
      const end = untilDays(post.eventEnd || post.eventStart, now);
      return start !== null && start <= 7 && end !== null && end >= -1;
    }
    case 'ekab-proclamation': {
      const left = untilDays(post.deadline, now);
      return age <= 14 && (left === null || left >= -1);
    }
    case 'new-guideline': return age <= 30;
    default: return false;
  }
}

const PIN_ORDER = { sos: 0, deadline: 1, 'event-7-days': 2, 'ekab-proclamation': 3, 'new-guideline': 4 };

const likeScore = entry => {
  if (typeof entry === 'number') return Math.max(0, entry);
  if (entry && typeof entry === 'object') {
    const score = Number(entry.score ?? entry.count ?? 0);
    return Number.isFinite(score) ? Math.max(0, score) : 0;
  }
  return 0;
};

/**
 * R4-44: one order for everyone. First everything pinned (SOS, deadline, event, proclamation, new guideline), then the
 * rest from newest to oldest. Hearts are kept as a signal but never change the order. `likesById` is accepted so
 * existing callers keep working.
 */
// eslint-disable-next-line no-unused-vars
export function rankPosts(posts, likesById = {}, now = new Date(), { prioritizePins = true } = {}) {
  const byNewest = (a, b) => parseDate(b.publishedAt) - parseDate(a.publishedAt) || a.id.localeCompare(b.id);
  if (!prioritizePins) return [...posts].sort(byNewest);
  const pinned = posts.filter(post => isPinned(post, now))
    .sort((a, b) => PIN_ORDER[a.pinReason] - PIN_ORDER[b.pinReason] || byNewest(a, b));
  const pinnedIds = new Set(pinned.map(post => post.id));
  return [...pinned, ...posts.filter(post => !pinnedIds.has(post.id)).sort(byNewest)];
}

/**
 * R4-41: the home preview shows only news that concern paramedics or their studies. Topics about hiring, pay,
 * pensions, hospitals and the like stay on the full «Ενημέρωση» page. The full page is never filtered.
 */
export const HOME_HIDDEN_TOPICS = new Set([
  'Προσλήψεις / ΑΣΕΠ', 'Μισθοδοσία / επιδόματα', 'ΒΑΕ / συνταξιοδότηση', 'ΕΣΥ / νοσοκομεία', 'ΦΕΚ υγείας',
  'Δικαιώματα ασθενή', 'Αθλητικοί τραυματισμοί', 'Δημόσια υγεία', 'Συνέδρια / ημερίδες'
]);
export const forHome = (posts) => posts.filter(post => !HOME_HIDDEN_TOPICS.has(post.topic));

/** «Λήγει σε 3 ημέρες» for a post with a deadline still ahead, else ''. */
export function deadlineLabel(post, now = new Date()) {
  if (!post.deadline || (post.expiresAt && parseDate(post.expiresAt) < now)) return '';
  const day = value => Date.parse(athensDateKey(value) + 'T00:00:00Z');
  const left = Math.round((day(parseDate(post.deadline)) - day(now)) / DAY);
  if (!Number.isFinite(left) || left < 0) return '';
  return left === 0 ? 'Λήγει σήμερα' : left === 1 ? 'Λήγει αύριο' : `Λήγει σε ${left} ημέρες`;
}

// Public feed only. Editorial pins and notification routing remain independent.
export function isActiveSos(post, now = new Date()) {
  if (post.importance !== 'sos' && post.pinReason !== 'sos') return false;
  return isPinned({ ...post, pinReason: 'sos' }, now);
}

export function priorityPosts(posts, now = new Date()) {
  const newest = rankPosts(posts, {}, now, { prioritizePins: false });
  const urgent = [], deadlines = [], rest = [];
  for (const post of newest) {
    if (isActiveSos(post, now)) urgent.push(post);
    else if (deadlineLabel(post, now) && (!post.expiresAt || parseDate(post.expiresAt) >= now)) deadlines.push(post);
    else rest.push(post);
  }
  deadlines.sort((a,b) => parseDate(a.deadline) - parseDate(b.deadline));
  return [...urgent, ...deadlines, ...rest];
}

// Keep alerts first. Give each desk its newest recent story before repeating publishers.
export function frontPage(posts, now = new Date()) {
  const ordered = priorityPosts(posts, now);
  const picked = new Set();
  const recent = [];
  for (const post of ordered) {
    if (isActiveSos(post, now) || (deadlineLabel(post, now) && parseDate(post.deadline) - now <= 2 * DAY)) picked.add(post);
    else if ((!post.expiresAt || parseDate(post.expiresAt) >= now) && (!post.deadline || deadlineLabel(post, now)) && ageDays(post, now) <= 30 && ageDays(post, now) >= 0) recent.push(post);
  }
  recent.sort((a, b) => parseDate(b.publishedAt) - parseDate(a.publishedAt));
  if (recent.length) picked.add(recent[0]);
  for (const desk of [
    /ΕΟΠΠΕΠ|ΣΑΕΚ|Πιστοποίηση/,
    /ΕΚΑΒ|Paramedics|NAEMT|Απινίδωση|προνοσοκομειακή/,
    /Δημόσια υγεία|ΕΟΔΥ|ECDC|ΠΟΥ|Υπουργείο Υγείας/,
    /Οδηγίες|Πρωτόκολλα|ILCOR|ERC|AHA|Resuscitation Council/,
    /ΑΣΕΠ|Προσλήψεις|προσωπικό/
  ]) {
    const matches = post => desk.test(post.topic + ' ' + post.source.name);
    if ([...picked].some(matches)) continue;
    const story = recent.find(matches);
    if (story) picked.add(story);
  }
  const sources = new Set([...picked].map(p => p.source.name));
  for (const post of recent) {
    if (picked.size >= 10) break;
    if (sources.has(post.source.name)) continue;
    picked.add(post);
    sources.add(post.source.name);
  }
  return [...picked, ...ordered.filter(post => !picked.has(post))];
}

export function relativeTime(value, now = new Date()) {
  const date = parseDate(value);
  if (!date) return '';
  const minutes = Math.floor((now - date) / 60000);
  if (minutes < 60) return minutes <= 1 ? 'μόλις τώρα' : 'πριν ' + minutes + ' λεπτά';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? 'πριν 1 ώρα' : 'πριν ' + hours + ' ώρες';
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? 'πριν 1 ημέρα' : 'πριν ' + days + ' ημέρες';
  return date.toLocaleDateString('el-GR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function athensDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const get = type => parts.find(part => part.type === type).value;
  return get('year') + '-' + get('month') + '-' + get('day');
}

export const isStaleForTelegram = (post, now) => {
  if (post.expiresAt && parseDate(post.expiresAt) < now) return true;
  if (post.eventEnd && parseDate(post.eventEnd) < now) return true;
  if (!post.eventEnd && post.eventStart && parseDate(post.eventStart) < now - DAY) return true;
  if (post.deadline && parseDate(post.deadline) < now - DAY) return true;
  const ongoing = (post.eventEnd && parseDate(post.eventEnd) >= now) ||
    (post.deadline && parseDate(post.deadline) >= now);
  return !ongoing && ageDays(post, now) > 21;
};

/**
 * Strict Telegram eligibility filter: only posts explicitly marked important
 * and never already sent. How many may go out, and when, is decided by the
 * shared decongestion queue in tools/telegram/notify.mjs, not here.
 */
export function telegramCandidates(posts, state = {}, now = new Date(), limit = 6) {
  const sent = state && typeof state.sent === 'object' && state.sent ? state.sent : {};
  const today = athensDateKey(now);
  const sentToday = Object.values(sent)
    .filter(entry => entry && entry.sentAt && athensDateKey(new Date(entry.sentAt)) === today)
    .length;
  const room = Math.max(0, Math.min(limit, 20) - sentToday);
  if (!room) return [];
  const urgentAt = post => parseDate(post.deadline || post.eventStart || post.expiresAt || post.publishedAt);
  return posts
    .filter(post => post.telegram === true &&
      (post.importance === 'high' || post.importance === 'sos' || post.pinReason) &&
      !sent[post.id] && ageDays(post, now) >= -1 && (limit > 6 || !isStaleForTelegram(post, now)))
    .sort((a, b) =>
      (b.importance === 'sos') - (a.importance === 'sos') ||
      urgentAt(a) - urgentAt(b) ||
      parseDate(b.publishedAt) - parseDate(a.publishedAt) ||
      a.id.localeCompare(b.id))
    .slice(0, room);
}

export const SITE_URL = 'https://6d9757cmp5-creator.github.io/diasostiki-spoudi/';
export const absoluteUrl = value =>
  INTERNAL_RE.test(value) ? SITE_URL + value : value;

/** Same post, Telegram shape: label, title, short text, detail, source, «Πάμε». */
const escHtml = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const KIND_EMOJI = { event: '🚑', news: '📰', protocol: '📋', announcement: '📣', drug: '💊', question: '❓', lesson: '🎓', diagram: '🫀' };
/* Κάρτα feed στο Telegram: ετικέτα, τίτλος, κείμενο, λεπτομέρεια, πηγή με όνομα.
   Κανένα γυμνό link στο κείμενο· το «Πάμε» είναι κουμπί και η φωτογραφία έρχεται
   από την προεπισκόπηση της πηγής πάνω από το κείμενο. */
export function telegramText(post) {
  const text = escHtml(post.text).replaceAll('{source}',
    `<a href="${escHtml(absoluteUrl(post.source.url))}">${escHtml(post.source.name)}</a>`);
  return [
    `${KIND_EMOJI[post.kind] || '📰'} <b>${escHtml(post.topic)}</b>`,
    '',
    `<b>${escHtml(post.title)}</b>`,
    '',
    text,
    '',
    ...(post.detail ? [`<blockquote>${escHtml(post.detail.label)}: ${escHtml(post.detail.value)}</blockquote>`] : []),
    `Πηγή: <a href="${escHtml(absoluteUrl(post.source.url))}">${escHtml(post.source.name)}</a>`
  ].join('\n').slice(0, 4096);
}
/* Six screen groups: every one of the 89 topics belongs to exactly one group.
   The feed filter chips, the mobile menu and the Telegram digest all read this
   single mapping, so the surfaces can never disagree about a topic. */
export const TOPIC_GROUPS = Object.freeze([
  { id: 'study', label: 'Σπουδή & εξετάσεις', topics: ['ΣΑΕΚ μαθήματα', 'ΣΑΕΚ εργαστήρια', 'ΣΑΕΚ εγγραφές', 'ΣΑΕΚ πρόγραμμα / εξετάσεις', 'Πρακτική άσκηση', 'Μαθητεία', 'ΕΟΠΠΕΠ θεωρία', 'ΕΟΠΠΕΠ πρακτικά', 'ΕΟΠΠΕΠ τράπεζα θεμάτων', 'Πιστοποίηση / αποτελέσματα', 'Αναγνώριση τίτλων', 'Ερώτηση της ημέρας', 'Μελέτη / επανάληψη', 'Εκπαίδευση ΕΚΑΒ / ΚΕΚ', 'Σεμινάρια BLS/ILS/ALS', 'Συνέδρια / ημερίδες'] },
  { id: 'ekab', label: 'ΕΚΑΒ & δουλειά', topics: ['Εκδηλώσεις ΕΚΑΒ', 'Ανακοινώσεις ΕΚΑΒ', 'Νέα ΕΚΑΒ', 'Προσλήψεις / ΑΣΕΠ', 'Επικουρικό προσωπικό', 'Μεταθέσεις / αποσπάσεις', 'Βάρδιες / ωράριο', 'Μισθοδοσία / επιδόματα', 'Άδειες', 'Στολή / μέσα προστασίας', 'ΒΑΕ / συνταξιοδότηση', 'Δικαιώματα διασώστη'] },
  { id: 'clinical', label: 'Κλινικά & πρωτόκολλα', topics: ['ΚΑΡΠΑ/ΑΕΑ', 'Απινίδωση', 'Πρώτες βοήθειες', 'Αναφυλαξία', 'Φάρμακα', 'Πρωτόκολλα', 'Τραύμα', 'Παιδιατρικά / PBLS', 'Μετά την ανακοπή', 'Οδηγίες ERC', 'Οδηγίες AHA', 'Διεθνή πρότυπα διασώστη', 'Έμφραγμα / καρδιολογικά', 'Εγκεφαλικό', 'Αναπνευστικά επείγοντα', 'Σήψη', 'Διαβήτης', 'Επιληψία', 'Τοξικολογία / δηλητηριάσεις', 'Τσιμπήματα / δαγκώματα', 'Μαιευτικά επείγοντα', 'Γηριατρική', 'Ψυχιατρικά επείγοντα'] },
  { id: 'law', label: 'Νόμος & φορείς', topics: ['Νομοθεσία', 'ΦΕΚ υγείας', 'Δικαιώματα ασθενή', 'Ιατρικό απόρρητο / GDPR', 'Συναίνεση ασθενή', '166 / 112', 'Κέντρο επιχειρήσεων', 'Διαλογή / triage', 'Υπουργείο Υγείας', 'ΕΣΥ / νοσοκομεία', 'Κέντρα Υγείας', 'ΕΟΔΥ'] },
  { id: 'safety', label: 'Ασφάλεια & διάσωση', topics: ['Ασθενοφόρο / εξοπλισμός', 'Ασφάλεια πληρώματος', 'Επικοινωνία / ασύρματος', 'Αεροδιακομιδές', 'Θαλάσσια διάσωση', 'Ορεινή διάσωση', 'Μαζικές απώλειες', 'Πολιτική προστασία', 'Σεισμός / πλημμύρα / πυρκαγιά', 'Καύσωνας / ψύχος', 'Τροχαία / πρόληψη', 'Αθλητικοί τραυματισμοί', 'Ναυαγοσωστική', 'Οδήγηση ασθενοφόρου', 'Εργονομία / μέση', 'Ψυχική υγεία πληρώματος'] },
  { id: 'community', label: 'Κοινότητα & τεχνολογία', topics: ['Έρευνα προνοσοκομειακή', 'Τηλεϊατρική', 'Drones / ΑΕΑ παντού', 'Τεχνολογία ασθενοφόρου', 'Εθελοντισμός', 'Αιμοδοσία', 'Δωρεά οργάνων', 'Δημόσια υγεία', 'Επιδημίες / λοιμώξεις', 'Κοινότητα / ομάδα Telegram'] },
]);

export function topicGroup(topic) {
  return TOPIC_GROUPS.find((group) => group.topics.includes(topic)) || null;
}

/* A topic may override the kind icon on the left of the card; everything else
   keeps the kind icon, so the card always shows exactly one icon. */
export const TOPIC_ICONS = Object.freeze({
  'ΚΑΡΠΑ/ΑΕΑ': 'heart', 'Απινίδωση': 'zap', 'Φάρμακα': 'drug', 'Τραύμα': 'bandage',
  'Παιδιατρικά / PBLS': 'baby', 'ΣΑΕΚ μαθήματα': 'book', 'ΕΟΠΠΕΠ τράπεζα θεμάτων': 'target',
  'Προσλήψεις / ΑΣΕΠ': 'briefcase', 'Νομοθεσία': 'scale', 'ΦΕΚ υγείας': 'scale',
  '166 / 112': 'phone', 'Ασθενοφόρο / εξοπλισμός': 'ambulance', 'Οδήγηση ασθενοφόρου': 'ambulance',
  'Αεροδιακομιδές': 'plane', 'Θαλάσσια διάσωση': 'waves', 'Ναυαγοσωστική': 'waves',
  'Ορεινή διάσωση': 'mountain', 'Σεισμός / πλημμύρα / πυρκαγιά': 'flame',
  'Καύσωνας / ψύχος': 'sun', 'Τροχαία / πρόληψη': 'car', 'Τηλεϊατρική': 'phone',
  'Drones / ΑΕΑ παντού': 'drone', 'Αιμοδοσία': 'droplet', 'Δωρεά οργάνων': 'heart',
  'Επιδημίες / λοιμώξεις': 'virus',
});

export function iconForPost(post) {
  return TOPIC_ICONS[post?.topic] || post?.kind || 'news';
}

/* Accent- and case-insensitive Greek search over the whole card. */
export function normalizeText(value) {
  return String(value || '').toLocaleLowerCase('el').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ');
}

export function filterPosts(posts, { group = 'all', query = '' } = {}) {
  const wanted = group && group !== 'all' ? TOPIC_GROUPS.find((item) => item.id === group) : null;
  const needle = normalizeText(query).trim();
  return (Array.isArray(posts) ? posts : []).filter((post) => {
    if (wanted && !wanted.topics.includes(post.topic)) return false;
    if (!needle) return true;
    const haystack = normalizeText([post.topic, post.title, post.text, post.detail, post.source?.name].join(' '));
    return needle.split(/\s+/).every((word) => haystack.includes(word));
  });
}
/* Live sections for the narrow right column (desktop) and the full feed
   menu (phone): Τώρα = pinned or event posts dated today in Athens,
   Σημαντικά = pinned, Επόμενα = future-dated, soonest first. The feed
   itself keeps every old post; sections only point into it. */
export function athensDay(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function liveSections(posts, now = new Date()) {
  const list = Array.isArray(posts) ? posts : [];
  const today = athensDay(now);
  const nowMs = now.getTime();
  return {
    now: list.filter((post) => athensDay(post.publishedAt) === today && (isPinned(post, now) || post.kind === 'event')),
    important: list.filter((post) => isPinned(post, now)),
    upcoming: list.filter((post) => Date.parse(post.publishedAt) > nowMs)
      .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt)),
  };
}

/* WMO weather codes (Open-Meteo) in plain Greek for the personal card. */
export function weatherLabel(code) {
  if (code === 0) return 'Αίθριος';
  if (code === 1 || code === 2) return 'Λίγα σύννεφα';
  if (code === 3) return 'Συννεφιά';
  if (code === 45 || code === 48) return 'Ομίχλη';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Ψιχάλα';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Βροχή';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Χιόνι';
  if ([95, 96, 99].includes(code)) return 'Καταιγίδα';
  return 'Καιρός';
}
/* Telegram digest (final plan, step 3): important posts go immediately
   (telegramCandidates); everything else marked for Telegram waits for the
   next summary at 10:00 or 21:30 Athens time (two a day). Same card format,
   Important posts repeat once under «Έκτακτα» (state.sent digest key). */
export const DIGEST_SLOTS = Object.freeze(['10:00', '21:30']);

export function digestSlot(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value);
  const minutes = hour * 60 + minute;
  for (const slot of DIGEST_SLOTS) {
    const [slotHour, slotMinute] = slot.split(':').map(Number);
    const diff = minutes - (slotHour * 60 + slotMinute);
    // GitHub schedule runs often start late (15/12/2026 the 21:30 run had not
    // appeared 36 minutes after the slot). A 90-minute window still sends that
    // slot once: enimerosi-state.json records the sent slot, so the second DST
    // cron an hour later (or a retry after a network failure) cannot repeat it.
    if (diff >= 0 && diff < 90) return slot;
  }
  return null;
}

export function digestSelection(feed, state, now = new Date(), limit = 6) {
  const check = validateFeed(feed);
  if (check.errors.length) throw new Error(check.errors.join('; '));
  const sent = state?.sent && typeof state.sent === 'object' ? state.sent : {};
  const importantIds = new Set(telegramCandidates(feed.posts, { sent: {} }, now).map((post) => post.id));
  return feed.posts
    .filter((post) => post.telegram === true && (!sent[post.id] || (importantIds.has(post.id) && !sent[post.id].digest)))
    .filter((post) => {
      const ageDays = (now - Date.parse(post.publishedAt)) / 86400000;
      return (ageDays >= -1 && ageDays <= 21) || isOngoing(post, now);
    })
    .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt))
    .slice(0, limit);
}

export function digestText(posts, slot = '') {
  const lines = [`🗞 <b>Ροή Διασωστική Σπουδή — σύνοψη${slot ? ` ${slot}` : ''}</b>`];
  const urgent = posts.filter((post) => post.importance === 'sos' || post.importance === 'high'); if (urgent.length) { lines.push('', '<b>🚨 Έκτακτα</b>'); for (const post of urgent) lines.push('', telegramText(post)); } for (const group of TOPIC_GROUPS) {
    const items = posts.filter((post) => group.topics.includes(post.topic) && !urgent.includes(post));
    if (!items.length) continue;
    lines.push('', `<b>${group.label.replaceAll('&', '&amp;')}</b>`);
    for (const post of items) lines.push('', telegramText(post));
  }
  const rest = posts.filter((post) => !topicGroup(post.topic) && !urgent.includes(post));
  for (const post of rest) lines.push('', telegramText(post));
  return lines.join('\n').slice(0, 4096);
}
