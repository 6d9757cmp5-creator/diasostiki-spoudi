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
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { trustedExecutable } from '../ci/trusted-executables.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateFeed, telegramText, absoluteUrl, isStaleForTelegram } from '../../app/home/enimerosi-core.mjs';
import { createHash } from 'node:crypto';
import { parseNotifyStateText, sanitizeNotifyState, enqueueItem, planNotify, executeNotify, markReservationSent, releaseReservation, reconcileReservation, mergeNotifyStates, seedNotifyState, athensDayKey, validDayKey, NOTIFY_TRANSITION_DAY } from './notify.mjs';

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
 * strict importance filter, never already sent, not stale, and published on or
 * after the decongestion transition day (no pre-transition backlog is queued).
 * One narrow exception: an unsent deadline card (pinReason 'deadline') whose
 * deadline is still in the future stays eligible whatever its source date —
 * a deadline notice is timely until its deadline, and the queue day for such
 * a card is the enqueue day (see enqueueEnimerosiInto), never its source day.
 * The queue gate in notify.mjs decides how many may go out, and when. */
export function enimerosiEligible(data, state = {}, now = new Date(), transitionDay = NOTIFY_TRANSITION_DAY) {
  const { posts, errors } = validateFeed(data);
  if (errors.length) throw new Error('enimerosi posts.json is invalid: ' + errors.join('; '));
  const sent = state && typeof state.sent === 'object' && state.sent ? state.sent : {};
  const urgentAt = post => Date.parse(post.deadline || post.eventStart || post.expiresAt || post.publishedAt);
  const todayKey = athensDayKey(now);
  const hasFutureDeadline = post => todayKey >= transitionDay && post.pinReason === 'deadline' && post.deadline &&
    validDayKey(athensDayKey(post.deadline)) && athensDayKey(post.deadline) >= todayKey;
  // Same timeliness logic for events: a card first added to the feed after the
  // transition whose event is today or still ahead is timely until the event,
  // whatever its source date (the stale filter already drops finished events).
  const hasTimelyEvent = post => todayKey >= transitionDay && post.eventStart &&
    validDayKey(athensDayKey(post.eventStart)) && athensDayKey(post.eventStart) >= todayKey;
  return posts
    .filter(post => post.telegram === true &&
      (post.importance === 'high' || post.importance === 'sos' || post.pinReason) &&
      !sent[post.id] && !isStaleForTelegram(post, now) &&
      athensDayKey(post.publishedAt) <= todayKey &&
      (athensDayKey(post.publishedAt) >= transitionDay || hasFutureDeadline(post) || hasTimelyEvent(post)))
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
  return async (method, body = {}, options = {}) => {
    // A single network hiccup («fetch failed», 15/12/2026 scheduled run) must
    // not lose the whole post: retry the request itself a few times. An
    // answer from Telegram (even an error) is never retried here. Sending
    // methods are the exception: Telegram has no idempotency key, so a
    // network failure after Telegram processed the request would make a
    // blind retry deliver the message twice. A failed send* call is
    // therefore never retried here (callers may also pass retry:false);
    // the notify gate treats it as an uncertain outcome and blocks instead
    // of resending. The error carries errorCode so the gate can tell a
    // definite 4xx refusal from a 429 and from an uncertain 5xx/network
    // failure without parsing message text.
    const maxAttempts = (options.retry === false || method.startsWith('send')) ? 1 : 3;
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
        if (attempt >= maxAttempts) throw error;
        await new Promise(resolve => setTimeout(resolve, attempt * 3000));
      }
    }
    const out = await r.json().catch(() => ({}));
    // The description never contains the token, so it is safe to print.
    if (!out.ok) {
      const error = new Error(`${method}: ${out.error_code || r.status} ${out.description || 'no description'}`);
      error.errorCode = out.error_code || r.status;
      throw error;
    }
    return out.result;
  };
}

