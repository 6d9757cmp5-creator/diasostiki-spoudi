/* What goes to the channel is checked here before anything is sent.

   Run: node --test tools/telegram/post.test.mjs
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  isoWeek, announceText, changesText, tipText, quizPool, quizOfDay, quizMeta, flashcardOfDay,
  introOfDay, decoratedQuestion, labelledQuestion, trueFalseOfDay, mistakeOfDay, flashcardText, statsText,
  LIMITS, SITE, photoChapters, photoQuizOfDay, APP_LINK, BOT_COMMANDS, NARROWER_SCOPES, listsToClear, SCOPES_TO_SET, LANGUAGES_TO_SET, listsToSet, scopeName,
  enimerosiSelection, enimerosiText, durablePutState} from './post.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => JSON.parse(readFileSync(join(ROOT, ...f.split('/')), 'utf8'));
const tips = read('tools/telegram/tips.json');
const version = read('version.json');
const bank = read('content/saek/exam-bank.json');
const mcq = read('content/saek/exam-mcq.json');

test('every tip has a title and a text, without emoji or capitals', () => {
  assert.ok(tips.length >= 4, 'fewer than four tips means the rotation repeats within a month');
  for (const tip of tips) {
    assert.ok(String(tip.title).trim().length > 0, 'a tip with no title');
    assert.ok(String(tip.text).trim().length > 20, `tip "${tip.title}" is too short to be useful`);
    assert.ok(!/\p{Extended_Pictographic}/u.test(`${tip.title} ${tip.text}`), `emoji in "${tip.title}"`);
    assert.ok(!/\b[Α-ΩΆΈΉΊΌΎΏ]{4,}\b/u.test(tip.title), `capitals in "${tip.title}"`);
  }
  for (let week = 1; week <= 53; week++) assert.ok(tipText(tips, week).length <= LIMITS.text);
});

test('isoWeek answers a week between 1 and 53', () => {
  for (const day of ['2026-01-01', '2026-06-15', '2026-12-31', '2027-01-04']) {
    const week = isoWeek(new Date(`${day}T12:00:00Z`));
    assert.ok(week >= 1 && week <= 53, `${day} gave week ${week}`);
  }
});

test('a new announce is a post, once', () => {
  assert.ok(announceText({ announce: 'Νέα ενότητα.' }, { announce: '' }).includes('Νέα ενότητα.'));
  assert.equal(announceText({ announce: 'Νέα ενότητα.' }, { announce: 'Νέα ενότητα.' }), '',
    'the same announce went out again because only the version moved');
  assert.equal(announceText({ announce: '  ' }, {}), '');
  const a = String(version.announce || '');
  assert.ok(a.length <= 600 && !/\p{Extended_Pictographic}/u.test(a), 'the current announce is long or has emoji');
});

test('small changes are a short comment, without version numbers, and only what is new', () => {
  const before = { notes: '1.0.1 — Παλιά αλλαγή.' };
  const now = { notes: '1.0.1 — Παλιά αλλαγή.\n1.0.2 — Νέο κουμπί στο μενού. Και μια δεύτερη πρόταση.' };
  assert.equal(changesText(now, before), 'Μικρές αλλαγές:\n- Νέο κουμπί στο μενού');
  assert.equal(changesText(before, before), '');
  assert.equal(changesText(now, null), '', 'without the previous file nothing can be called new');
});

test('the quiz pool fits Telegram and every day lands on a real question', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  assert.ok(pool.length >= 100, `only ${pool.length} questions fit, the rotation would repeat too soon`);
  const seen = new Set();
  for (let day = 20000; day < 20000 + pool.length; day++) {
    const q = quizOfDay(pool, day);
    seen.add(q.id);
    assert.ok(q.question.length <= LIMITS.question);
    assert.ok(q.options.length >= 2 && q.options.length <= 10);
    assert.ok(q.options.every(o => o.length <= LIMITS.option));
    assert.equal(new Set(q.options).size, q.options.length, `${q.id}: two options read the same`);
    assert.equal(q.options[q.correct], pool.find(i => i.id === q.id).answer, `${q.id}: the marked answer is not the bank's answer`);
    assert.ok(q.explanation.length <= LIMITS.explanation);
    assert.ok(q.href.startsWith(SITE));
  }
  assert.equal(seen.size, pool.length, 'some questions never come up');
});

test('the correct answer does not always sit in the same place', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const places = new Set(Array.from({ length: 30 }, (_, d) => quizOfDay(pool, 20000 + d).correct));
  assert.ok(places.size >= 3);
});

test('a question knows its real, measured place in the bank', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const q = quizOfDay(pool, 20000);
  const meta = quizMeta(pool, q);
  assert.equal(meta.total, pool.length);
  assert.ok(meta.position >= 1 && meta.position <= pool.length);
  assert.equal(pool[meta.position - 1].id, q.id);
});

test('the flashcard never repeats the same day\'s poll question', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  for (let day = 20000; day < 20000 + pool.length; day++) {
    const q = quizOfDay(pool, day);
    const f = flashcardOfDay(pool, day);
    assert.notEqual(f.id, q.id, `day ${day}: the flashcard picked the same question as the quiz`);
    assert.ok(f.question.length > 0 && f.answer.length > 0);
    assert.ok(f.explanation.length <= LIMITS.explanation);
    assert.ok(f.href.startsWith(SITE));
  }
});

test('the daily opening rotates, in plain Greek, without emoji or capitals', () => {
  const seen = new Set(Array.from({ length: 10 }, (_, d) => introOfDay(d)));
  assert.ok(seen.size >= 3, 'the opening barely changes');
  for (const line of seen) {
    assert.ok(!/\p{Extended_Pictographic}/u.test(line), `emoji in "${line}"`);
    assert.ok(!/\b[Α-ΩΆΈΉΊΌΎΏ]{4,}\b/u.test(line), `capitals in "${line}"`);
  }
});

test('the decorated question always fits Telegram, and still names the real question', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  for (let day = 20000; day < 20000 + 40; day++) {
    const q = quizOfDay(pool, day);
    const meta = quizMeta(pool, q);
    const text = decoratedQuestion(q, meta, day);
    assert.ok(text.length <= LIMITS.question);
    assert.ok(text.includes(q.question));
  }
});

test('a decoration that would not fit is dropped, never the question itself', () => {
  const longQuestion = 'Ε'.repeat(LIMITS.question);
  const text = decoratedQuestion({ question: longQuestion, difficulty: 2 }, { position: 1, total: 1 }, 0);
  assert.equal(text, longQuestion);
});

test('the flashcard message hides the answer behind a spoiler and escapes HTML', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const f = flashcardOfDay(pool, 20001);
  const meta = quizMeta(pool, f);
  const text = flashcardText(f, meta, 20001);
  assert.ok(text.includes('<tg-spoiler>') && text.includes('</tg-spoiler>'));
  assert.ok(text.includes(f.question) || text.length <= LIMITS.question, 'the question is missing');
  const withAmpersand = flashcardText({ ...f, answer: 'A & B < C' }, meta, 20001);
  assert.ok(withAmpersand.includes('A &amp; B &lt; C'));
});

test('the true/false pick is always one real answer against one real wrong option, never a rewritten statement', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const places = new Set();
  for (let day = 20000; day < 20000 + 40; day++) {
    const q = trueFalseOfDay(pool, day);
    const item = pool.find(i => i.id === q.id);
    assert.equal(q.options.length, 2);
    assert.equal(q.options[q.correct], item.answer, `${q.id}: the marked answer is not the bank's answer`);
    const other = q.options[1 - q.correct];
    assert.ok(item.wrong.includes(other), `${q.id}: "${other}" is not one of the bank's own wrong options`);
    assert.ok(q.explanation.length <= LIMITS.explanation);
    places.add(q.correct);
  }
  assert.ok(places.size === 2, 'the real answer always lands in the same slot');
});

test('true/false never picks the same item the quiz or flashcard already used that day', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  for (let day = 20000; day < 20000 + pool.length; day++) {
    const q = quizOfDay(pool, day);
    const f = flashcardOfDay(pool, day);
    const tf = trueFalseOfDay(pool, day);
    assert.notEqual(tf.id, q.id, `day ${day}: true/false repeated the quiz's own question`);
    assert.notEqual(tf.id, f.id, `day ${day}: true/false repeated the flashcard's own question`);
  }
});

test('"find the mistake" always marks one of the quiz\'s own wrong options, and explains the real answer', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  for (let day = 20000; day < 20000 + 40; day++) {
    const q = mistakeOfDay(pool, day);
    const item = pool.find(i => i.id === q.id);
    assert.equal(q.options.length, 4);
    assert.ok(item.wrong.includes(q.options[q.correct]), `${q.id}: the marked "mistake" is not one of the bank's own wrong options`);
    assert.notEqual(q.options[q.correct], item.answer, `${q.id}: the real answer was marked as the mistake`);
    assert.ok(q.explanation.includes(item.answer.replace(/[.·]$/, '')), `${q.id}: the explanation does not name the real answer`);
    assert.ok(q.explanation.length <= LIMITS.explanation);
  }
});

test('labelledQuestion uses the given label instead of the rotating intro, and still respects the limit', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const q = quizOfDay(pool, 20000);
  const meta = quizMeta(pool, q);
  const text = labelledQuestion('Βρες το λάθος', q, meta);
  assert.ok(text.startsWith('Βρες το λάθος —'));
  assert.ok(text.includes(q.question));
  assert.ok(text.length <= LIMITS.question);
  const longQuestion = 'Ε'.repeat(LIMITS.question);
  assert.equal(labelledQuestion('Βρες το λάθος', { question: longQuestion, difficulty: 2 }, { position: 1, total: 1 }), longQuestion);
});

test('stats after the quiz read back only real numbers, and say nothing when nobody voted', () => {
  const q = { correct: 1 };
  assert.equal(statsText(null, q), '');
  assert.equal(statsText({ total_voter_count: 0, options: [] }, q), '');
  const text = statsText({ total_voter_count: 10, options: [{ voter_count: 2 }, { voter_count: 8 }] }, q);
  assert.equal(text, 'Χθες απάντησαν 10 άτομα, 80% σωστά.');
  const one = statsText({ total_voter_count: 1, options: [{ voter_count: 0 }, { voter_count: 1 }] }, q);
  assert.equal(one, 'Χθες απάντησαν 1 άτομο, 100% σωστά.');
});

test('the picture question picks a chapter that really has a photo, and credits it', () => {
  const review = {
    assets: {
      drawing: { filename: 'a.svg', title: 'Σχέδιο' },
      photo: { filename: 'real-01-02.jpg', title: 'Οστά', caption: 'Πρόσθια όψη.', author: 'Αντιγόνη', license: 'Public domain' },
    },
    placements: { '01-01': ['drawing'], '01-02': ['drawing', 'photo'] },
  };
  assert.deepEqual(photoChapters(review), { '01-02': 'photo' }, 'a chapter with only an SVG is left out');

  const pool = [
    { id: 'a', courseId: '01', chapter: '1', question: 'Χωρίς εικόνα;', answer: 'Ναι', wrong: ['Όχι'], course: 'Ανατομία', chapterTitle: 'Κ1', href: 'x.html' },
    { id: 'b', courseId: '01', chapter: '2', question: 'Τι δείχνει;', answer: 'Οστά', wrong: ['Μύες'], course: 'Ανατομία', chapterTitle: 'Κ2', href: 'y.html' },
  ];
  const q = photoQuizOfDay(pool, review, 0);
  assert.equal(q.id, 'b', 'only the chapter with a photo can be picked');
  assert.match(q.photo, /\/assets\/education\/real-01-02\.jpg$/);
  assert.match(q.caption, /Αντιγόνη · Public domain/, 'the credit comes from the image, not from us');
  assert.equal(q.options[q.correct], 'Οστά');
  assert.equal(photoQuizOfDay(pool, { assets: {}, placements: {} }, 0), null, 'no photos, no question');
});

test('a photo whose name is not plain ASCII is skipped, so the URL we hand Telegram always works', () => {
  const review = {
    assets: { greek: { filename: 'Ανατομία.png', title: 'Τ' }, plain: { filename: 'real-01-02.jpg', title: 'Τ' } },
    placements: { '01-01': ['greek'], '01-02': ['plain'] },
  };
  assert.deepEqual(photoChapters(review), { '01-02': 'plain' });
});

test('the daily post carries a button that opens the app inside Telegram', () => {
  assert.equal(APP_LINK, 'https://t.me/ekab_spoudi_bot/app');
  assert.match(APP_LINK, /^https:\/\/t\.me\/[a-z0-9_]+\/[a-z0-9_]+$/i,
    'a direct-link Mini App, not a plain web address, or it opens in a browser instead of in the chat');
});

/* When a student types "/" Telegram shows only the commands the bot has registered. A command the bot
   answers but never announces is invisible: nobody can guess it. This keeps the two lists in step. */
