import { persistLocalNotify, sendTelegramOnce } from './notify-persistence.mjs';
/* Posts to the Διασωστική Σπουδή Telegram group, a forum with topics (topics.json has their numbers).

   What goes where:
   - release  A new hand-written "announce" in version.json, or else the new lines of "notes" as a short
              list of small changes: the Ανακοινώσεις topic.
   - content  A watched content file grew: one line with the number measured in the file, Ανακοινώσεις.
   - tip      Monday: the tip of the week from tips.json, Καθημερινή Πρόκληση.
   - enimerosi Important «Ενημέρωση» posts only (content/enimerosi/posts.json). Release, content and
              enimerosi runs only enqueue into the shared decongestion queue (notify.mjs): at most
              3 notifications a day across Ανακοινώσεις and Ενημέρωση, in the 11:30/15:00/20:30
              Athens slots. The notify mode sends at most one queued item per slot.
   - quiz     Every day: one game from the ΣΑΕΚ self-check bank, Καθημερινή Πρόκληση.
   - check    Says what the setup still lacks: token, group, topics, admin rights.

   Two deliberate limits (project-standards.md, sections 4 and 10):
   - Nothing here writes educational content. Tips are written and reviewed by hand, quiz questions come
     from the existing ΣΑΕΚ bank that the app already uses, the notes and announce are written by hand.
   - Every number that goes out is counted in the data at the moment of sending, never retyped.

   The token lives only in the environment, TELEGRAM_BOT_TOKEN, with the channel in TELEGRAM_CHANNEL
   (@ekab_spoudi). Without them this exits 0 and posts nothing.

   Run:
     node tools/telegram/post.mjs release --dry-run
     node tools/telegram/post.mjs quiz --dry-run
     node tools/telegram/post.mjs check
*/
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { trustedExecutable } from '../ci/trusted-executables.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateFeed, telegramText, absoluteUrl, isStaleForTelegram } from '../../app/home/enimerosi-core.mjs';
import { createHash } from 'node:crypto';
import { validNotifyState, enqueueItem, planNotify, reserveItem, completeSend, dropItem, athensDayKey, addDays, NOTIFY_TRANSITION_DAY } from './notify.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE = 'https://6d9757cmp5-creator.github.io/diasostiki-spoudi/';
export const LIMITS = Object.freeze({ text: 4096, question: 300, option: 100, explanation: 200 });

/** The ISO week number, so the tip rotates once a week without storing any state. */
export function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - start) / 86400000 + 1) / 7);
}

/** Days since 1970 in UTC, so the quiz moves on once a day without storing any state. */
export const dayNumber = (date = new Date()) => Math.floor(date.getTime() / 86400000);

const noteLines = j => String((j && j.notes) || '').split(/\\n|\n/).map(l => l.trim()).filter(Boolean);

/* A big change reaches the channel only when a person wrote it in "announce". It goes out once, on the
   push that changes it, so a version bump alone never repeats it. */
export function announceText(now, before) {
  const text = String((now && now.announce) || '').trim();
  if (!text) return '';
  if (before && String(before.announce || '').trim() === text) return '';
  return `Νέο στο Διασωστική Σπουδή\n\n${text}`.slice(0, LIMITS.text);
}

/* The small changes of one push: the notes lines that are new, without the version number and cut to
   their first sentence, so the comment reads like a list and not like a changelog. */
export function changesText(now, before) {
  if (!before) return '';
  const old = new Set(noteLines(before));
  const lines = noteLines(now)
    .filter(l => !old.has(l))
    .map(l => l.replace(/^\d+(\.\d+)+\s*[—–-]\s*/, ''))
    .map(l => { const m = l.match(/^.*?[.;·](?=\s|$)/); return (m ? m[0] : l).replace(/[.;·]$/, '').trim(); })
    .filter(Boolean);
  if (!lines.length) return '';
  return `Μικρές αλλαγές:\n${lines.map(l => `- ${l}`).join('\n')}`.slice(0, LIMITS.text);
}

export function tipText(tips, week = isoWeek()) {
  if (!Array.isArray(tips) || !tips.length) return '';
  const tip = tips[week % tips.length];
  const source = tip.source ? `\n\nΠηγή: ${tip.source}` : '';
  return `${tip.title}\n\n${tip.text}${source}`.slice(0, LIMITS.text);
}

/** «Ενημέρωση» posts eligible for the shared Telegram queue: validated data,
 * strict importance filter, never already sent, not stale, and not pre-transition
 * backlog. A post published before the transition day still queues when it has a
 * live deadline or event on/after that day, or when it was published within three
 * days before it and entered the feed promptly (feed updated within four days of
 * publication, checked on/after the transition day). The queue gate in
 * notify.mjs decides how many may go out, and when. */
export function enimerosiEligible(data, state = {}, now = new Date()) {
  const { posts, errors } = validateFeed(data);
  if (errors.length) throw new Error('enimerosi posts.json is invalid: ' + errors.join('; '));
  const sent = state && typeof state.sent === 'object' && state.sent ? state.sent : {};
  // Real deadlines first: a post without a deadline or event date sorts after
  // dated ones instead of jumping ahead on its publication date.
  const urgentAt = post => {
    const dated = post.deadline || post.eventStart || post.expiresAt;
    return dated ? Date.parse(dated) : Number.POSITIVE_INFINITY;
  };
  const feedDay = athensDayKey(data.updatedAt || '');
  const passesTransition = post => {
    if (athensDayKey(now) < NOTIFY_TRANSITION_DAY) return false;
    const day = athensDayKey(post.publishedAt);
    if (day >= NOTIFY_TRANSITION_DAY) return true;
    const live = athensDayKey(post.deadline || post.eventEnd || post.eventStart || '');
    if (live && live >= NOTIFY_TRANSITION_DAY) return true;
    return day >= addDays(NOTIFY_TRANSITION_DAY, -3) &&
      feedDay >= NOTIFY_TRANSITION_DAY && feedDay <= addDays(day, 4);
  };
  return posts
    .filter(post => post.telegram === true &&
      (post.importance === 'high' || post.importance === 'sos' || post.pinReason) &&
      !sent[post.id] && !isStaleForTelegram(post, now) &&
      passesTransition(post))
    .sort((a, b) =>
      (b.importance === 'sos') - (a.importance === 'sos') ||
      urgentAt(a) - urgentAt(b) ||
      Date.parse(b.publishedAt) - Date.parse(a.publishedAt) ||
      a.id.localeCompare(b.id));
}
export const enimerosiSelection = enimerosiEligible;
export { telegramText as enimerosiText };

/* The quiz pool: ΣΑΕΚ self-checks whose answer and three wrong options fit Telegram's limits. A question
   that does not fit is left out, never shortened, because a cut medical sentence can change its meaning. */