// What Telegram or an error sends back is printed on one line, so it cannot add fake lines to the log.
export const oneLine = value => String(value ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ');

/**
 * Durably writes one state file to the state branch through the GitHub
 * Contents API and verifies it by read-back hash. When mergeRemoteText is
 * given, the remote copy is merged into the text on EVERY attempt — not
 * only after a 409 — because a writer that loaded an older base would
 * otherwise PUT its stale text under the fresh sha it just read and
 * silently erase a concurrent writer's send record. A write conflict
 * (409/422) re-reads, merges again and retries. Throws when the save did
 * not land or the read-back differs; callers that gate a Telegram send on
 * this must treat a throw as "do not send".
 */
export async function durablePutState({ token, repo, fetchImpl = fetch }, path, text, mergeRemoteText = null, message = 'Telegram: ουρά ειδοποιήσεων [skip ci]') {
  const contents = (init = {}) => fetchImpl(
    `https://api.github.com/repos/${repo}/contents/site/${path}${init.method === 'PUT' ? '' : '?ref=state'}`,
    { ...init, headers: { authorization: `token ${token}`, 'content-type': 'application/json', ...(init.headers || {}) } });
  const digest = t => createHash('sha256').update(t).digest('hex');
  let current = text;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const head = await contents();
    let sha = '';
    if (head.status === 200) {
      const remote = await head.json();
      sha = remote.sha || '';
      if (mergeRemoteText) {
        const remoteText = Buffer.from(String(remote.content || '').replace(/\n/g, ''), 'base64').toString('utf8');
        current = mergeRemoteText(current, remoteText);
      }
    } else if (head.status !== 404) {
      throw new Error(`state load ${path}: HTTP ${head.status}`);
    }
    const body = {
      message,
      content: Buffer.from(current, 'utf8').toString('base64'),
      branch: 'state',
      author: { name: 'PsychoGR', email: '312213822+6d9757cmp5-creator@users.noreply.github.com' },
      committer: { name: 'PsychoGR', email: '312213822+6d9757cmp5-creator@users.noreply.github.com' },
      ...(sha ? { sha } : {}),
    };
    const put = await contents({ method: 'PUT', body: JSON.stringify(body) });
    if (put.status === 200 || put.status === 201) {
      // Read-after-write can lag on GitHub's side, and a concurrent merge
      // may legitimately advance the file right after our PUT. Re-read a
      // few times; then accept when merging our text into the remote copy
      // loses nothing (the remote already contains everything we wrote).
      let verified = false;
      let lastRemoteText = '';
      for (let readAttempt = 1; readAttempt <= 3 && !verified; readAttempt++) {
        if (readAttempt > 1) await new Promise(resolve => setTimeout(resolve, 1500));
        const back = await contents();
        if (back.status !== 200) throw new Error(`state verify ${path}: HTTP ${back.status}`);
        lastRemoteText = Buffer.from(String((await back.json()).content || '').replace(/\n/g, ''), 'base64').toString('utf8');
        if (digest(lastRemoteText) === digest(current)) verified = true;
      }
      if (!verified && mergeRemoteText) {
        try {
          const canonical = t => JSON.stringify(JSON.parse(t));
          if (canonical(mergeRemoteText(current, lastRemoteText)) === canonical(lastRemoteText)) verified = true;
        } catch { /* invalid copies fall through to the mismatch below */ }
      }
      if (!verified) throw new Error(`state verify ${path}: read-back mismatch`);
      return current;
    }
    if ((put.status === 409 || put.status === 422) && attempt < 3) continue;
    throw new Error(`state save ${path}: HTTP ${put.status}`);
  }
  throw new Error(`state save ${path}: conflict after retries`);
}