test('every command the bot answers is shown in the menu when you type /', async () => {
  const bot = await import('../../workers/answer-grader/telegram-bot.mjs');
  const shown = BOT_COMMANDS.map(c => c.command); assert.deepEqual(shown, ['app','oros','quiz','exams','site','ask','lathos','help','myid','start','nea','ektakta','thema']);
  // Everything the bot answers is announced. A student cannot guess a command the menu does not list.
  const answered = [...Object.keys(bot.REPLIES), 'oros', 'lathos', 'nea', 'ektakta', 'thema', 'myid', 'start'];
  for (const command of answered) {
    assert.ok(shown.includes(command), `το /${command} απαντά αλλά δεν εμφανίζεται στο μενού`);
  }
  for (const command of shown) {
    const replies = Boolean(bot.commandReply('/' + command, 1)) || bot.termQuery('/' + command) !== null
      || bot.reportQuery('/' + command) !== null || bot.feedQuery('/' + command) !== null;
    assert.ok(replies, `το /${command} εμφανίζεται στο μενού αλλά το bot δεν απαντά`);
  }
});

test('every command in the menu answers only the person who asked', () => {
  for (const c of BOT_COMMANDS) assert.equal(c.is_ephemeral, true, `το /${c.command} θα απαντούσε σε όλη την ομάδα`);
});