export function quizPool(bank, mcq) {
  return (bank.items || [])
    .filter(i => Array.isArray(mcq[i.id]) && mcq[i.id].length >= 2)
    .filter(i => i.question.length <= LIMITS.question && i.answer.length <= LIMITS.option)
    .filter(i => mcq[i.id].every(o => o.length <= LIMITS.option))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** One question per day, its options in an order that changes with the day but is the same on rerun. */
export function quizOfDay(pool, day = dayNumber()) {
  if (!pool.length) return null;
  const item = pool[day % pool.length];
  const options = [item.answer, ...item.wrong];
  const order = options.map((_, i) => i).sort((a, b) => ((a * 7 + day) % 11) - ((b * 7 + day) % 11));
  const explanation = `${item.course}, κεφάλαιο ${item.chapter}: ${item.chapterTitle}`;
  return {
    id: item.id,
    question: item.question,
    options: order.map(i => options[i]),
    correct: order.indexOf(0),
    explanation: explanation.length <= LIMITS.explanation
      ? explanation : explanation.slice(0, explanation.lastIndexOf(' ', LIMITS.explanation - 2)) + '…',
    href: SITE + String(item.href || '').replace(/^\.?\//, ''),
    difficulty: item.difficulty,
  };
}

/* The pool is sorted by id (quizPool), so a question's place in it is stable from one day to the next —
   a real, measured position, never invented, that gives the quiz a sense of how much of the bank a
   student has already met. */
export function quizMeta(pool, item) {
  const position = pool.findIndex(i => i.id === item.id) + 1;
  return { position, total: pool.length };
}

/* Same bank, a different everyday day-to-day item than the poll, so a question never shows up twice on the
   same day in two guises. A flashcard is read, not answered: the question, then the real answer behind a
   spoiler, for a quick self-check instead of a multiple-choice tap. */
/** The chapters that have a photo Telegram can actually show. SVG drawings are left out: sendPhoto
    does not render them. Keyed "courseId-chapter", the way image-review-2026.json places them. */
export function photoChapters(review) {
  const assets = review?.assets || {}, placements = review?.placements || {};
  const shows = key => /^[\w.-]+\.(jpe?g|png|webp)$/i.test(assets[key]?.filename || '');
  const out = {};
  for (const [chapter, keys] of Object.entries(placements)) {
    const first = (keys || []).find(shows);
    if (first) out[chapter] = first;
  }
  return out;
}

/** One question a day from a chapter that has a photo. The credit line is the image's own, never invented:
    these are other people's pictures and their licence asks for it. */
export function photoQuizOfDay(pool, review, day = dayNumber()) {
  const chapters = photoChapters(review);
  const assets = review?.assets || {};
  const withPhoto = pool.filter(i => chapters[`${i.courseId}-${String(i.chapter).padStart(2, '0')}`]);
  if (!withPhoto.length) return null;
  const quiz = quizOfDay(withPhoto, day);
  if (!quiz) return null;
  const item = withPhoto[day % withPhoto.length];
  const asset = assets[chapters[`${item.courseId}-${String(item.chapter).padStart(2, '0')}`]];
  const credit = [asset.author, asset.license].filter(Boolean).join(' · ');
  return {
    ...quiz,
    photo: SITE + 'assets/education/' + asset.filename,
    caption: [asset.title, asset.caption, credit && `Εικόνα: ${credit}`].filter(Boolean).join('\n').slice(0, 1024),
  };
}

export function flashcardOfDay(pool, day = dayNumber()) {
  if (!pool.length) return null;
  const item = pool[(day + Math.ceil(pool.length / 2)) % pool.length];
  const explanation = `${item.course}, κεφάλαιο ${item.chapter}: ${item.chapterTitle}`;
  return {
    id: item.id,
    question: item.question,
    answer: item.answer,
    explanation: explanation.length <= LIMITS.explanation
      ? explanation : explanation.slice(0, explanation.lastIndexOf(' ', LIMITS.explanation - 2)) + '…',
    href: SITE + String(item.href || '').replace(/^\.?\//, ''),
    difficulty: item.difficulty,
  };
}

/* A small, fixed, hand-written set of openings for the daily post — rotated by the day number, the same
   stateless device as the weekly tip. Plain Greek, no emoji, no capitals: the project's own rule for
   anything sent to the channel. */
const DAY_INTROS = Object.freeze([
  'Ερώτηση της ημέρας',
  'Δοκίμασε τις γνώσεις σου',
  'Μια ερώτηση πριν συνεχίσεις',
  'Λίγη εξάσκηση ακόμα',
  'Θυμάσαι αυτό;',
]);
export const introOfDay = (day = dayNumber()) => DAY_INTROS[((day % DAY_INTROS.length) + DAY_INTROS.length) % DAY_INTROS.length];

const DIFFICULTY_LABEL = Object.freeze({ 1: 'εύκολο', 2: 'μέτριο', 3: 'δύσκολο' });

/* The question with a rotating opening and its real, measured place in the bank in front of it — a label
   that comes from the data, never a guess. Falls back to the bare question if the decoration would not
   fit Telegram's limit, so the medical text itself is never the part that gets cut. */
export function decoratedQuestion(q, meta, day = dayNumber()) {
  return labelledQuestion(introOfDay(day), q, meta);
}

/* Same header shape as decoratedQuestion, but for a game with its own fixed, named opening instead of the
   rotating quiz intro — so a student can tell which game a message is before reading the question. */
export function labelledQuestion(label, q, meta) {
  const diff = DIFFICULTY_LABEL[q.difficulty] || '';
  const head = `${label} — ερώτηση ${meta.position} από ${meta.total}${diff ? `, επίπεδο ${diff}` : ''}`;
  const full = `${head}\n\n${q.question}`;
  return full.length <= LIMITS.question ? full : q.question;
}

const TRUE_FALSE_LABEL = 'Σωστό ή λάθος, γρήγορα';
const MISTAKE_LABEL = 'Βρες το λάθος';
const PHOTO_LABEL = 'Η εικόνα της ημέρας';

/* A faster, two-option tap: the same vetted answer and one of the same vetted wrong options the full quiz
   already uses, never a rewritten statement — just fewer options, picked a different day than the quiz or
   flashcard touch this item, so nothing repeats in another guise on the same day. */
export function trueFalseOfDay(pool, day = dayNumber()) {
  if (!pool.length) return null;
  const item = pool[(day + 1) % pool.length];
  const wrong = item.wrong[day % item.wrong.length];
  const atFirst = day % 2 === 0;
  const explanation = `${item.course}, κεφάλαιο ${item.chapter}: ${item.chapterTitle}`;
  return {
    id: item.id,
    question: item.question,
    options: atFirst ? [item.answer, wrong] : [wrong, item.answer],
    correct: atFirst ? 0 : 1,
    explanation: explanation.length <= LIMITS.explanation
      ? explanation : explanation.slice(0, explanation.lastIndexOf(' ', LIMITS.explanation - 2)) + '…',
    href: SITE + String(item.href || '').replace(/^\.?\//, ''),
    difficulty: item.difficulty,
  };
}

/* The same four options the full quiz uses, but the question flips: which one is NOT right. The option
   marked "correct" here is one of the quiz's own vetted wrong answers, so the explanation names the real
   answer in full — nothing new is written, the quiz's own distractor is just the one being picked out. */
export function mistakeOfDay(pool, day = dayNumber()) {
  if (!pool.length) return null;
  const item = pool[(day + 2) % pool.length];
  const options = [item.answer, ...item.wrong];
  const order = options.map((_, i) => i).sort((a, b) => ((a * 5 + day) % 11) - ((b * 5 + day) % 11));
  const pickedWrongAt = 1 + (day % item.wrong.length); // index into options[]; 0 is the real answer, so this always lands on a wrong one
  const base = `Η σωστή απάντηση είναι: ${item.answer.replace(/[.·]$/, '')}. ${item.course}, κεφάλαιο ${item.chapter}: ${item.chapterTitle}`;
  return {
    id: item.id,
    question: item.question,
    options: order.map(i => options[i]),
    correct: order.indexOf(pickedWrongAt),
    explanation: base.length <= LIMITS.explanation
      ? base : base.slice(0, base.lastIndexOf(' ', LIMITS.explanation - 2)) + '…',
    href: SITE + String(item.href || '').replace(/^\.?\//, ''),
    difficulty: item.difficulty,
  };
}

const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** An error's message, safe to drop into a log line: no newlines a forged API response could use to fake extra log entries. */
const logSafe = e => String(e?.message ?? e).replace(/[\r\n]+/g, ' ');

/** The flashcard as an HTML message: question, then the real answer behind a tap-to-reveal spoiler. */
export function flashcardText(f, meta, day = dayNumber()) {
  const head = escapeHtml(decoratedQuestion(f, meta, day));
  return `${head}\n\n<tg-spoiler>${escapeHtml(f.answer)}</tg-spoiler>\n\n<i>${escapeHtml(f.explanation)}</i>`;
}

/** Weekly quiz participation summary for the Sunday post. Only days with at least one vote are included. */
export function weeklyRankingText(stats) {
  if (!Array.isArray(stats) || !stats.length) return '';
  const DAY_GR = ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'];
  const lines = stats.map(s => {
    const label = s.kind === 'mistake' ? 'βρήκε το λάθος' : 'σωστά';
    return `${DAY_GR[new Date(s.day * 86400000).getUTCDay()]}: ${s.total} ${s.total === 1 ? 'άτομο' : 'άτομα'}, ${s.pct}% ${label}`;
  });
  const totalVotes = stats.reduce((acc, s) => acc + s.total, 0);
  const avgPct = Math.round(stats.reduce((acc, s) => acc + s.pct, 0) / stats.length);
  return `📊 Κατάταξη εβδομάδας\n\n${lines.join('\n')}\n\nΣύνολο: ${totalVotes} ${totalVotes === 1 ? 'ψήφος' : 'ψήφοι'}, μέσος όρος ${avgPct}%\n\n#κουίζ@ekab_spoudi`.slice(0, 4096);
}

/* Yesterday's quiz poll, closed and read back: Telegram hands back the real vote counts, counted at the
   moment it closes, never estimated here. Nothing is said when nobody voted — a 0% line would read as a
   verdict on the question, not on the turnout. */
export function statsText(poll, q, kind = 'quiz') {
  const total = poll && poll.total_voter_count;
  if (!total || !Array.isArray(poll.options) || !poll.options[q.correct]) return '';
  const correct = poll.options[q.correct].voter_count || 0;
  const pct = Math.round((correct / total) * 100);
  const label = kind === 'mistake' ? 'βρήκε το λάθος' : 'σωστά';
  return `Χθες απάντησαν ${total} ${total === 1 ? 'άτομο' : 'άτομα'}, ${pct}% ${label}.`;
}

/** The declared counting rule for one watched file: a list's length, or the length of one key. */
export function countIn(json, how) {
  if (how === 'length') return Array.isArray(json) ? json.length : 0;
  const part = json && json[how];
  return Array.isArray(part) ? part.length : 0;
}

/* The file as it was at a commit: null when it genuinely did not exist, undefined when it could not be
   read. An unreadable file once produced "Προστέθηκαν 314 ερωτήσεις" for a file that had not changed,
   so a count that cannot be proved is not published. */
function historicalJson(ref, file) {
  const git = args => execFileSync(trustedExecutable('git'), args, {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
  });
  let commit;
  try { commit = git(['rev-parse', '--verify', ref + '^{commit}']).trim(); } catch { return undefined; }
  for (const path of ['site/' + file, file]) {
    let entry;
    try { entry = git(['ls-tree', '--full-tree', commit, '--', path]); } catch { return undefined; }
    if (!entry) continue;
    try { return JSON.parse(git(['show', commit + ':' + path])); } catch { return undefined; }
  }
  return null;
}
const previous = file => historicalJson('HEAD~1', file);

/** One line per watched file that grew, with the number measured in the file, never retyped. */
export function contentText(watch, read = f => JSON.parse(readFileSync(join(ROOT, f), 'utf8')), was = previous) {
  const lines = [];
  for (const item of watch.items || []) {
    let now;
    try { now = countIn(read(item.file), item.count); } catch { continue; }
    const before = was(item.file);
    if (before === undefined) continue;
    const then = before === null ? 0 : countIn(before, item.count);
    if (now <= then) continue;
    const added = now - then;
    lines.push(`${added === 1 ? 'Προστέθηκε' : 'Προστέθηκαν'} ${added} ${added === 1 ? item.one : item.many}` +
      `, σύνολο ${now}.${item.href ? ' ' + item.href : ''}`);
  }
  if (!lines.length) return '';
  return `Νέο στο Διασωστική Σπουδή\n\n${lines.join('\n')}`.slice(0, LIMITS.text);
}

const openButton = (text, url) => ({ inline_keyboard: [[{ text, url }]] });
/* Direct-link Mini App. A t.me/<bot>/<app> link opens the app inside Telegram, in the chat the person is
   already in, so the group gets the app too — an inline web_app button would not, because Telegram allows
   those only in a private chat with the bot. */
export const APP_LINK = 'https://t.me/ekab_spoudi_bot/app';
const withApp = (text, url) => ({ inline_keyboard: [[{ text, url }], [{ text: 'Άνοιξε την εφαρμογή', url: APP_LINK }]] });

/* The bot's command menu, hand-written and fixed: nothing here is generated. The actual reply text lives
   next to the Worker that answers it (site/workers/answer-grader/telegram-bot.mjs), so the two are kept in
   sync by hand — the command names and descriptions here must mean the same thing as the replies there. */
/* is_ephemeral (Bot API 10.2): η εντολή φτάνει μόνο στο bot και δεν τη βλέπουν τα υπόλοιπα μέλη, και η
   απάντηση πάει μόνο σε όποιον ρώτησε. Έτσι μια ομάδα με πολλά άτομα δεν γεμίζει με εντολές και
   απαντήσεις. Όλες οι εντολές μας απαντούν στον ίδιο τον χρήστη, καμία δεν αφορά την παρέα. */
/* Κάθε σκοπός που μπορεί να σκεπάσει την προεπιλεγμένη λίστα εντολών. */
export const NARROWER_SCOPES = chat => [
  { type: 'all_private_chats' },
  { type: 'all_group_chats' },
  { type: 'all_chat_administrators' },
  ...(chat ? [{ type: 'chat', chat_id: chat }, { type: 'chat_administrators', chat_id: chat }] : []),
];

/* Οι σκοποί στους οποίους γράφουμε την ίδια λίστα, ώστε κάθε συσκευή να ειδοποιηθεί και να ανανεώσει. */
export const SCOPES_TO_SET = chat => [
  undefined,
  { type: 'all_private_chats' },
  { type: 'all_group_chats' },
  { type: 'all_chat_administrators' },
  ...(chat ? [{ type: 'chat', chat_id: chat }, { type: 'chat_administrators', chat_id: chat }] : []),
];

/* Το Telegram κρατά λίστα εντολών και ανά γλώσσα συσκευής. Μια παλιά ελληνική λίστα κερδίζει σε κάθε
   ελληνικό κινητό, όσο σωστή κι αν είναι η γενική: έτσι φαίνονταν μόνο /site /quiz /help. Καθαρίζουμε
   κάθε γλώσσα που μπορεί να έχει μείνει, ώστε να ισχύει παντού μία λίστα. */
export const LANGUAGES_TO_CLEAR = Object.freeze(['el', 'en', 'gr', 'de', 'fr', 'es', 'it', 'ru']);
/* Οι γλώσσες στις οποίες γράφουμε ρητά την ίδια λίστα εντολών. Δεν αρκεί να καθαρίσουμε μια παλιά ελληνική ή αγγλική λίστα: την ξαναγράφουμε με τις ίδιες 10 εντολές, ώστε καμία λίστα γλώσσας ή σκοπού να μη σκεπάζει αυτό που βλέπει ένα απλό μέλος όταν γράφει «/». */
export const LANGUAGES_TO_SET = Object.freeze(['el', 'en']);

/** Κάθε συνδυασμός σκοπού και γλώσσας που γράφεται και ελέγχεται: η γενική λίστα χωρίς γλώσσα και η ίδια λίστα σε el και en, για κάθε σκοπό — default, ιδιωτικές, ομάδες, διαχειριστές, τη συγκεκριμένη ομάδα και τους διαχειριστές της. */
export function listsToSet(chat) {
  const out = [];
  for (const scope of SCOPES_TO_SET(chat)) {
    out.push(scope ? { scope } : {});
    for (const language_code of LANGUAGES_TO_SET) out.push({ ...(scope ? { scope } : {}), language_code });
  }
  return out;
}

/** Όνομα σκοπού για τα logs: ο γενικός σκοπός (χωρίς scope) λέγεται default. */
export const scopeName = (scope) => scope?.type ?? 'default';

/** Κάθε συνδυασμός σκοπού και γλώσσας που πρέπει να καθαριστεί, μαζί με τον γενικό σκοπό ανά γλώσσα. */
export function listsToClear(chat) {
  const scopes = [undefined, ...NARROWER_SCOPES(chat)];
  const out = [];
  for (const scope of scopes) {
    for (const language_code of LANGUAGES_TO_CLEAR) out.push({ ...(scope ? { scope } : {}), language_code });
    if (scope) out.push({ scope });
  }
  return out;
}

export const BOT_COMMANDS = Object.freeze([
  { command: 'app', description: 'Άνοιξε την εφαρμογή μέσα στο Telegram', is_ephemeral: true },
  { command: 'oros', description: 'Μετάφραση ιατρικού όρου, π.χ. /oros υπόταση', is_ephemeral: true },
  { command: 'quiz', description: 'Παιχνίδι εξάσκησης, στην Καθημερινή Πρόκληση', is_ephemeral: true },
  { command: 'exams', description: 'Ημερομηνίες εξετάσεων, στην Ενημέρωση', is_ephemeral: true },
  { command: 'site', description: 'Η εφαρμογή στο πρόγραμμα περιήγησης', is_ephemeral: true },
  { command: 'ask', description: 'Πώς να γράψεις μια απορία', is_ephemeral: true },
  { command: 'lathos', description: 'Αναφορά λάθους, π.χ. /lathos τι είδες και πού', is_ephemeral: true },
  { command: 'help', description: 'Πώς είναι οργανωμένη η ομάδα', is_ephemeral: true },
  { command: 'myid', description: 'Το Telegram ID σου', is_ephemeral: true },
  { command: 'start', description: 'Ξεκίνα από την αρχή', is_ephemeral: true }, { command: 'nea', description: 'Σύνοψη ημέρας από τη Ροή', is_ephemeral: true }, { command: 'ektakta', description: 'Έκτακτα και προκηρύξεις από τη Ροή', is_ephemeral: true }, { command: 'thema', description: 'Αναζήτηση στη Ροή, π.χ. /thema ΚΑΡΠΑ', is_ephemeral: true },
]);

/* Telegram δεν έχει ξεχωριστή «περιγραφή» ανά υποενότητα (topic) — μόνο όνομα και εικονίδιο. Η πιο κοντινή
   πραγματική ισοδυναμία είναι ένα καρφιτσωμένο μήνυμα στην κορυφή κάθε υποενότητας, δικό της, αντί για την
   ενιαία περιγραφή της ομάδας που φαίνεται ίδια παντού. Κείμενο γραμμένο με το χέρι, ένα ανά υποενότητα. */
export const TOPIC_DESCRIPTIONS = Object.freeze({
  enimerosi: '📰 Ενημέρωση\n\nΕιδήσεις από επίσημες πηγές: ΕΚΑΒ, ΣΑΕΚ, ΕΟΠΠΕΠ, Υπουργείο Υγείας. Εδώ και οι ημερομηνίες εξετάσεων, πρακτικών και προθεσμιών — καρφιτσωμένες στην κορυφή, με αντίστροφη μέτρηση. Κάθε πληροφορία μία φορά. Γράφει μόνο η εφαρμογή.',
  announcements: '📣 Ανακοινώσεις\n\nΜόνο νέα της εφαρμογής: νέες ενότητες, εργαλεία και αλλαγές. Τίποτα άλλο εδώ. Γράφει μόνο η εφαρμογή.',
  quiz: '🎯 Καθημερινή Πρόκληση\n\nΈνα παιχνίδι κάθε μέρα από την ύλη: κουίζ, σωστό/λάθος, κάρτα με κρυμμένη απάντηση, βρες το λάθος, ερώτηση με φωτογραφία. Συμβουλή Δευτέρας, κατάταξη Κυριακής. Γράφει μόνο η εφαρμογή.',
  disputes: '🙋 Απορίες\n\nΌ,τι δεν κατάλαβες: μαθήματα ΣΑΕΚ, πρωτόκολλα, εξετάσεις ΕΟΠΠΕΠ, πρακτικές δεξιότητες, ή κάτι δεν δουλεύει στην εφαρμογή. Εκπαιδευτικό υλικό, δεν αντικαθιστά τα επίσημα πρωτόκολλα του ΕΚΑΒ.',
  general: '💬 Γενικά\n\nΓνωριμίες και ομάδες μελέτης. Για ομάδα στην περιοχή σου γράψε με ετικέτα περιφέρειας: #Αττική #Θεσσαλονίκη #Κρήτη #Πάτρα #Λάρισα #Ιωάννινα #Καβάλα #Αλεξανδρούπολη #Λαμία #Τρίπολη #Μυτιλήνη #Ρόδος. Πάτα την ετικέτα και βλέπεις όλους της περιοχής.',
});

/* ---------- Telegram ---------- */

function api(token) {
  return async (method, body = {}, singleAttempt = false) => {
    if (singleAttempt) return sendTelegramOnce(token, method, body);
    // A single network hiccup («fetch failed», 15/12/2026 scheduled run) must
    // not lose the whole post: retry the request itself a few times. An
    // answer from Telegram (even an error) is never retried here.
    let r;
    for (let attempt = 1; ; attempt++) {
      try {
        r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
        break;
      } catch (error) {
        if (attempt >= 3) throw error;
        await new Promise(resolve => setTimeout(resolve, attempt * 3000));
      }
    }
    const out = await r.json().catch(() => ({}));
    // The description never contains the token, so it is safe to print.
    if (!out.ok) throw new Error(`${method}: ${out.error_code || r.status} ${out.description || 'no description'}`);
    return out.result;
  };
}

// What Telegram or an error sends back is printed on one line, so it cannot add fake lines to the log.
export const oneLine = value => String(value ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ');

async function main() {
  const [mode] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const dry = process.argv.includes('--dry-run');
  const modes = ['release', 'content', 'tip', 'quiz', 'check', 'test-message', 'commands', 'webhook', 'make-admin', 'describe-topics', 'enimerosi', 'enimerosi-digest', 'notify'];
  if (!modes.includes(mode)) {
    console.error(`Usage: node tools/telegram/post.mjs <${modes.join('|')}> [--dry-run]`);
    process.exit(2);
  }
  const file = f => JSON.parse(readFileSync(join(ROOT, ...f.split('/')), 'utf8'));
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const channel = process.env.TELEGRAM_CHANNEL;
  const ready = Boolean(token && channel);
  const call = ready ? api(token) : null;
  const topics = file('tools/telegram/topics.json');
  const where = key => ({ chat_id: channel, ...(key === 'general' ? {} : { message_thread_id: topics[key] }) });
  const say = (what, text) => console.log(`--- ${what}, ${text.length} characters${dry || !ready ? ', not sent' : ''} ---\n${text}`);

  /* Shared decongestion queue (notify.mjs): release/content/enimerosi only
     enqueue; the notify mode sends at most one item per Athens slot. The state
     file lives on the state branch; the workflow loads and saves it. A state
     that exists but cannot be read or validated blocks every send. */
  const notifyPath = 'tools/telegram/notify-state.json';
  const loadNotifyState = () => {
    try {
      const raw = file(notifyPath);
      return validNotifyState(raw) ? raw : null;
    } catch { return null; }
  };
  const saveNotifyState = state => writeFileSync(join(ROOT, ...notifyPath.split('/')), JSON.stringify(state, null, 2) + '\n');
  const enqueueNotify = item => {
    const state = loadNotifyState();
    if (!state) { console.log(`${mode}: notify state unreadable, queued nothing`); return false; }
    const added = enqueueItem(state, item);
    if (added && !dry) saveNotifyState(state);
    console.log(`${mode}: ${added ? 'queued' : 'already seen'} ${item.key}`);
    return added;
  };
  const textKey = (kind, text) => `${kind}:${createHash('sha256').update(text).digest('hex').slice(0, 16)}`;



  if (mode === 'check') {
    if (!token) return console.log('Λείπει το secret TELEGRAM_BOT_TOKEN.');
    if (!channel) return console.log('Λείπει το secret TELEGRAM_CHANNEL (@ekab_spoudi).');
    const me = await call('getMe');
    console.log(me.is_bot ? 'Bot: το token είναι έγκυρο.' : 'Το token δεν ανήκει σε bot.');
    const chat = await call('getChat', { chat_id: channel });
    console.log(oneLine(`Κανάλι: τύπος=${chat.type}, τίτλος=${chat.title||'—'}`));
    console.log(`Ομάδα: ${chat.is_forum ? 'με υποενότητες' : 'ΧΩΡΙΣ υποενότητες (Topics)'}`);
    if (chat.linked_chat_id) {
      console.log(`Discussion group: ΣΥΝΔΕΔΕΜΕΝΗ (linked_chat_id=${oneLine(chat.linked_chat_id)}) ✅`);
      console.log('Τα posts έχουν αυτόματα κουμπί Comments — τα σχόλια πηγαίνουν σε thread, όχι στο κανάλι.');
    } else {
      console.log('Discussion group: ΔΕΝ υπάρχει ❌');
      console.log('Για να ενεργοποιηθούν τα Comments: Telegram → κανάλι → Edit → Discussion → δημιούργησε ή σύνδεσε group.');
    }
    const member = await call('getChatMember', { chat_id: channel, user_id: me.id });
    console.log(`Bot: ${member.status === 'administrator' && member.can_manage_topics ? 'διαχειριστής με διαχείριση υποενοτήτων' : 'ΔΕΝ είναι διαχειριστής με διαχείριση υποενοτήτων'}`);
    for (const key of ['enimerosi', 'announcements', 'quiz']) console.log(`Υποενότητα ${key}: ${topics[key] ? 'ορίστηκε' : 'ΛΕΙΠΕΙ από το topics.json'}`);
    // What Telegram itself has registered, not what we think we sent: this is the list a student sees
    // when they type "/". A client can show a stale copy, so the server's answer is the one that counts.
    /* Τυπώνουμε τι υπάρχει σε ΚΑΘΕ σκοπό και γλώσσα (default, all_private_chats, all_group_chats, all_chat_administrators, chat, chat_administrators, χωρίς γλώσσα και σε el/en), ώστε να φαίνεται τι βλέπει απλό μέλος και τι διαχειριστής. */
    for (const list of listsToSet(channel)) {
      const registered = await call('getMyCommands', list);
      console.log(oneLine(`check: getMyCommands ${scopeName(list.scope)}/${list.language_code ?? 'χωρίς-γλώσσα'} (${registered.length}): ${registered.map(c => '/' + c.command + (c.is_ephemeral ? ' (ιδιωτική)' : '')).join(', ')}`));
    }
    const menu = await call('getChatMenuButton');
    console.log(oneLine(`Κουμπί μενού: ${menu && menu.type}${menu && menu.text ? ' — ' + menu.text : ''}`));
    const wh = await call('getWebhookInfo');
    console.log(`Webhook URL: ${oneLine(wh.url || '(κενό — δεν έχει οριστεί)')}`);
    console.log(`Webhook pending: ${oneLine(wh.pending_update_count ?? 0)}`);
    if (wh.last_error_message) {
      /* Το Telegram κρατά το τελευταίο σφάλμα για πάντα, ακόμα κι όταν έχει διορθωθεί. Χωρίς την ώρα του
         δεν ξεχωρίζεις ένα σφάλμα που συμβαίνει τώρα από ένα που λύθηκε πριν από μέρες. */
      const when = wh.last_error_date ? new Date(wh.last_error_date * 1000) : null;
      const hoursAgo = when ? Math.round((Date.now() - when.getTime()) / 3600000) : null;
      const age = when ? `${when.toISOString().replace('T', ' ').slice(0, 16)} UTC, πριν από ${hoursAgo} ώρες` : 'άγνωστη ώρα';
      const live = hoursAgo !== null && hoursAgo < 1 && wh.pending_update_count > 0;
      console.log(`Webhook τελευταίο σφάλμα: ${oneLine(wh.last_error_message)} (${age}) — ${live ? 'ΣΥΜΒΑΙΝΕΙ ΤΩΡΑ' : 'παλιό, το bot απαντά κανονικά'}`);
    } else {
      console.log('Webhook: κανένα σφάλμα καταγεγραμμένο.');
    }
    return;
  }

  if (mode === 'test-message') {
    // No public test sends: the two notification topics are decongestion-gated.
    // This mode only reports the shared queue state.
    const state = loadNotifyState();
    if (!state) return console.log('test-message: notify state unreadable');
    console.log(`test-message: queue ${state.queue.length}, sent ${state.sent.length}, reservations ${state.reservations.length}, dropped ${state.dropped.length} — nothing sent`);
    return;
  }

  // Καταχωρίζει το μενού εντολών (/site, /quiz, /help) στο Telegram. Μία φορά, χειροκίνητα, από εδώ —
  // δεν τρέχει μόνο του στο cron.
  if (mode === 'commands') {
    say('commands', JSON.stringify(BOT_COMMANDS, null, 2));
    if (dry || !ready) return;
    /* Το Telegram κρατά ξεχωριστή λίστα εντολών ανά «σκοπό», και ο στενότερος κερδίζει: πρώτα η λίστα
       της συγκεκριμένης συνομιλίας, μετά των διαχειριστών της, μετά όλων των ομάδων, και τελευταία η
       προεπιλεγμένη. Μια παλιά λίστα σε στενότερο σκοπό κρύβει τη νέα: μέσα στην ομάδα φαίνονταν μόνο
       τρεις εντολές. Σβήνουμε κάθε παλιά στενότερη λίστα και μετά γράφουμε την ίδια λίστα σε κάθε σκοπό και σε el/en. */
    let cleared = 0;
    for (const target of listsToClear(channel)) {
      const gone = await call('deleteMyCommands', target).catch(() => null);
      if (gone === true) cleared += 1;
    }
    console.log(`commands: καθαρίστηκαν ${cleared} παλιές λίστες (ανά σκοπό και ανά γλώσσα)`);
    /* Το σβήσιμο μιας λίστας δεν ειδοποιεί τις συσκευές· η καταχώριση ναι. Γι' αυτό, αφού καθαρίσουμε,
       γράφουμε ρητά την ίδια λίστα σε κάθε σκοπό: έτσι κάθε client παίρνει ειδοποίηση και ανανεώνει το
       αντίγραφό του, αντί να δείχνει μια παλιά λίστα για μέρες. Είναι παντού η ίδια, οπότε δεν μπορεί
       καμία να σκεπάσει κάποια άλλη με διαφορετικό περιεχόμενο. */
    /* Γράφουμε την ΙΔΙΑ λίστα 10 εντολών σε κάθε σκοπό ΚΑΙ σε el/en (και χωρίς γλώσσα): καμία παλιά λίστα γλώσσας ή σκοπού δεν μένει να σκεπάζει αυτό που βλέπει ένα απλό μέλος. */
    for (const list of listsToSet(channel)) {
      await call('setMyCommands', { commands: BOT_COMMANDS, ...list });
      console.log(`commands: setMyCommands ${scopeName(list.scope)}/${list.language_code ?? 'χωρίς-γλώσσα'} → ${BOT_COMMANDS.length} εντολές: ${BOT_COMMANDS.map((c) => '/' + c.command).join(' ')}`);
    }
    /* Τυπώνουμε τι υπάρχει σε ΚΑΘΕ σκοπό και γλώσσα (default, all_private_chats, all_group_chats, all_chat_administrators, chat, chat_administrators, χωρίς γλώσσα και σε el/en), ώστε να φαίνεται τι βλέπει απλό μέλος και τι διαχειριστής. */
    for (const list of listsToSet(channel)) {
      const registered = await call('getMyCommands', list);
    console.log(oneLine(`commands: getMyCommands ${scopeName(list.scope)}/${list.language_code ?? 'χωρίς-γλώσσα'} καταχωρίστηκαν ${registered.length}: ${registered.map(c => '/' + c.command).join(' ')}`));
    }
    // Ό,τι βλέπει πραγματικά ένα ελληνικό κινητό μέσα στην ομάδα — ο μόνος έλεγχος που μετράει.
    const inGreekGroup = await call('getMyCommands', { scope: { type: 'all_group_chats' }, language_code: 'el' });
    console.log(`commands: σε ελληνικό κινητό μέσα σε ομάδα → ${inGreekGroup.length ? inGreekGroup.map(c => '/' + c.command).join(' ') : 'καμία ξεχωριστή λίστα, ισχύει η γενική'}`);
    return;
  }

  // Βρίσκει τον πρώτο χρήστη που έστειλε /start ή /myid στον bot (DM), τον κάνει διαχειριστή στο
  // κανάλι, και επαναφέρει το webhook. Τρέχει μία φορά, χειροκίνητα.
  if (mode === 'make-admin') {
    if (dry || !ready) { console.log('dry-run: δεν έγινε καμία αλλαγή.'); return; }
    // Διαβάζει το user_id από --user-id=<id> ή MAKE_ADMIN_USER_ID
    const userIdArg = process.argv.find(a => a.startsWith('--user-id='));
    const userId = userIdArg ? Number.parseInt(userIdArg.split('=')[1], 10) : Number.parseInt(process.env.MAKE_ADMIN_USER_ID || '', 10);
    if (!userId) {
      console.error('Χρειάζεται το Telegram user ID. Δώσε --user-id=<id> ή MAKE_ADMIN_USER_ID=<id>.');
      console.error('Για να μάθεις το ID σου: στείλε /myid στον @ekab_spoudi_bot στο Telegram.');
      process.exit(1);
    }
    const promote = await (await fetch(`https://api.telegram.org/bot${token}/promoteChatMember`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: channel, user_id: userId,
        can_manage_chat: true, can_post_messages: true, can_edit_messages: true,
        can_delete_messages: true, can_manage_topics: true, can_pin_messages: true,
        can_invite_users: true, can_change_info: true,
      }),
    })).json();
    if (!promote.ok) { console.error('promoteChatMember απέτυχε:', oneLine(promote.description)); process.exit(1); }
    console.log(`✅ user_id=${oneLine(userId)} είναι τώρα διαχειριστής του καναλιού.`);
    return;
  }

  // Καταχωρεί το webhook στο Telegram Bot API ώστε ο Worker answer-grader να απαντάει ζωντανά στις
  // εντολές. Χρειάζεται το TELEGRAM_WEBHOOK_SECRET στο περιβάλλον (ίδιο secret με αυτό που είναι
  // αποθηκευμένο στον Worker). Ασφαλές να τρέχει ξανά — το setWebhook είναι idempotent.
  if (mode === 'webhook') {
    const webhookUrl = 'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/telegram-bot';
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    console.log(`webhook URL: ${webhookUrl}`);
    console.log(`TELEGRAM_WEBHOOK_SECRET: ${secret ? 'ορίστηκε (' + secret.length + ' χαρακτήρες)' : 'ΛΕΙΠΕΙ — ο Worker θα αρνείται κάθε αίτημα'}`);
    if (dry || !ready) { console.log('dry-run: δεν στάλθηκε setWebhook'); return; }
    if (!secret) { console.error('Λείπει το TELEGRAM_WEBHOOK_SECRET. Θέσε το secret και ξανατρέξε.'); process.exit(1); }
    const r = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: webhookUrl, secret_token: secret, allowed_updates: ['message', 'inline_query'] }),
    });
    const out = await r.json();
    if (!out.ok) { console.error('setWebhook απέτυχε:', oneLine(out.description || out.error_code)); process.exit(1); }
    console.log('webhook: καταχωρίστηκε επιτυχώς. Ο bot απαντάει τώρα ζωντανά στις /site /quiz /help.');
    return;
  }

  // Καρφιτσώνει στην κορυφή κάθε υποενότητας το δικό της κείμενο (TOPIC_DESCRIPTIONS), ώστε να μη δείχνουν
  // όλες την ίδια, ενιαία περιγραφή της ομάδας. Χειροκίνητο, καμία προγραμματισμένη επανάληψη: κάθε
  // εκτέλεση στέλνει νέο μήνυμα και το καρφιτσώνει, άρα τρέχει ξανά μόνο όταν αλλάξει το κείμενο.
  if (mode === 'describe-topics') {
    for (const [key, text] of Object.entries(TOPIC_DESCRIPTIONS)) {
      if (!topics[key]) { console.log(`describe-topics: no topic number for ${key} in topics.json, skipped`); continue; }
      say(`describe-topics ${key}`, text);
      if (dry || !ready) continue;
      const posted = await call('sendMessage', { ...where(key), text });
      await call('pinChatMessage', { chat_id: channel, message_id: posted.message_id, disable_notification: true });
      console.log(`describe-topics: pinned in ${key}`);
    }
    return;
  }


  const send = async (key, method, body, singleAttempt = false) => {
    if (!topics[key]) { console.log(`${mode}: no topic number for ${key} in topics.json, posted nothing`); return null; }
    const result = await call(method, { ...where(key), ...body }, singleAttempt);
    console.log(`${mode}: posted`);
    return result;
  };

  if (mode === 'release') {
    const now = file('version.json');
    const before = previous('version.json');
    if (before === undefined) return console.log('release: the previous version.json could not be read, queued nothing');
    // One short announcement per release, for new tools or important fixes
    // only: small-change lists stay on the site and never notify.
    const text = announceText(now, before);
    if (!text) return console.log('release: no announcement-worthy change, queued nothing');
    say('Ανακοινώσεις (ουρά)', text);
    if (dry) return;
    enqueueNotify({ key: textKey('release', text), topic: 'announcements', kind: 'release', day: athensDayKey(new Date()), text });
    return;
  }

  if (mode === 'content' || mode === 'tip') {
    const text = mode === 'content' ? contentText(file('tools/telegram/content-watch.json')) : tipText(file('tools/telegram/tips.json'));
    if (!text) return console.log(`${mode}: nothing to say, posted nothing`);
    say(mode, text);
    if (dry) return;
    if (mode === 'tip') {
      if (!ready) return;
      // The Monday tip belongs to the Καθημερινή Πρόκληση, outside the decongestion gate.
      return send('quiz', 'sendMessage', { text, reply_markup: openButton('Άνοιγμα', SITE) });
    }
    enqueueNotify({ key: textKey('content', text), topic: 'announcements', kind: 'content', day: athensDayKey(new Date()), text });
    return;
  }

  if (mode === 'enimerosi' || mode === 'enimerosi-digest') {
    // Both modes only enqueue now; the digest summary is retired and the
    // notify slots send one card at a time under the shared cap.
    let enimerosiState = { sent: {} };
    try { enimerosiState = file('tools/telegram/enimerosi-state.json'); } catch { enimerosiState = { sent: {} }; }
    if (!enimerosiState || typeof enimerosiState.sent !== 'object' || !enimerosiState.sent) enimerosiState = { sent: {} };
    const eligible = enimerosiEligible(file('content/enimerosi/posts.json'), enimerosiState);
    if (!eligible.length) return console.log('enimerosi: nothing eligible to queue');
    for (const post of eligible) {
      say(`Ενημέρωση (ουρά) · ${post.id}`, telegramText(post));
      if (!dry) {
        const soon = value => value && Date.parse(value) - Date.now() <= 2 * 86400000 && Date.parse(value) >= Date.now() - 86400000;
        const priority = post.importance === 'sos' ? 3 : (soon(post.deadline) || soon(post.eventStart)) ? 2 : 0;
        // Queue day is the feed-entry day (today), so the next-day expiry in
        // notify.mjs runs from when the card entered the feed, not from the
        // source publication date.
        enqueueNotify({ key: `enimerosi:${post.id}`, topic: 'enimerosi', kind: 'enimerosi', refId: post.id, day: athensDayKey(new Date()), priority });
      }
    }
    return;
  }

  if (mode === 'notify') {
    if (athensDayKey(new Date()) < '2026-12-18') return console.log('notify: no sends before 18 Dec Athens cutover');
    const state = loadNotifyState();
    if (!state) return console.log('notify: state unreadable or invalid, sent nothing');
    const loadEnimerosiState = () => {
      let st = { sent: {} };
      try { st = file('tools/telegram/enimerosi-state.json'); } catch { st = { sent: {} }; }
      return st && typeof st.sent === 'object' && st.sent ? st : { sent: {} };
    };
    const saveEnimerosiState = st => writeFileSync(join(ROOT, 'tools', 'telegram', 'enimerosi-state.json'), JSON.stringify(st, null, 2) + '\n');
    // Re-check topicality at send time; an item that no longer qualifies is
    // dropped and the next queued item may take this slot.
    const renderItem = item => {
      if (item.kind === 'enimerosi') {
        const enimerosiState = loadEnimerosiState();
        const post = enimerosiEligible(file('content/enimerosi/posts.json'), enimerosiState).find(p => p.id === item.refId);
        if (!post) return null;
        // Telegram carries the title and one correct link only; the full
        // card lives on the site.
        return {
          key: 'enimerosi', method: 'sendMessage', post,
          body: { text: `<b>${post.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</b>`, parse_mode: 'HTML', reply_markup: openButton('Πάμε', absoluteUrl(post.source.url)), link_preview_options: { is_disabled: true } },
        };
      }
      if (item.kind === 'weekly') {
        const payload = item.payload || {};
        if (payload.photo) return { key: item.topic, method: 'sendPhoto', body: { photo: payload.photo, caption: payload.caption || '', ...(payload.button ? { reply_markup: openButton(payload.button, payload.url || SITE) } : {}) } };
        if (!payload.text) return null;
        return { key: item.topic, method: 'sendMessage', body: { text: payload.text, ...(payload.html ? { parse_mode: 'HTML' } : {}), link_preview_options: { is_disabled: true }, ...(payload.button ? { reply_markup: openButton(payload.button, payload.url || SITE) } : {}) } };
      }
      if (!item.text) return null;
      const title = item.text.split('\n').map(line => line.trim()).filter(Boolean).slice(0, 2).join('\n');
      return { key: 'announcements', method: 'sendMessage', body: { text: title, reply_markup: openButton('Άνοιγμα', SITE) } };
    };
    for (let attempt = 0; attempt < 6; attempt++) {
      const plan = planNotify(state);
      if (plan.action === 'blocked') throw new Error('Telegram dispatcher blocked: ' + plan.reason);
      if (plan.action !== 'send') {
        if (!dry) saveNotifyState(state);
        return console.log(`notify: ${plan.action} (${plan.reason})${plan.key ? ' ' + plan.key : ''}, sent nothing`);
      }
      const rendered = renderItem(plan.item);
      if (!rendered) {
        dropItem(state, plan.item.key, 'recheck-failed');
        console.log(`notify: dropped ${plan.item.key} after re-check`);
        continue;
      }
      say(`notify ${plan.slotKey} · ${plan.item.key}`, rendered.body.text || rendered.body.caption || '');
      if (dry || !ready) return;
      reserveItem(state, plan.item, plan.slotKey);
      await persistLocalNotify(state);
      let posted;
      try {
        posted = await send(rendered.key, rendered.method, rendered.body, true);
      } catch (error) {
        // A Telegram answer with an error code is a definite rejection; a
        // network failure after retries is uncertain, so the reservation
        // stays and blocks blind resends until a human reconciles it.
        if (error.definiteRejection) {
          dropItem(state, plan.item.key, 'send-rejected');
          await persistLocalNotify(state);
          console.log(`notify: ${plan.item.key} rejected (${oneLine(error.message)}), dropped`);
          continue;
        }
        throw new Error(`Telegram send outcome unknown for ${plan.item.key}; reservation kept`);
      }
      if (!posted) throw new Error(`No Telegram topic for ${rendered.key}; reservation kept`);
      completeSend(state, plan.item, plan.slotKey, posted.message_id);
      await persistLocalNotify(state);
      if (rendered.post && rendered.post.importance === 'sos') {
        await call('pinChatMessage', { chat_id: channel, message_id: posted.message_id, disable_notification: true });
      }
      if (plan.item.kind === 'enimerosi') {
        const enimerosiState = loadEnimerosiState();
        enimerosiState.sent[plan.item.refId] = { sentAt: new Date().toISOString(), messageId: posted.message_id };
        saveEnimerosiState(enimerosiState);
      }
      return console.log(`notify: sent ${plan.item.key} in slot ${plan.slotKey} (message ${posted.message_id})`);
    }
    if (!dry) saveNotifyState(state);
    return console.log('notify: re-check loop exhausted, sent nothing');
  }

  // quiz
  const bank = file('content/saek/exam-bank.json');
  const mcq = file('content/saek/exam-mcq.json');
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const day = dayNumber();
  const statePath = 'tools/telegram/quiz-state.json';
  let state = {};
  try { state = file(statePath); } catch { state = {}; }

  // Weekly stats accumulate Mon–Sat; Sunday's summary clears them.
  let weeklyStats = Array.isArray(state.weeklyStats) ? [...state.weeklyStats] : [];

  // Every poll-type game shares one selection function per kind, so yesterday's poll — whichever of the
  // four it was — can be re-picked the same deterministic way to read its stats back.
  const review = file('content/saek/image-review-2026.json');
  const POLL_GAME = {
    quiz: { of: quizOfDay, label: null },
    truefalse: { of: trueFalseOfDay, label: TRUE_FALSE_LABEL },
    mistake: { of: mistakeOfDay, label: MISTAKE_LABEL },
    photo: { of: (p, d) => photoQuizOfDay(p, review, d), label: PHOTO_LABEL },
  };
  const FORMAT_BY_DAY = ['quiz', 'truefalse', 'flashcard', 'mistake', 'photo'];
  const format = FORMAT_BY_DAY[day % FORMAT_BY_DAY.length];

  // Yesterday's poll, if there was one (a flashcard has none to close): close it and say how many
  // answered and how many got it right, real numbers read back from Telegram at the moment it closes,
  // never estimated.
  if (ready && !dry && state.kind && state.kind !== 'flashcard' && state.messageId && state.day !== day) {
    const prevGame = POLL_GAME[state.kind];
    const prevQ = prevGame && prevGame.of(pool, state.day);
    if (prevQ) {
      try {
        const poll = await call('stopPoll', { chat_id: channel, message_id: state.messageId });
        const text = statsText(poll, prevQ, state.kind);
        if (text) await call('sendMessage', { chat_id: channel, message_thread_id: topics.quiz, text, reply_to_message_id: state.messageId });
        // Accumulate into weekly stats (keep last 7 entries, deduplicated by day).
        if (poll && poll.total_voter_count > 0 && prevQ) {
          const correct = poll.options[prevQ.correct]?.voter_count || 0;
          const pct = Math.round((correct / poll.total_voter_count) * 100);
          weeklyStats = [...weeklyStats.filter(s => s.day !== state.day),
            { day: state.day, total: poll.total_voter_count, pct, kind: state.kind }].slice(-7);
        }
      } catch (e) { console.log(`quiz: could not close yesterday's poll, ${logSafe(e)}`); }
    }
  }

  const writeState = (next, clearWeekly = false) => {
    try { writeFileSync(join(ROOT, ...statePath.split('/')), JSON.stringify({ ...next, weeklyStats: clearWeekly ? [] : weeklyStats })); } catch { /* best effort */ }
  };

  if (format === 'flashcard') {
    const f = flashcardOfDay(pool, day);
    if (!f) return console.log('quiz: the pool is empty, posted nothing');
    const meta = quizMeta(pool, f);
    const text = flashcardText(f, meta, day);
    say(`flashcard ${f.id}, ${meta.position} of ${meta.total}`, `${text}\n${f.href}`);
    if (dry || !ready) return;
    const posted = await send('quiz', 'sendMessage', {
      text, parse_mode: 'HTML', reply_markup: withApp('Διάβασε το κεφάλαιο', f.href),
    });
    if (posted) writeState({ day, kind: 'flashcard', messageId: null });
    return;
  }

  const game = POLL_GAME[format];
  const q = game.of(pool, day);
  if (!q) return console.log('quiz: the pool is empty, posted nothing');
  const meta = quizMeta(pool, q);
  const question = game.label ? labelledQuestion(game.label, q, meta) : decoratedQuestion(q, meta, day);
  say(`${format} ${q.id}, ${meta.position} of ${meta.total}`, `${q.photo ? q.caption + '\n' + q.photo + '\n\n' : ''}${question}\n${q.options.map((o, i) => `${i === q.correct ? '*' : ' '} ${o}`).join('\n')}\n(${q.explanation})\n${q.href}`);
  if (dry || !ready) return;
  // The picture goes up first; a Telegram poll cannot carry one. If it fails, the question still goes out.
  if (q.photo) await send('quiz', 'sendPhoto', { photo: q.photo, caption: q.caption });
  const posted = await send('quiz', 'sendPoll', {
    question,
    options: q.options.map(text => ({ text })),
    type: 'quiz',
    correct_option_id: q.correct,
    explanation: q.explanation,
    is_anonymous: true,
    reply_markup: withApp('Διάβασε το κεφάλαιο', q.href),
  });

  // Sunday: post weekly ranking to the Καθημερινή Πρόκληση, then clear stats for the new week.
  const isSunday = new Date(day * 86400000).getUTCDay() === 0;
  let clearedWeekly = false;
  if (isSunday && weeklyStats.length) {
    const rankText = weeklyRankingText(weeklyStats);
    if (rankText) {
      say('weekly ranking', rankText);
      try {
        await call('sendMessage', { chat_id: channel, message_thread_id: topics.quiz, text: rankText });
        console.log('quiz: posted weekly ranking');
        clearedWeekly = true;
      } catch (e) { console.log(`quiz: could not post weekly ranking, ${logSafe(e)}`); }
    }
  }

  if (posted) writeState({ day, kind: format, messageId: posted.message_id }, clearedWeekly);
}

if (process.argv[1] && process.argv[1].endsWith('post.mjs')) {
  main().catch(e => {
    console.error(logSafe(e));
    process.exit(1);
  });
}