async function main() {
  const [mode] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const dry = process.argv.includes('--dry-run');
  const modes = ['release', 'content', 'tip', 'quiz', 'check', 'test-message', 'commands', 'webhook', 'make-admin', 'describe-topics', 'enimerosi', 'enimerosi-digest', 'notify', 'notify-reconcile', 'greeting'];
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
  // Public news channel (owner, 2026-12-19): every notify send to the group
  // topics is mirrored to the channel, same queue, same importance gate,
  // same slots. The channel is the public broadcast face; the group stays
  // the discussion home. No discussion link, so channel posts never
  // auto-forward into the group's General topic.
  const newsChannel = process.env.TELEGRAM_NEWS_CHANNEL || '@diasostiki_spoudi';
  const where = key => ({ chat_id: channel, ...(key === 'general' ? {} : { message_thread_id: topics[key] }) });
  const say = (what, text) => console.log(`--- ${what}, ${text.length} characters${dry || !ready ? ', not sent' : ''} ---\n${text}`);

  /* Shared decongestion queue (notify.mjs): release/content/enimerosi only
     enqueue; the notify mode sends at most one item per Athens slot. The state
     file lives on the state branch; the workflow loads and saves it. A state
     that exists but cannot be read or validated blocks every send. */
  const notifyPath = 'tools/telegram/notify-state.json';
  const enimerosiStatePath = 'tools/telegram/enimerosi-state.json';
  /* Reads a state file distinguishing "absent" from "corrupt": absent may
     seed a fresh state, corrupt must block. Treating a torn or truncated
     write as absent would reset the sent history and allow duplicates. */
  const readStateText = path => {
    try { return readFileSync(join(ROOT, ...path.split('/')), 'utf8'); }
    catch (error) {
      if (error && error.code === 'ENOENT') return null;
      throw error;
    }
  };
  /* The enimerosi mirror state: absent means "nothing sent yet" on a first
     run, but a file that exists and cannot be parsed must block — silently
     resetting it would forget sent history. (The notify sent log stays the
     authoritative dedupe; this mirror only feeds eligibility.) */
  const loadEnimerosiState = () => {
    const text = readStateText(enimerosiStatePath);
    if (text === null) return { sent: {} };
    const parsed = JSON.parse(text); // a parse error throws: fail closed
    if (!parsed || typeof parsed.sent !== 'object' || !parsed.sent) throw new Error('enimerosi-state.json is invalid');
    return parsed;
  };
  const loadNotifyState = () => {
    const text = readStateText(notifyPath);
    if (text === null) {
      // Only a genuinely absent file seeds a fresh state, on the go-live
      // day. If the enimerosi history cannot be read, seeding an empty
      // history would forget past sends, so that blocks too.
      try { return seedNotifyState(loadEnimerosiState()); }
      catch { console.log(`${mode}: enimerosi state unreadable, cannot seed notify state, blocked`); return null; }
    }
    const parsed = parseNotifyStateText(text);
    if (parsed.state) return parsed.state;
    if (parsed.error === 'state-invalid') {
      // One defect is repairable without duplicate risk: queued entries
      // with a malformed day (never sendable, dropped and recorded).
      // Anything else stays blocked.
      try {
        const fixed = sanitizeNotifyState(JSON.parse(text));
        if (fixed) {
          console.log(`${mode}: notify state repaired, dropped invalid-day entries: ${fixed.repaired.join(', ')}`);
          return fixed.state;
        }
      } catch { /* fall through to blocked */ }
    }
    console.log(`${mode}: notify state ${parsed.error}, blocked`);
    return null;
  };
  /* Local writes go through a temp file + rename, so a crash mid-write
     cannot leave a torn state file behind. */
  const writeStateFile = (path, text) => {
    const target = join(ROOT, ...path.split('/'));
    writeFileSync(target + '.tmp', text);
    renameSync(target + '.tmp', target);
  };
  const saveNotifyState = state => writeStateFile(notifyPath, JSON.stringify(state, null, 2) + '\n');
  const saveEnimerosiState = st => writeStateFile(enimerosiStatePath, JSON.stringify(st, null, 2) + '\n');

  /* Durable persistence on the state branch, through the GitHub Contents
     API. A reservation only prevents duplicates once this save has landed,
     so the notify gate persists through here BEFORE calling Telegram and
     aborts the send when it throws (requireDurable). Each save merges the
     remote copy in place (mergeNotifyStates via Object.assign, so the
     caller's state becomes the merged truth the gate re-validates) and is
     verified by read-back hash. Outside GitHub Actions (no token) it
     falls back to the local file unless the caller requires durable. */
  const ghToken = process.env.GITHUB_TOKEN;
  const ghRepo = process.env.GITHUB_REPOSITORY;
  const durableConfigured = Boolean(ghToken && ghRepo);
  const persistNotifyState = async (state, { requireDurable = false } = {}) => {
    saveNotifyState(state);
    if (!durableConfigured) {
      if (requireDurable) throw new Error('durable state save unavailable (GITHUB_TOKEN/GITHUB_REPOSITORY missing)');
      return false;
    }
    await durablePutState({ token: ghToken, repo: ghRepo }, notifyPath, JSON.stringify(state, null, 2) + '\n', (localText, remoteText) => {
      const local = parseNotifyStateText(localText);
      const remote = parseNotifyStateText(remoteText);
      if (local.error || remote.error) throw new Error('state merge: a copy is invalid');
      Object.assign(state, mergeNotifyStates(local.state, remote.state));
      return JSON.stringify(state, null, 2) + '\n';
    });
    saveNotifyState(state);
    return true;
  };
  const persistEnimerosiState = async st => {
    saveEnimerosiState(st);
    if (!durableConfigured) return;
    await durablePutState({ token: ghToken, repo: ghRepo }, enimerosiStatePath, JSON.stringify(st, null, 2) + '\n', (localText, remoteText) => {
      const remote = JSON.parse(remoteText);
      for (const [id, entry] of Object.entries(remote.sent || {})) if (!st.sent[id]) st.sent[id] = entry;
      return JSON.stringify(st, null, 2) + '\n';
    }, 'Telegram: ενημέρωση που στάλθηκε [skip ci]');
    saveEnimerosiState(st);
  };
  const enqueueNotify = async item => {
    const state = loadNotifyState();
    if (!state) { console.log(`${mode}: notify state unreadable, queued nothing`); process.exitCode = 1; return false; }
    const added = enqueueItem(state, item);
    if (added && !dry) {
      try { await persistNotifyState(state); }
      catch (error) {
        // The local file holds the item and the workflow's backup save may
        // still land it, but a failed durable save must be loud, not silent.
        console.log(`${mode}: durable enqueue save failed for ${item.key} (${oneLine(error.message)})`);
        process.exitCode = 1;
      }
    }
    console.log(`${mode}: ${added ? 'queued' : 'already seen'} ${item.key}`);
    return added;
  };
  /* Enqueues every currently eligible Ενημέρωση post into the given notify
     state; returns how many were newly added. Dedupe by stable key makes
     this idempotent, so the notify slot runs it too: a push-triggered
     enqueue run can be superseded in the workflow concurrency queue, and
     the slot run must not lose the item with the cancelled run. Queue day
     is the card's Athens publication day and eligibility starts at the
     state's transition (go-live) day, so no pre-transition backlog queues. */
  const enqueueEnimerosiInto = state => {
    const transitionDay = validDayKey(state.transitionDay) ? state.transitionDay : NOTIFY_TRANSITION_DAY;
    const eligible = enimerosiEligible(file('content/enimerosi/posts.json'), loadEnimerosiState(), new Date(), transitionDay);
    let added = 0;
    for (const post of eligible) {
      const soon = value => value && Date.parse(value) - Date.now() <= 2 * 86400000 && Date.parse(value) >= Date.now() - 86400000;
      const priority = post.importance === 'sos' ? 3 : (soon(post.deadline) || soon(post.eventStart)) ? 2 : 0;
      // Queue day is the card's Athens publication day; a deadline-exception
      // card (source date before the transition, deadline still ahead) queues
      // for today instead, so it is not born expired.
      const publishedKey = athensDayKey(post.publishedAt);
      const day = publishedKey >= transitionDay ? publishedKey : athensDayKey(new Date());
      if (enqueueItem(state, { key: `enimerosi:${post.id}`, topic: 'enimerosi', kind: 'enimerosi', refId: post.id, day, priority })) {
        say(`Ενημέρωση (ουρά) · ${post.id}`, telegramText(post));
        added++;
      }
    }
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

  if (mode === 'greeting') {
    // Daily greetings (owner, 2026-12-19): a short human hello in the
    // group's Γενικά topic and on the public channel. The text arrives via
    // the GREETING_TEXT dispatch input; greetings are not news and never
    // enter the notify queue.
    const text = (process.env.GREETING_TEXT || '').trim();
    if (!text) return console.log('greeting: no GREETING_TEXT given, nothing sent');
    say('greeting', text);
    if (dry || !ready) return console.log('greeting: dry run, nothing sent');
    const posted = await call('sendMessage', { chat_id: channel, text, link_preview_options: { is_disabled: true } }, { retry: false });
    console.log(`greeting: posted to group ${Number(posted.message_id)}`);
    try {
      const mirrored = await call('sendMessage', { chat_id: newsChannel, text, link_preview_options: { is_disabled: true } }, { retry: false });
      console.log(`greeting: mirrored to channel ${newsChannel} message ${Number(mirrored.message_id)}`);
    } catch (error) {
      console.log(`greeting: channel mirror failed (${oneLine(error.message)}); group greeting stands`);
      process.exitCode = 1;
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


  const send = async (key, method, body) => {
    if (!topics[key]) { console.log(`${mode}: no topic number for ${key} in topics.json, posted nothing`); return null; }
    const result = await call(method, { ...where(key), ...body });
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
    await enqueueNotify({ key: textKey('release', text), topic: 'announcements', kind: 'release', day: athensDayKey(new Date()), text });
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
    await enqueueNotify({ key: textKey('content', text), topic: 'announcements', kind: 'content', day: athensDayKey(new Date()), text });
    return;
  }

  if (mode === 'enimerosi' || mode === 'enimerosi-digest') {
    // Both modes only enqueue now; the digest summary is retired and the
    // notify slots send one card at a time under the shared cap.
    const state = loadNotifyState();
    if (!state) { process.exitCode = 1; return console.log('enimerosi: notify state unreadable, queued nothing'); }
    let added;
    try { added = enqueueEnimerosiInto(state); }
    catch (error) { process.exitCode = 1; return console.log(`enimerosi: eligibility check failed (${oneLine(error.message)}), queued nothing`); }
    if (!added) return console.log('enimerosi: nothing new to queue');
    if (!dry) {
      try { await persistNotifyState(state); }
      catch (error) { console.log(`enimerosi: durable enqueue save failed (${oneLine(error.message)})`); process.exitCode = 1; }
    }
    return console.log(`enimerosi: queued ${added}`);
  }

  if (mode === 'notify') {
    const state = loadNotifyState();
    if (!state) { process.exitCode = 1; return console.log('notify: state unreadable or invalid, sent nothing'); }
    // Self-healing enqueue (see enqueueEnimerosiInto): the slot run
    // re-checks eligibility itself, so an item whose push-triggered
    // enqueue run was superseded in the concurrency queue is not lost.
    let added = 0;
    try { added = enqueueEnimerosiInto(state); }
    catch (error) { process.exitCode = 1; return console.log(`notify: eligibility check failed (${oneLine(error.message)}), sent nothing`); }
    if (added && !dry) {
      try { await persistNotifyState(state, { requireDurable: ready }); }
      catch (error) { process.exitCode = 1; return console.log(`notify: enqueue persist failed (${oneLine(error.message)}), sent nothing`); }
    }
    // Re-check topicality at send time; an item that no longer qualifies is
    // dropped and the next queued item may take this slot. A missing topic
    // number is a definite non-send decided before any reservation, so it
    // drops the item instead of blocking the queue.
    const transitionDay = validDayKey(state.transitionDay) ? state.transitionDay : NOTIFY_TRANSITION_DAY;
    const renderItem = item => {
      let rendered = null;
      if (item.kind === 'enimerosi') {
        // The notify sent log is authoritative: even if enimerosi-state.json
        // lost a save, an item recorded as sent here never goes out again.
        if (state.sent.some(entry => entry.key === item.key)) return null;
        let post = null;
        try {
          post = enimerosiEligible(file('content/enimerosi/posts.json'), loadEnimerosiState(), new Date(), transitionDay).find(p => p.id === item.refId);
        } catch { return null; }
        if (!post) return null;
        // Telegram carries the title and one correct link only; the full
        // card lives on the site.
        rendered = {
          key: 'enimerosi', method: 'sendMessage', post,
          body: { text: `<b>${post.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</b>`, parse_mode: 'HTML', reply_markup: openButton('Πάμε', absoluteUrl(post.source.url)), link_preview_options: { is_disabled: true } },
        };
      } else if (item.kind === 'weekly') {
        const payload = item.payload || {};
        if (payload.photo) rendered = { key: item.topic, method: 'sendPhoto', body: { photo: payload.photo, caption: payload.caption || '', ...(payload.button ? { reply_markup: openButton(payload.button, payload.url || SITE) } : {}) } };
        else if (payload.text) rendered = { key: item.topic, method: 'sendMessage', body: { text: payload.text, ...(payload.html ? { parse_mode: 'HTML' } : {}), link_preview_options: { is_disabled: true }, ...(payload.button ? { reply_markup: openButton(payload.button, payload.url || SITE) } : {}) } };
      } else if (item.text) {
        const title = item.text.split('\n').map(line => line.trim()).filter(Boolean).slice(0, 2).join('\n');
        rendered = { key: 'announcements', method: 'sendMessage', body: { text: title, reply_markup: openButton('Άνοιγμα', SITE) } };
      }
      if (rendered && !topics[rendered.key]) return { noTopic: true, key: rendered.key };
      return rendered;
    };
    if (dry || !ready) {
      const plan = planNotify(state);
      if (plan.action === 'send') {
        const rendered = renderItem(plan.item);
        if (rendered && !rendered.noTopic) {
          say(`notify ${plan.slotKey} · ${plan.item.key}`, rendered.body.text || rendered.body.caption || '');
          console.log(`notify: would mirror to channel ${newsChannel}`);
        }
        if (rendered && rendered.noTopic) console.log(`notify: no topic number for ${rendered.key}, would drop ${plan.item.key}`);
      }
      return console.log(`notify: ${plan.action} (${plan.reason})${plan.key ? ' ' + plan.key : ''}, sent nothing`);
    }
    // executeNotify persists the reservation durably BEFORE the Telegram
    // call, re-validates the merged state and the slot window, and only
    // then sends; the pin and the enimerosi-state mirror run as afterSent,
    // after the send itself is recorded, so their failure can no longer
    // strand a delivered message without a send record.
    const result = await executeNotify({
      state,
      render: renderItem,
      send: async rendered => {
        say(`notify · ${rendered.key}`, rendered.body.text || rendered.body.caption || '');
        const posted = await call(rendered.method, { ...where(rendered.key), ...rendered.body }, { retry: false });
        console.log('notify: posted');
        return posted;
      },
      persist: s => persistNotifyState(s, { requireDurable: true }),
      afterSent: async (rendered, posted) => {
        // Mirror the same message to the public news channel. The group
        // send above is authoritative and already recorded; a channel
        // failure is logged and fails the run visibly, never silently
        // retried (the reservation already settled as sent).
        try {
          // The channel is the broadcast face: every mirrored post also
          // promotes the discussion group, Instagram and the live app.
          const promoFooter = '\n\n💬 Ομάδα συζήτησης: https://t.me/ekab_spoudi\n📸 Instagram: https://www.instagram.com/diasostiki_spoudi/\n🚑 Εφαρμογή: ' + SITE;
          const channelBody = { ...rendered.body };
          if (typeof channelBody.text === 'string') channelBody.text += promoFooter;
          else if (typeof channelBody.caption === 'string') channelBody.caption += promoFooter;
          const mirrored = await call(rendered.method, { chat_id: newsChannel, ...channelBody }, { retry: false });
          const channelMessageId = Number(mirrored.message_id);
          if (!Number.isSafeInteger(channelMessageId)) throw new Error('channel mirror returned a non-numeric message id');
          console.log(`notify: mirrored to channel ${newsChannel} message ${channelMessageId}`);
          const entry = state.sent.find(e => e.messageId === posted.message_id);
          if (entry) { entry.channelMessageId = channelMessageId; await persistNotifyState(state, { requireDurable: true }); }
          if (rendered.post && rendered.post.importance === 'sos') {
            await call('pinChatMessage', { chat_id: newsChannel, message_id: channelMessageId, disable_notification: true });
          }
        } catch (error) {
          console.log(`notify: channel mirror failed (${oneLine(error.message)}); group send stands, channel copy missing`);
          process.exitCode = 1;
        }
        if (rendered.post && rendered.post.importance === 'sos') {
          await call('pinChatMessage', { chat_id: channel, message_id: posted.message_id, disable_notification: true });
        }
        if (rendered.post) {
          const enimerosiState = loadEnimerosiState();
          enimerosiState.sent[rendered.post.id] = { sentAt: new Date().toISOString(), messageId: posted.message_id };
          await persistEnimerosiState(enimerosiState);
        }
      },
      log: message => console.log(message),
    });
    const rawMessageId = Number(result.messageId);
    const safeMessageId = Number.isSafeInteger(rawMessageId) ? rawMessageId : null;
    console.log(`notify: ${result.action} (${result.reason})${result.key ? ' ' + result.key : ''}${result.slotKey ? ' slot ' + result.slotKey : ''}${safeMessageId ? ' message ' + safeMessageId : ''}`);
    if (result.action === 'blocked' || result.action === 'sent-unrecorded') process.exitCode = 1;
    return;
  }

  // Human reconciliation of an uncertain reservation: the only way a
  // blocked queue moves again. The owner checks the Telegram topic by eye
  // first — message present -> --outcome=sent with its real id; message
  // absent and still wanted -> --outcome=not-sent releases the reservation
  // and the item waits for a later slot within its window; message absent
  // and no longer wanted -> --outcome=drop. Nothing here resends anything,
  // and nothing is recorded without --apply (the workflow adds it only
  // when dry_run is false).
  if (mode === 'notify-reconcile') {
    const state = loadNotifyState();
    if (!state) { process.exitCode = 1; return console.log('notify-reconcile: state unreadable or invalid, changed nothing'); }
    const arg = name => {
      const found = process.argv.find(a => a.startsWith(`--${name}=`));
      return found ? found.slice(name.length + 3) : null;
    };
    const key = arg('key'), outcome = arg('outcome'), messageId = arg('message-id'), reason = arg('reason');
    if (!key || !outcome) {
      console.log(`notify-reconcile: ${state.reservations.length} reservation(s) awaiting reconciliation`);
      for (const r of state.reservations) console.log(`  ${r.key} · slot ${r.slotKey} · reserved ${r.reservedAt || '?'} · attempt ${r.attemptId || '?'}`);
      return console.log('notify-reconcile: re-run with --key=<key> --outcome=sent --message-id=<id>, --outcome=not-sent, or --outcome=drop --reason=<reason> (plus --apply to record)');
    }
    const reservation = state.reservations.find(entry => entry.key === key);
    if (!reservation) { process.exitCode = 1; return console.log(`notify-reconcile: no reservation for ${oneLine(key)}`); }
    if (outcome === 'sent' && (!messageId || Number.isNaN(Number(messageId)))) {
      process.exitCode = 1;
      return console.log('notify-reconcile: --message-id=<id> is required for outcome=sent');
    }
    if (!['sent', 'not-sent', 'drop'].includes(outcome)) {
      process.exitCode = 1;
      return console.log(`notify-reconcile: unknown outcome ${oneLine(outcome)}`);
    }
    console.log(`notify-reconcile: ${key} reserved ${reservation.reservedAt || '?'} for slot ${reservation.slotKey} (attempt ${reservation.attemptId || '?'}) -> ${outcome}${outcome === 'sent' ? ` (message ${messageId})` : ''}`);
    if (dry || !process.argv.includes('--apply')) return console.log('notify-reconcile: dry run, add --apply to record it');
    let done = false;
    if (outcome === 'sent') done = markReservationSent(state, key, Number(messageId));
    else if (outcome === 'not-sent') done = releaseReservation(state, key);
    else done = reconcileReservation(state, key, { sent: false, reason: reason || 'reconciled-not-sent' });
    if (!done) { process.exitCode = 1; return console.log(`notify-reconcile: no reservation for ${oneLine(key)}`); }
    await persistNotifyState(state, { requireDurable: durableConfigured });
    if (outcome === 'sent' && key.startsWith('enimerosi:')) {
      const enimerosiState = loadEnimerosiState();
      enimerosiState.sent[key.slice('enimerosi:'.length)] = { sentAt: new Date().toISOString(), messageId: Number(messageId) };
      await persistEnimerosiState(enimerosiState);
    }
    return console.log(`notify-reconcile: recorded ${key} as ${outcome}`);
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

  // Sunday: rotating promotion on the public channel — each week spotlights
  // one of the three homes (live app, discussion group, Instagram) and
  // always links all three, so the channel keeps recycling its audience.
  if (isSunday) {
    const newsChannel = process.env.TELEGRAM_NEWS_CHANNEL || '@diasostiki_spoudi';
    const weekIndex = Math.floor(day / 7) % 3;
    const promos = [
      `🚑 Η εφαρμογή «Διασωστική Σπουδή» είναι δωρεάν: ύλη, εργαλεία και ενημέρωση για σπουδαστές και διασώστες.\nΆνοιξέ την: ${SITE}\n💬 Ομάδα: https://t.me/ekab_spoudi\n📸 Instagram: https://www.instagram.com/diasostiki_spoudi/`,
      `💬 Στην ομάδα της Διασωστικής Σπουδής συζητάμε εξετάσεις, πρακτικές και απορίες — έλα κι εσύ: https://t.me/ekab_spoudi\n🚑 Εφαρμογή: ${SITE}\n📸 Instagram: https://www.instagram.com/diasostiki_spoudi/`,
      `📸 Στο Instagram ανεβάζουμε πρώτες βοήθειες, εργαλεία και quiz κάθε εβδομάδα: https://www.instagram.com/diasostiki_spoudi/\n🚑 Εφαρμογή: ${SITE}\n💬 Ομάδα: https://t.me/ekab_spoudi`,
    ];
    try {
      await call('sendMessage', { chat_id: newsChannel, text: promos[weekIndex], link_preview_options: { is_disabled: true } });
      console.log('quiz: posted Sunday channel promo');
    } catch (e) { console.log(`quiz: could not post Sunday channel promo, ${logSafe(e)}`); }
  }

  if (posted) writeState({ day, kind: format, messageId: posted.message_id }, clearedWeekly);
}

if (process.argv[1] && process.argv[1].endsWith('post.mjs')) {
  main().catch(e => {
    console.error(logSafe(e));
    process.exit(1);
  });
}