test('a Telegram command name is valid: lowercase letters, digits and underscores, 1-32 characters', () => {
  for (const c of BOT_COMMANDS) {
    assert.match(c.command, /^[a-z0-9_]{1,32}$/, `μη έγκυρο όνομα εντολής: ${c.command}`);
    assert.ok(c.description.length >= 1 && c.description.length <= 256, `μη έγκυρη περιγραφή: ${c.command}`);
  }
});

/* Μια παλιά λίστα σε στενότερο σκοπό κρύβει τη νέα: μέσα στην ομάδα φαίνονταν μόνο τρεις εντολές ενώ
   ο λογαριασμός διαχειριστή έβλεπε άλλες. Καθαρίζονται όλοι οι σκοποί που μπορούν να το κάνουν. */
test('every scope that can hide the command list is cleared', () => {
  const scopes = NARROWER_SCOPES(-1006059116155);
  const types = scopes.map(s => s.type);
  for (const type of ['all_private_chats', 'all_group_chats', 'all_chat_administrators', 'chat', 'chat_administrators']) {
    assert.ok(types.includes(type), `ο σκοπός ${type} θα μπορούσε να κρύψει τις εντολές`);
  }
  for (const s of scopes.filter(s => s.type === 'chat' || s.type === 'chat_administrators')) {
    assert.equal(s.chat_id, -1006059116155, 'ο σκοπός συνομιλίας χρειάζεται το chat_id της ομάδας');
  }
  assert.equal(NARROWER_SCOPES(null).some(s => 'chat_id' in s), false, 'χωρίς ομάδα, κανένας σκοπός συνομιλίας');
});

