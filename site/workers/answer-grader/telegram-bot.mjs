/* The few commands the bot answers in the Διασωστική Σπουδή Telegram group: /site, /quiz, /help. Registered once
   in Telegram's own command menu (node tools/telegram/post.mjs commands --dry-run, then without --dry-run),
   answered here. The reply text is fixed and hand-written — nothing here generates content, same rule as
   site/tools/telegram/post.mjs.

   Also handles new_chat_members: sends a welcome message to new users.

   Kept apart from src/index.js so the command → reply mapping can be tested without a network call: see
   telegram-bot.test.mjs. The Worker's fetch handler wires this into the /telegram-bot webhook path. */

export const SITE = 'https://6d9757cmp5-creator.github.io/diasostiki-spoudi/';
/* Direct-link Mini App: opens the app inside Telegram, in whatever chat the person is already in. */
export const APP_LINK = 'https://t.me/ekab_spoudi_bot/app';

const CONTACTS = 'Επικοινωνία · diasostikii+info@gmail.com\nΥποστήριξη · diasostikii+support@gmail.com';

export const REPLIES = Object.freeze({
  start: '👋 Καλώς ήρθες στην Διασωστική Σπουδή!\n\nΕίμαστε η ομάδα μελέτης για σπουδαστές ΣΑΕΚ ΕΚΑΒ και υποψηφίους ΕΟΠΠΕΠ: θεωρία, εξάσκηση, φαρμακολογία, νομοθεσία και παρακολούθηση προόδου.\n\n📱 Η εφαρμογή: https://6d9757cmp5-creator.github.io/diasostiki-spoudi/\n\nΒασικές εντολές:\n/app — η εφαρμογή μέσα στο Telegram\n/quiz — εξάσκηση με κουίζ\n/exams — ημερομηνίες εξετάσεων\n/help — όλες οι εντολές και τα θέματα της ομάδας\n\n' + CONTACTS,
  site: `Βέβαια! Άνοιξέ την εδώ, μέσα στο Telegram: ${APP_LINK}\nΉ στο πρόγραμμα περιήγησης: ${SITE}\nΈχει ερωτήσεις ΣΑΕΚ και εξάσκηση. Είναι δωρεάν, χωρίς διαφημίσεις.`,
  quiz: `Ωραία ιδέα. Μπορείς να εξασκηθείς εδώ: ${SITE}practice.html\nΥπάρχουν κουίζ και προσομοιώσεις ΕΟΠΠΕΠ.`,
  help: 'Τα βασικά, για να βρίσκεις γρήγορα ό,τι θες:\n' +
    '📣 Ανακοινώσεις: νέα και η συμβουλή της εβδομάδας\n' +
    '🧠 Ερώτηση της ημέρας: το κουίζ του απογεύματος\n' +
    '💬 Απορίες: ρώτα ό,τι δεν κατάλαβες\n' +
    '📅 Εξετάσεις / Πρακτικές: ημερομηνίες και ωράρια\n' +
    '🏠 Γενικά: γνωριμίες και ομάδες μελέτης\n\n' +
    'Εντολές:\n' +
    '/app η εφαρμογή μέσα στο Telegram\n' +
    '/site η εφαρμογή στο πρόγραμμα περιήγησης\n' +
    '/quiz εξάσκηση\n' +
    '/oros και μια λέξη: μετάφραση ιατρικού όρου\n' +
    '/exams ημερομηνίες εξετάσεων\n' +
    '/ask πώς γράφεις μια απορία\n' +
    '/lathos content, answer, technical ή suggestion: δομημένη αναφορά\n' + '/nea σύνοψη ημέρας από τη Ροή\n' + '/ektakta έκτακτα και προκηρύξεις από τη Ροή\n' + '/thema και μια λέξη: αναζήτηση στη Ροή\n\n' + CONTACTS,
  exams: 'Οι ημερομηνίες εξετάσεων ΕΟΠΠΕΠ ανακοινώνονται από τον επίσημο φορέα. Θα τις βρεις στις Εξετάσεις / Πρακτικές, όταν επιβεβαιωθούν.',
  app: `Η εφαρμογή ανοίγει εδώ μέσα, χωρίς να φύγεις από το Telegram: ${APP_LINK}\nΌ,τι έχει και η σελίδα: μαθήματα, εξάσκηση ΕΟΠΠΕΠ, λεξικό όρων.`,
  ask: 'Για να πάρεις γρήγορη απάντηση, γράψε στις Απορίες:\n' +
    '1. Τι ακριβώς δεν κατάλαβες\n' +
    '2. Ποιο κεφάλαιο ή ποια ερώτηση είναι\n' +
    '3. Τι έχεις ήδη σκεφτεί\n\n' +
    'Μην στέλνεις προσωπικά δεδομένα ή κωδικούς.',
});

/** The reply text for a Telegram text message, or null for anything this bot does not answer: no text,
    text that is not one of the three fixed commands, or a command addressed (with @name) to another bot
    in the same group. Pass the sender's numeric user_id for /myid (DM only). */
export function commandReply(text, userId) {
  const match = /^\/([a-z_]+)(?:@(\w+))?$/i.exec(String(text || '').trim());
  if (!match) return null;
  if (match[2] && match[2].toLowerCase() !== 'ekab_spoudi_bot') return null;
  const cmd = match[1].toLowerCase();
  if (cmd === 'myid') return userId ? `Το Telegram user ID σου είναι: ${userId}` : null;
  return REPLIES[cmd] || null;
}

/** The term asked for with /oros (or /όρος), or null when the message is not that command. An empty
    argument still returns '' so the bot can explain how to use it, rather than ignoring the student. */
export function termQuery(text) {
  const match = /^\/(oros|όρος)(?:@(\w+))?(?:\s+([\s\S]{1,80}))?$/iu.exec(String(text || '').trim());
  if (!match) return null;
  if (match[2] && match[2].toLowerCase() !== 'ekab_spoudi_bot') return null;
  return (match[3] || '').trim();
}

/* /lathos (or /λάθος): a student reports a mistake in the material or the app, without leaving Telegram.
   The Worker files it in the same private reports repository as the app's «Αναφορά λάθους» button, so
   every report is in one place. Before filing, it compares the words with recent reports: a report that
   says the same thing is added to the existing one instead of opening a second. Nothing about the sender
   (name, username, id) is written into the report. */
export const REPORT_MIN = 10;
export const REPORT_MAX = 1500;
export const REPORT_SIMILAR = 0.6;

/** The report text after /lathos, '' when the command came alone, or null when the message is not it. */
export function reportQuery(text) {
  const message = String(text || '').trim();
  const match = /^\/(?:lathos|λάθος|λαθος)(?:@(\w+))?(?=\s|$)/iu.exec(message);
  if (!match) return null;
  if (match[1] && match[1].toLowerCase() !== 'ekab_spoudi_bot') return null;
  return message.slice(match[0].length).trim().slice(0, REPORT_MAX);
}

const REPORT_STOP = new Set(['και', 'του', 'της', 'των', 'τον', 'την', 'στο', 'στη', 'στην', 'στον', 'στα', 'στις', 'στους',
  'απο', 'για', 'με', 'σε', 'να', 'δεν', 'μια', 'ενα', 'ενας', 'που', 'οτι', 'ειναι', 'εχει', 'λεει', 'γραφει', 'the', 'and']);

/** The key words of a report, for comparing reports: no accents, case, punctuation or small words.
    Numbers are kept whole (question, chapter); other words by their first six letters, so «κεφαλαίου»
    and «κεφάλαιο» count as the same word. */