/* Το Telegram διαλέγει λίστα εντολών και ανά γλώσσα συσκευής. Μια παλιά ελληνική λίστα κέρδιζε σε κάθε
   ελληνικό κινητό, γι' αυτό φαίνονταν μόνο τρεις εντολές ενώ η γενική λίστα είχε εννιά. */
test('the cleanup covers Greek, and every scope, not just the general list', () => {
  const targets = listsToClear(-1006059116155);
  const greekEverywhere = targets.filter(t => t.language_code === 'el');
  assert.ok(greekEverywhere.some(t => !t.scope), 'η γενική ελληνική λίστα');
  for (const type of ['all_group_chats', 'all_private_chats', 'all_chat_administrators', 'chat', 'chat_administrators']) {
    assert.ok(greekEverywhere.some(t => t.scope && t.scope.type === type), `η ελληνική λίστα για ${type}`);
    assert.ok(targets.some(t => t.scope && t.scope.type === type && !t.language_code), `η λίστα χωρίς γλώσσα για ${type}`);
  }
  assert.equal(targets.some(t => !t.scope && !t.language_code), false,
    'ποτέ δεν σβήνουμε τη γενική λίστα: αυτή είναι που θέλουμε να ισχύει');
});

test('the same list is written to every scope, so no scope can show a different one', () => {
  const set = SCOPES_TO_SET(-1006059116155);
  assert.ok(set.some(s => s === undefined), 'και η γενική λίστα');
  for (const type of ['all_private_chats', 'all_group_chats', 'all_chat_administrators', 'chat', 'chat_administrators']) {
    assert.ok(set.some(s => s && s.type === type), `λείπει ο σκοπός ${type}`);
  }
  // Κάθε σκοπός στον οποίο γράφουμε πρέπει να είναι και στους σκοπούς που καθαρίζουμε πρώτα,
  // αλλιώς θα έμενε παλιά λίστα σε κάποια γλώσσα του.
  const cleared = listsToClear(-1006059116155);
  for (const scope of set.filter(Boolean)) {
    assert.ok(cleared.some(t => t.scope && t.scope.type === scope.type),
      `ο σκοπός ${scope.type} γράφεται αλλά δεν καθαρίζεται ανά γλώσσα`);
  }
});