export function reportWords(text) {
  const words = foldTerm(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  return [...new Set(words.filter(w => /^\d+$/.test(w) || (w.length > 2 && !REPORT_STOP.has(w))).map(w => /^\d+$/.test(w) ? w : w.slice(0, 6)))];
}

/** How alike two reports are, from 0 to 1 (shared words over all words). Reports about different numbers
    (another question or chapter) are never the same. */
export function reportSimilarity(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  const numbers = set => [...set].filter(w => /^\d+$/.test(w)).sort((x, y) => x.localeCompare(y)).join(',');
  if (numbers(A) && numbers(B) && numbers(A) !== numbers(B)) return 0;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared++;
  return shared / (A.size + B.size - shared);
}

/** The earlier report that says the same thing, or null. */
export function findSimilarReport(recent, words) {
  if (!Array.isArray(recent)) return null;
  return recent.find(r => r && Array.isArray(r.words) && reportSimilarity(r.words, words) >= REPORT_SIMILAR) || null;
}

export const REPORT_REPLIES = Object.freeze({
  usage: 'Χρησιμοποίησε /lathos content, /lathos answer, /lathos technical ή /lathos suggestion. Προαιρετικά πρόσθεσε τη σελίδα, π.χ. /lathos content saek-course-10.html. Για λεπτομέρειες: diasostikii+support@gmail.com. Μην γράφεις προσωπικά στοιχεία στη συνομιλία.',
  short: 'Γράψε λίγα λόγια ακόμη: πού το είδες και τι θα έπρεπε να λέει.',
  filed: n => `Ευχαριστούμε! Η αναφορά καταχωρίστηκε (αρ. ${n}). Ελέγχεται με τις πηγές πριν από οποιαδήποτε διόρθωση.`,
  duplicate: n => `Ευχαριστούμε! Το ίδιο το έχει ήδη αναφέρει κάποιος (αρ. ${n}). Προσθέσαμε και τη δική σου αναφορά εκεί.`,
  limit: 'Έστειλες πολλές αναφορές σήμερα. Δοκίμασε αύριο.',
  unavailable: 'Οι αναφορές δεν είναι διαθέσιμες αυτή τη στιγμή. Δοκίμασε αργότερα.',
  failed: 'Δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.',
});

/** The sendMessage body for a Telegram update, or null when there is nothing to answer: no message, no
    matching command, or a message Telegram marks as itself coming from a bot (never answer a bot). */
export const GROUP_ANONYMOUS_BOT_ID = 1087968824;

export function replyPayload(update) {
  const message = update && update.message;
  if (!message) return null;
  // Telegram marks a message sent in the group's anonymous-admin mode as coming from a bot
  // (GroupAnonymousBot). Those are people's commands, so they are answered. Other bots are not.
  const sender = message.from;
  if (sender && sender.is_bot && sender.id !== GROUP_ANONYMOUS_BOT_ID) return null;
  const userId = message.from && message.from.id;
  const text = commandReply(message.text, userId);
  if (!text) return null;
  const payload = { chat_id: message.chat.id, text, reply_to_message_id: message.message_id };
  if (message.is_topic_message && message.message_thread_id) payload.message_thread_id = message.message_thread_id;
  return privately(payload, message);
}

/* Ephemeral answers (Bot API 10.2). In a group the answer to a command goes only to the person who asked:
   nobody else sees it, so many people can ask at once without the topic filling up. Telegram gives no
   message id for it that others could reply to, so the answer carries no reply_to_message_id. Outside a
   group there is nothing to hide, and an anonymous admin is not a user Telegram can deliver to, so both
   get the ordinary public answer. */
export function ephemeralReceiver(message) {
  const chat = message && message.chat;
  if (!chat || chat.type === 'private') return null;
  const from = message.from;
  if (!from || !from.id || from.id === GROUP_ANONYMOUS_BOT_ID) return null;
  return from.id;
}

/** The same payload, addressed privately when the chat allows it. */
export function privately(payload, message) {
  if (!payload) return payload;
  const receiver = ephemeralReceiver(message);
  if (!receiver) return payload;
  const { reply_to_message_id: _dropped, ...rest } = payload;
  return { ...rest, ephemeral_message_parameters: { receiver_user_id: receiver } };
}

/** True for a payload Telegram will deliver to one person only. */
export function isPrivateAnswer(payload) {
  return Boolean(payload && payload.ephemeral_message_parameters);
}

/** The sendMessage body for a new_chat_members service message, or null for anything else.
    Greets human newcomers by first name; skips bots joining the group. */
export function welcomePayload(update) {
  const message = update && update.message;
  if (!message || !Array.isArray(message.new_chat_members)) return null;
  const humans = message.new_chat_members.filter(m => !m.is_bot);
  if (!humans.length) return null;
  const plural = humans.length > 1;
  const names = humans.map(u => u.first_name).join(', ');
  const text =
    `Καλώς ήρθ${plural ? 'ατε' : 'ες'}, ${names}! 😊\n\n` +
    `Χαίρομαι που μπήκες. Εδώ διαβάζουμε μαζί για τις εξετάσεις ΣΑΕΚ και ΕΟΠΠΕΠ. ` +
    `Ρώτα ό,τι θες, σε όποιο topic ταιριάζει.\n\n` +
    `Η εφαρμογή είναι εδώ: ${SITE}\n` +
    `Για να δεις τα topics, γράψε /help.`;
  const payload = { chat_id: message.chat.id, text };
  if (message.is_topic_message && message.message_thread_id) payload.message_thread_id = message.message_thread_id;
  return payload;
}

/* Moderation, kept to the rules of the group that a bot can judge from the text alone (rule 3 of the
   group's rules: no ads and no unrelated links). A match is deleted and counted per person. The first
   offence gets a short warning, the second a 10-minute mute, the third and later a 24-hour mute. The bot
   never bans. A person who is muted can be unmuted by an admin at any time. */
const WORD = (words) => new RegExp('(?<!\\p{L})(?:' + words.join('|') + ')(?!\\p{L})', 'iu');

export const SPAM_PATTERNS = Object.freeze([
  /(?:^|[\s/])t\.me\/\+/i,                 // invite link to another Telegram group
  /t\.me\/joinchat\//i,
  /telegram\.me\/\+/i,
  /(?:^|[\s/.])(?:bit\.ly|tinyurl\.com|cutt\.ly|rebrand\.ly)\//i, // link shorteners, common in spam
  WORD(['casino', 'καζίνο', 'online casino', 'bet365', '1xbet', 'στοίχημα', 'στοιχηματ\\p{L}*', 'ποντάρ\\p{L}*',
    'crypto', 'κρυπτονόμισμ\\p{L}*', 'bitcoin', 'usdt', 'forex', 'airdrop', 'free spins', 'δωρεάν spins',
    'work from home', 'δάνειο χωρίς', 'γρήγορο δάνειο', 'εύκολα χρήματα', 'γρήγορα χρήματα', 'δωρεάν iphone',
    'δωρεάν premium', 'κέρδη χωρίς', 'κέρδος χωρίς', 'γίνε πλούσιος', 'porn', 'πορνό']),
]);

/** The deleteMessage body for a message that breaks the group's rules, or null for anything else. */
export function moderationAction(update) {
  const message = update && update.message;
  if (!message || typeof message.text !== 'string') return null;
  const sender = message.from;
  // Bots and the group's anonymous-admin sender are never moderated: they are the group's own posts.
  if (sender && sender.is_bot) return null;
  if (!SPAM_PATTERNS.some(re => re.test(message.text))) return null;
  return { chat_id: message.chat.id, message_id: message.message_id, user_id: sender && sender.id };
}

/** What happens on the nth offence (1 = first): a warning, then a 10-minute mute, then a 24-hour mute. */
export function penaltyFor(strikes) {
  if (strikes <= 1) return { kind: 'warn' };
  if (strikes === 2) return { kind: 'mute', seconds: 600 };
  // More than 366 days from now, Telegram keeps the member muted until an admin unmutes them.
  return { kind: 'mute', seconds: 400 * 86400 };
}

export const WARNING = 'Το μήνυμα αφαιρέθηκε, γιατί έχει διαφήμιση ή άσχετο link. Οι κανόνες της ομάδας ισχύουν για όλους. Την επόμενη φορά θα σιγαστείς για λίγο.';

/** The deleteMessage body for a command typed in the group (/site, /help, ...), once the bot has answered it,
    so the group shows the answer and not the command. Null in a private chat or for anything else. */
export function commandToTidy(update) {
  const message = update && update.message;
  if (!message || !message.chat || message.chat.type === 'private') return null;
  if (!message.from || message.from.is_bot) return null;
  // A report is removed too: the answer goes to the student only, and the group stays clean.
  if (!commandReply(message.text, message.from.id) && reportQuery(message.text) === null) return null;
  // An ephemeral command was never shown to the group and carries no real message id, so there is
  // nothing to tidy away: asking Telegram to delete message 0 would only fail.
  if (!message.message_id || message.ephemeral_message_id) return null;
  return { chat_id: message.chat.id, message_id: message.message_id };
}

/* Term lookup. The lexicon is English→Greek, so a student can ask either way: the English term they met
   in a book, or the Greek one they want the English for. Accents and case are ignored, because nobody
   types a medical term with the right tonos on a phone. */
export const TERM_LIMIT = 6;

/** Strips accents and case so "Υπόταση", "υποταση" and "ΥΠΟΤΑΣΗ" all match. */
export function foldTerm(text) {
  return String(text ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Looks a term up both ways. Exact matches come first, then terms that start with it, then the rest. */
export function findTerms(items, query, limit = TERM_LIMIT) {
  const q = foldTerm(query);
  if (q.length < 2 || !Array.isArray(items)) return [];
  const score = entry => {
    const all = [entry.en, ...(Array.isArray(entry.el) ? entry.el : [entry.el])].filter(Boolean).map(foldTerm);
    if (all.includes(q)) return 0;
    if (all.some(t => t.startsWith(q))) return 1;
    if (all.some(t => t.includes(q))) return 2;
    return 3;
  };
  return items
    .map(entry => ({ entry, rank: score(entry) }))
    .filter(x => x.rank < 3)
    .sort((a, b) => a.rank - b.rank || a.entry.en.localeCompare(b.entry.en))
    .slice(0, limit)
    .map(x => x.entry);
}

/** What the bot says back. It never guesses a translation the lexicon does not have. */
export function termReply(items, query) {
  if (foldTerm(query).length < 2) return 'Γράψε τον όρο μετά την εντολή, π.χ. /oros υπόταση';
  const found = findTerms(items, query);
  if (!found.length) return `Δεν βρήκα τον όρο «${query}» στο λεξικό της εφαρμογής. Δοκίμασε άλλη γραφή ή τον αγγλικό όρο.`;
  const lines = found.map(e => `• ${e.en} — ${(Array.isArray(e.el) ? e.el : [e.el]).join(', ')}`);
  return `Όροι για «${query}»:\n${lines.join('\n')}\n\nΑπό το λεξικό της εφαρμογής. Δεν είναι κλινική οδηγία.`;
}

/* Inline mode: a student types @ekab_spoudi_bot and a word in any chat, picks a term, and only then is
   anything posted. Nothing reaches a group unless the student chooses it, so no chat is filled up. */
export const INLINE_CACHE_SECONDS = 300;

/** The answerInlineQuery results for a term search, or the help entry when nothing was typed yet. */
export function inlineResults(items, query, limit = TERM_LIMIT) {
  const asked = String(query ?? '').trim();
  if (foldTerm(asked).length < 2) return [{
    type: 'article',
    id: 'how',
    title: 'Γράψε μια ιατρική λέξη',
    description: 'Ελληνικά ή αγγλικά, π.χ. επιδημία ή epidemic.',
    input_message_content: { message_text: 'Γράψε @ekab_spoudi_bot και μια ιατρική λέξη για τη μετάφρασή της.' },
  }];
  const found = findTerms(items, asked, limit);
  if (!found.length) return [{
    type: 'article',
    id: 'none',
    title: `Δεν βρέθηκε «${asked}»`,
    description: 'Δοκίμασε άλλη γραφή ή τον αγγλικό όρο.',
    input_message_content: { message_text: `Ο όρος «${asked}» δεν είναι στο λεξικό της Διασωστική Σπουδή.` },
  }];
  return found.map((entry, i) => {
    const greek = (Array.isArray(entry.el) ? entry.el : [entry.el]).filter(Boolean).join(', ');
    return {
      type: 'article',
      id: String(i) + '-' + entry.en.slice(0, 48),
      title: `${entry.en} — ${greek}`.slice(0, 120),
      description: 'Από το λεξικό της Διασωστική Σπουδή',
      input_message_content: { message_text: `${entry.en} — ${greek}\n\nΑπό το λεξικό της Διασωστική Σπουδή. Δεν είναι κλινική οδηγία.` },
    };
  });
}
/* Feed commands: /nea, /ektakta, /thema read the same posts.json the site publishes. */export const FEED_URL = `${SITE}content/enimerosi/posts.json`;
export const FEED_LIMIT = 5;

/** The feed command in a message, or null. /thema keeps its word; the other two take no argument. */
export function feedQuery(text) {
  const m = /^\/(nea|ektakta|thema)(?:@([a-z0-9_]+))?(?:\s+([\s\S]{1,80}))?$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  if (m[2] && m[2].toLowerCase() !== 'ekab_spoudi_bot') return null;
  const arg = String(m[3] ?? '').trim();
  if (m[1].toLowerCase() !== 'thema' && arg) return null;
  return { cmd: m[1].toLowerCase(), arg };
}
function feedDay(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function feedLine(post) {
  const day = feedDay(post.publishedAt);
  const head = `• ${String(post.title ?? '').trim()}${day ? ` (${day})` : ''}`;
  const topic = String(post.topic ?? '').trim();
  const source = String((post.source && post.source.name) || post.source || '').trim();
  const url = String(post.sourceUrl || (post.source && post.source.url) || '').trim();
  return [head, topic ? `  ${topic}` : '', source ? `  Πηγή: ${source}` : '', url ? `  ${url}` : ''].filter(Boolean).join('\n');
}

function isUrgent(post) {
  const topic = foldTerm(post.topic);
  return post.importance === 'sos' || post.pinReason === 'sos' || post.pinReason === 'ekab-proclamation' || post.pinReason === 'deadline' || topic.includes('προσληψ') || topic.includes('ασεπ') || topic.includes('επικουρικ');
}
/** What /nea, /ektakta and /thema answer from the feed posts, newest first. */
export function feedReply(posts, query, now = new Date()) {
  const list = (Array.isArray(posts) ? posts : []).filter((p) => p && p.title).slice().sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  const footer = `\n\nΌλη η Ροή: ${SITE}`;
  if (query.cmd === 'thema') {
    const word = foldTerm(query.arg);
    if (word.length < 2) return 'Γράψε μια λέξη μετά την εντολή, π.χ. /thema ΚΑΡΠΑ';
    const found = list.filter((p) => foldTerm([p.title, p.topic, p.kind, p.source && p.source.name, p.text].filter(Boolean).join(' ')).includes(word)).slice(0, FEED_LIMIT);
    if (!found.length) return `Δεν βρήκα στη Ροή κάτι για «${query.arg}». Δοκίμασε άλλη λέξη ή δες τα νέα με /nea.`;
    return `Στη Ροή για «${query.arg}»:\n\n${found.map(feedLine).join('\n\n')}${footer}`;
  }
  if (query.cmd === 'ektakta') {
    const urgent = list.filter(isUrgent).slice(0, FEED_LIMIT);
    if (!urgent.length) return `Δεν υπάρχουν έκτακτα ή προκηρύξεις στη Ροή αυτή τη στιγμή. Για τη σύνοψη της ημέρας γράψε /nea.${footer}`;
    return `Έκτακτα και προκηρύξεις από τη Ροή:\n\n${urgent.map(feedLine).join('\n\n')}${footer}`;
  }
  const today = feedDay(now);
  let day = today;
  let todays = list.filter((p) => feedDay(p.publishedAt) === today);
  if (!todays.length && list.length) {
    day = feedDay(list[0].publishedAt);
    todays = list.filter((p) => feedDay(p.publishedAt) === day);
  }
  if (!todays.length) return `Δεν υπάρχουν νέα στη Ροή αυτή τη στιγμή.${footer}`;
  const label = day === today ? `Σύνοψη ημέρας (${day})` : `Σύνοψη ημέρας: σήμερα (${today}) δεν μπήκε νέο, αυτά είναι της τελευταίας ημέρας στη Ροή (${day})`;
  return `${label}:\n\n${todays.slice(0, FEED_LIMIT).map(feedLine).join('\n\n')}${footer}`;
}