/* Απλό μέλος και διαχειριστής πρέπει να βλέπουν τις ίδιες 10 εντολές: η ίδια λίστα γράφεται σε κάθε σκοπό, χωρίς γλώσσα και σε el/en, ώστε καμία παλιά λίστα να μη σκεπάζει. */
test('the same 10 commands are written in el and en for every scope', () => {
  assert.equal(BOT_COMMANDS.length, 13, 'καμία εντολή δεν σβήνεται');
  assert.deepEqual([...LANGUAGES_TO_SET], ['el', 'en']);
  const lists = listsToSet(-1006059116155);
  assert.equal(lists.length, 18, '6 σκοποί επί χωρίς γλώσσα, el και en');
  for (const scope of ['default', 'all_private_chats', 'all_group_chats', 'all_chat_administrators', 'chat', 'chat_administrators']) {
    for (const language of [undefined, 'el', 'en']) {
      assert.ok(lists.some((l) => scopeName(l.scope) === scope && l.language_code === language), `λείπει η λίστα ${scope}/${language ?? 'χωρίς γλώσσα'}`);
    }
  }
  for (const list of lists.filter((l) => l.scope?.chat_id)) assert.equal(list.scope.chat_id, -1006059116155);
});

test('enimerosi eligibility: important only, once, transition day gates the backlog', () => {
  const topics = read('tools/telegram/topics.json');
  assert.equal(topics.announcements, 5);
  assert.equal(topics.enimerosi, 14);
  const data = read('content/enimerosi/posts.json');
  // Before the 2026-12-17 decongestion transition nothing is queued.
  assert.deepEqual(enimerosiSelection(data, { sent: {} }, new Date('2026-12-14T10:00:00+02:00')), []);
  const fresh = { ...data, posts: data.posts.map(post => ({ ...post, publishedAt: '2026-12-17' })) };
  const now = new Date('2026-12-17T10:00:00+02:00');
  const picked = enimerosiSelection(fresh, { sent: {} }, now);
  assert.ok(picked.length >= 1);
  assert.ok(picked.every(post => post.telegram && (post.importance === 'high' || post.importance === 'sos' || post.pinReason)));
  const sent = { sent: Object.fromEntries(picked.map(post => [post.id, { sentAt: now.toISOString() }])) };
  assert.deepEqual(enimerosiSelection(fresh, sent, now), []);
  // The transition day gates the backlog: posts published before it never
  // queue — with one narrow exception: an unsent deadline card whose
  // deadline is still in the future stays eligible (a deadline notice is
  // timely until its deadline). A post published on the transition day does.
  const late = { ...data, updatedAt: '2026-12-17', posts: data.posts.map(post => ({ ...post, telegram: post.id === 'asep-5k2023-dikaiologitika-2026' || post.id === 'mypraktiki-saek-2026' ? true : post.telegram })) };
  const pickedLate = enimerosiSelection(late, { sent: {} }, now).map(post => post.id);
  assert.ok(pickedLate.includes('asep-5k2023-dikaiologitika-2026'), 'future-deadline card queues despite pre-transition source date');
  assert.ok(!pickedLate.includes('mypraktiki-saek-2026'), 'non-deadline backlog stays gated');
  assert.ok(!pickedLate.includes('erc-guidelines-2025'));
  // Once its deadline has passed, the exception no longer applies.
  const afterDeadline = enimerosiSelection(late, { sent: {} }, new Date('2026-12-24T10:00:00+02:00')).map(post => post.id);
  assert.ok(!afterDeadline.includes('asep-5k2023-dikaiologitika-2026'), 'past-deadline card never queues');
  // A timely event card (event today or ahead) queues despite a pre-transition
  // source date, like a future-deadline card; once the event is over it does not.
  const eventLate = { ...data, posts: data.posts.map(post => post.id === 'venizeleio-stasi-ergasias-2026' ? { ...post, telegram: true } : post) };
  const eventNow = new Date('2026-12-21T12:30:00+02:00');
  assert.ok(enimerosiSelection(eventLate, { sent: {} }, eventNow).map(post => post.id).includes('venizeleio-stasi-ergasias-2026'), 'timely event queues despite pre-transition source date');
  assert.ok(!enimerosiSelection(eventLate, { sent: {} }, new Date('2026-12-23T12:30:00+02:00')).map(post => post.id).includes('venizeleio-stasi-ergasias-2026'), 'finished event never queues');
  const onDay = { ...late, posts: late.posts.map(post => post.id === 'asep-5k2023-dikaiologitika-2026' ? { ...post, publishedAt: '2026-12-17' } : post) };
  assert.ok(enimerosiSelection(onDay, { sent: {} }, now).map(post => post.id).includes('asep-5k2023-dikaiologitika-2026'));
  const text = enimerosiText(picked[0]);
  assert.match(text, /<b>.+<\/b>/);
  assert.match(text, /Πηγή: /);
  assert.doesNotMatch(text, /Πάμε: https:\/\//); assert.doesNotMatch(text, / — https:\/\//);
});

test('durable state verify tolerates a lagging read-back and a concurrent merge', async () => {
  const b64 = t => Buffer.from(t, 'utf8').toString('base64');
  const jsonRes = (status, obj) => ({ status, json: async () => obj });
  const makeFetch = reads => {
    let getCount = 0;
    return async (url, init = {}) => {
      if (init.method === 'PUT') return jsonRes(200, {});
      getCount += 1;
      const text = reads[Math.min(getCount - 1, reads.length - 1)];
      return jsonRes(200, { sha: 'abc', content: b64(text) });
    };
  };
  const ours = '{"sent":[{"key":"a","channelMessageId":9}]}\n';
  const stale = '{"sent":[{"key":"a"}]}\n';
  // First GET (pre-PUT head) stale, first verify read stale, second fresh.
  const lagging = makeFetch([stale, stale, ours]);
  const saved = await durablePutState({ token: 't', repo: 'r', fetchImpl: lagging }, 'tools/telegram/notify-state.json', ours);
  assert.equal(saved, ours);
  // Concurrent merge advanced the file after our PUT: remote contains ours.
  const advanced = '{"sent":[{"key":"a","channelMessageId":9},{"key":"b"}]}\n';
  const merge = (localText, remoteText) => {
    const local = JSON.parse(localText); const remote = JSON.parse(remoteText);
    for (const e of local.sent) { const r = remote.sent.find(x => x.key === e.key); if (!r) remote.sent.push(e); else if (r.channelMessageId == null && e.channelMessageId != null) r.channelMessageId = e.channelMessageId; }
    return JSON.stringify(remote) + '\n';
  };
  const concurrent = makeFetch([stale, advanced, advanced, advanced]);
  const saved2 = await durablePutState({ token: 't', repo: 'r', fetchImpl: concurrent }, 'tools/telegram/notify-state.json', ours, merge);
  assert.equal(saved2, ours);
  // A genuinely different remote still fails closed.
  const foreign = makeFetch([stale, '{"sent":[{"key":"z"}]}\n']);
  await assert.rejects(
    durablePutState({ token: 't', repo: 'r', fetchImpl: foreign }, 'tools/telegram/notify-state.json', ours, merge),
    /read-back mismatch/);
});


test('Telegram dispatch targets only the active discussion group', () => {
  const source = readFileSync(new URL('./post.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /TELEGRAM_NEWS_CHANNEL|newsChannel|channel mirror failed/);
  assert.match(source, /greeting: posted to group/);
  assert.match(source, /chat_id: channel/);
});
