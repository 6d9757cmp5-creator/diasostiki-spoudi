// What the bot replies to a Telegram command, checked without any network call.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandReply, replyPayload, welcomePayload, moderationAction, penaltyFor, commandToTidy, SITE, GROUP_ANONYMOUS_BOT_ID, findTerms, termReply, termQuery, inlineResults, feedQuery, feedReply} from './telegram-bot.mjs';

test('commandReply answers the three known commands', () => {
  assert.ok(commandReply('/site').includes(SITE), 'the site command links the app');
  assert.ok(commandReply('/quiz').includes(SITE + 'practice.html'), 'the quiz command links the practice page');
  assert.ok(commandReply('/help').length > 0);
});

test('/start welcomes and /myid still gives the user id', () => {
  const start = commandReply('/start', 42);
  assert.ok(start.includes('Διασωστική Σπουδή'), 'start names the group');
  assert.ok(start.includes(SITE), 'start links the app');
  for (const cmd of ['/app', '/quiz', '/exams', '/help']) assert.ok(start.includes(cmd), 'start lists ' + cmd);
  assert.equal(commandReply('/myid', 42), 'Το Telegram user ID σου είναι: 42');
  assert.notEqual(start, commandReply('/myid', 42));
});

test('commandReply handles @botname mentions correctly', () => {
  assert.equal(commandReply('/site@ekab_spoudi_bot'), commandReply('/site'), 'the command still answers with its own @mention');
  assert.equal(commandReply('/site@some_other_bot'), null, 'a command addressed to another bot is not this bot\'s to answer');
});

test('commandReply ignores anything that is not one of its own commands', () => {
  assert.equal(commandReply('/unknown'), null);
  assert.equal(commandReply('γεια σου'), null, 'plain text is never answered');
  assert.equal(commandReply(''), null);
  assert.equal(commandReply(undefined), null);
  assert.equal(commandReply('/site extra words'), null, 'a command is not a sentence that happens to start with one');
});

test('replyPayload never answers a bot or a message with nothing to answer', () => {
  assert.equal(replyPayload({}), null);
  assert.equal(replyPayload({ message: { text: 'γεια', chat: { id: 1 }, message_id: 2 } }), null);
  assert.equal(replyPayload({ message: { text: '/site', chat: { id: 1 }, message_id: 2, from: { is_bot: true } } }), null,
    'a bot is never answered, even one that types a real command');
});

test('replyPayload builds a reply addressed to the right chat and message', () => {
  const plain = replyPayload({ message: { text: '/site', chat: { id: 1 }, message_id: 7 } });
  assert.deepEqual(plain, { chat_id: 1, text: commandReply('/site'), reply_to_message_id: 7 });
});

test('replyPayload keeps the reply inside the topic it was asked in', () => {
  const inTopic = replyPayload({
    message: { text: '/quiz', chat: { id: 1 }, message_id: 9, is_topic_message: true, message_thread_id: 6 },
  });
  assert.equal(inTopic.message_thread_id, 6, 'a command asked inside a topic is answered in the same topic');
});

test('welcomePayload greets a single new human member', () => {
  const update = { message: { chat: { id: 42 }, message_id: 1, new_chat_members: [{ id: 7, first_name: 'Νίκος', is_bot: false }] } };
  const p = welcomePayload(update);
  assert.ok(p, 'returns a payload');
  assert.equal(p.chat_id, 42);
  assert.ok(p.text.includes('Νίκος'), 'greets by first name');
  assert.ok(p.text.includes(SITE), 'includes the site URL');
});

test('welcomePayload greets multiple new members', () => {
  const update = { message: { chat: { id: 1 }, message_id: 2, new_chat_members: [
    { id: 1, first_name: 'Άννα', is_bot: false },
    { id: 2, first_name: 'Πέτρος', is_bot: false },
  ]}};
  const p = welcomePayload(update);
  assert.ok(p.text.includes('Άννα'), 'includes first member name');
  assert.ok(p.text.includes('Πέτρος'), 'includes second member name');
});

test('welcomePayload skips bots joining the group', () => {
  const update = { message: { chat: { id: 1 }, message_id: 3, new_chat_members: [{ id: 99, first_name: 'SomeBot', is_bot: true }] } };
  assert.equal(welcomePayload(update), null, 'bots are not welcomed');
});

test('welcomePayload returns null for non-join messages', () => {
  assert.equal(welcomePayload({ message: { text: '/site', chat: { id: 1 }, message_id: 4 } }), null);
  assert.equal(welcomePayload({}), null);
});

test('replyPayload answers the group anonymous-admin sender, but not other bots', () => {
  const base = { chat: { id: -100 }, message_id: 9, is_topic_message: true, message_thread_id: 2, text: '/help@ekab_spoudi_bot' };
  const anon = replyPayload({ message: { ...base, from: { id: GROUP_ANONYMOUS_BOT_ID, is_bot: true } } });
  assert.ok(anon && anon.message_thread_id === 2, 'a command from the anonymous-admin sender is answered in its topic');
  assert.equal(replyPayload({ message: { ...base, from: { id: 555, is_bot: true } } }), null, 'other bots are still ignored');
});

test('moderationAction deletes invite links and spam, never bots or ordinary messages', () => {
  const msg = (text, from = { id: 5, is_bot: false }) => ({ message: { chat: { id: -100 }, message_id: 7, text, from } });
  assert.deepEqual(moderationAction(msg('γίνε μέλος εδώ https://t.me/+AbCdEf')), { chat_id: -100, message_id: 7, user_id: 5 });
  assert.deepEqual(moderationAction(msg('Win big at the casino now')), { chat_id: -100, message_id: 7, user_id: 5 });
  assert.equal(moderationAction(msg('Πώς μετράμε την πίεση στο ΕΚΑΒ;')), null, 'an ordinary question is left alone');
  assert.equal(moderationAction(msg('https://example.org/άρθρο')), null, 'an ordinary link is left alone');
  assert.equal(moderationAction(msg('t.me/+AbCdEf', { id: 99, is_bot: true })), null, 'bots are never moderated');
  assert.equal(moderationAction({ message: { chat: { id: -100 }, message_id: 8 } }), null, 'a service message has no text to judge');
});

test('moderation matches Greek words as whole words and escalates the penalty', () => {
  const msg = text => ({ message: { chat: { id: -100 }, message_id: 1, text, from: { id: 5, is_bot: false } } });
  assert.ok(moderationAction(msg('παίζω στοίχημα απόψε')), 'a Greek gambling word as a whole word');
  assert.ok(moderationAction(msg('καζίνο online')), 'a Greek word at the start of the text');
  assert.equal(moderationAction(msg('ο καζινομάνος φίλος μου')), null, 'a longer Greek word is not matched');
  assert.deepEqual(penaltyFor(1), { kind: 'warn' });
  assert.deepEqual(penaltyFor(2), { kind: 'mute', seconds: 600 });
  assert.deepEqual(penaltyFor(3), { kind: 'mute', seconds: 400 * 86400 });
  assert.deepEqual(penaltyFor(9), { kind: 'mute', seconds: 400 * 86400 });
});

test('commandToTidy removes a group command after the answer, never a private chat or a plain message', () => {
  const grp = (text, from = { id: 5, is_bot: false }) => ({ message: { chat: { id: -100, type: 'supergroup' }, message_id: 11, text, from } });
  assert.deepEqual(commandToTidy(grp('/site@ekab_spoudi_bot')), { chat_id: -100, message_id: 11 });
  assert.equal(commandToTidy(grp('/help@some_other_bot')), null, 'a command for another bot is left alone');
  assert.equal(commandToTidy(grp('Καλημέρα σε όλους')), null, 'an ordinary message is left alone');
  assert.equal(commandToTidy({ message: { chat: { id: 9, type: 'private' }, message_id: 2, text: '/site', from: { id: 9, is_bot: false } } }), null, 'a private chat is left alone');
});

test('the extra commands answer with their text, and the bot is named in them', () => {
  for (const cmd of ['/ask', '/exams']) {
    const text = commandReply(cmd, 1);
    assert.ok(typeof text === 'string' && text.length > 20, `${cmd} has a reply`);
  }
  assert.equal(commandReply('/ask@ekab_spoudi_bot', 1), commandReply('/ask', 1));
  assert.equal(commandReply('/ask@other_bot', 1), null);
  assert.match(commandReply('/exams', 1), /επίσημο φορέα/);
});

test('a term is found whatever the accents, the case or the language', () => {
  const items = [
    { en: 'hypotension', el: ['υπόταση'] },
    { en: 'hypertension', el: ['υπέρταση'] },
    { en: 'hypothermia', el: ['υποθερμία'] },
  ];
  assert.deepEqual(findTerms(items, 'ΥΠΟΤΑΣΗ').map(e => e.en), ['hypotension'], 'accents and case are ignored');
  assert.deepEqual(findTerms(items, 'υπόταση').map(e => e.en), ['hypotension']);
  assert.deepEqual(findTerms(items, 'hypot').map(e => e.en), ['hypotension', 'hypothermia'], 'a prefix finds both');
  assert.deepEqual(findTerms(items, 'tension').map(e => e.en), ['hypertension', 'hypotension'], 'a part of the word still finds it');
  assert.deepEqual(findTerms(items, 'ζ'), [], 'one letter is too little to search on');
  assert.deepEqual(findTerms(items, 'καρδιά'), [], 'a term the lexicon lacks gives nothing');
});

test('the answer never invents a translation, and says where it comes from', () => {
  const items = [{ en: 'hypotension', el: ['υπόταση', 'χαμηλή πίεση'] }];
  const hit = termReply(items, 'υπόταση');
  assert.match(hit, /hypotension — υπόταση, χαμηλή πίεση/);
  assert.match(hit, /λεξικό της εφαρμογής/);
  assert.match(termReply(items, 'καρδιά'), /Δεν βρήκα τον όρο/);
  assert.match(termReply(items, ''), /Γράψε τον όρο μετά την εντολή/);
});

test('/oros is recognised with or without a word, in Greek or English, and not for other bots', () => {
  assert.equal(termQuery('/oros υπόταση'), 'υπόταση');
  assert.equal(termQuery('/όρος  υπόταση '), 'υπόταση');
  assert.equal(termQuery('/oros@ekab_spoudi_bot hypotension'), 'hypotension');
  assert.equal(termQuery('/oros'), '', 'no word still answers, with how to use it');
  assert.equal(termQuery('/oros@other_bot x'), null);
  assert.equal(termQuery('υπόταση'), null, 'plain talk in the group is not a lookup');
  assert.equal(termQuery('/help'), null);
});

test('inline search offers terms to pick, and posts nothing by itself', () => {
  const items = [{ en: 'epidemic', el: ['επιδημία'] }, { en: 'outbreak', el: ['έκρηξη', 'επιδημία'] }];
  const hits = inlineResults(items, 'επιδημία');
  assert.equal(hits.length, 2);
  assert.match(hits[0].title, /epidemic — επιδημία/);
  assert.match(hits[0].input_message_content.message_text, /λεξικό της Διασωστική Σπουδή/);
  assert.ok(hits.every(h => h.type === 'article' && h.id), 'every result needs a type and an id');
  assert.equal(new Set(hits.map(h => h.id)).size, hits.length, 'ids must differ or Telegram drops results');

  assert.match(inlineResults(items, '')[0].title, /Γράψε μια ιατρική λέξη/);
  assert.match(inlineResults(items, 'ζζζζ')[0].title, /Δεν βρέθηκε/);
});

test('in a group the answer to a command goes only to the person who asked', () => {
  const payload = replyPayload({ message: { message_id: 7, chat: { id: -100, type: 'supergroup' }, from: { id: 55, is_bot: false }, text: '/help' } });
  assert.equal(payload.ephemeral_message_parameters.receiver_user_id, 55);
  assert.equal('reply_to_message_id' in payload, false, 'an ephemeral answer has no message for others to reply to');
  assert.ok(payload.text.length > 0);
});

test('in a private chat the answer stays an ordinary message', () => {
  const payload = replyPayload({ message: { message_id: 7, chat: { id: 55, type: 'private' }, from: { id: 55, is_bot: false }, text: '/help' } });
  assert.equal(payload.ephemeral_message_parameters, undefined);
  assert.equal(payload.reply_to_message_id, 7);
});

test('an anonymous admin still gets a public answer, because Telegram cannot deliver to one', () => {
  const payload = replyPayload({ message: { message_id: 7, chat: { id: -100, type: 'supergroup' }, from: { id: GROUP_ANONYMOUS_BOT_ID, is_bot: true }, text: '/help' } });
  assert.equal(payload.ephemeral_message_parameters, undefined);
  assert.equal(payload.reply_to_message_id, 7);
});

test('the topic is kept on a private answer, so it lands in the right place', () => {
  const payload = replyPayload({ message: { message_id: 7, chat: { id: -100, type: 'supergroup' }, from: { id: 55, is_bot: false }, text: '/help', is_topic_message: true, message_thread_id: 2 } });
  assert.equal(payload.message_thread_id, 2);
  assert.equal(payload.ephemeral_message_parameters.receiver_user_id, 55);
});

test('a command nobody saw is not tidied away', () => {
  const base = { chat: { id: -100, type: 'supergroup' }, from: { id: 55, is_bot: false }, text: '/help' };
  assert.equal(commandToTidy({ message: { ...base, message_id: 0, ephemeral_message_id: 9 } }), null);
  assert.deepEqual(commandToTidy({ message: { ...base, message_id: 7 } }), { chat_id: -100, message_id: 7 });
});

test('/lathos is recognised in Latin or Greek, with or without text, and not for other bots', async () => {
  const { reportQuery } = await import('./telegram-bot.mjs');
  assert.equal(reportQuery('/lathos Λάθος δόση'), 'Λάθος δόση');
  assert.equal(reportQuery('/λάθος λάθος δόση'), 'λάθος δόση');
  assert.equal(reportQuery('/lathos@ekab_spoudi_bot x y'), 'x y');
  assert.equal(reportQuery('/lathos'), '');
  assert.equal(reportQuery('/lathos@other_bot x'), null);
  assert.equal(reportQuery('lathos x'), null);
});

test('reports that say the same thing are found, different ones are not', async () => {
  const { reportWords, findSimilarReport } = await import('./telegram-bot.mjs');
  const recent = [{ issue: 7, words: reportWords('Κεφάλαιο 3, ερώτηση 12: η σωστή απάντηση είναι η Β') }];
  assert.equal(findSimilarReport(recent, reportWords('ερώτηση 12 κεφάλαιο 3 σωστή απάντηση είναι Β'))?.issue, 7);
  assert.equal(findSimilarReport(recent, reportWords('Η σελίδα φαρμάκων δεν ανοίγει στο κινητό')), null);
});

/* Every command in Telegram's menu is also named in /help and in the Telegram guide, so none is forgotten. */
test('every menu command is listed in /help and in the Telegram guide', async () => {
  const { BOT_COMMANDS } = await import('../../tools/telegram/post.mjs');
  const { readFileSync } = await import('node:fs');
  const guide = readFileSync(new URL('../../tools/telegram/README.md', import.meta.url), 'utf8');
  const help = commandReply('/help');
  for (const { command } of BOT_COMMANDS) {
    assert.ok(guide.includes('/' + command), `/${command} missing from site/tools/telegram/README.md`);
    if (!['help', 'myid', 'start'].includes(command)) assert.ok(help.includes('/' + command), `/${command} missing from /help`);
  }
});

test('a report about another question or chapter is never taken for the same one', async () => {
  const { reportWords, findSimilarReport } = await import('./telegram-bot.mjs');
  const recent = [{ issue: 7, words: reportWords('Κεφάλαιο 3, ερώτηση 12: η σωστή απάντηση είναι η Β') }];
  assert.equal(findSimilarReport(recent, reportWords('Κεφάλαιο 4, ερώτηση 7: η σωστή απάντηση είναι η Β')), null);
});
test('feed commands are recognised, with the word only on /thema', () => {
  assert.deepEqual(feedQuery('/nea'), { cmd: 'nea', arg: '' });
  assert.deepEqual(feedQuery('/ektakta@ekab_spoudi_bot'), { cmd: 'ektakta', arg: '' });
  assert.deepEqual(feedQuery('/thema ΚΑΡΠΑ'), { cmd: 'thema', arg: 'ΚΑΡΠΑ' });
  assert.equal(feedQuery('/nea extra'), null);
  assert.equal(feedQuery('/thema@other_bot ΚΑΡΠΑ'), null);
  assert.equal(feedQuery('/help'), null);
});

test('feed replies summarise the day, keep only urgent items, and search the feed', () => {
  const posts = [
    { title: 'Σεμινάριο ΚΑΡΠΑ', topic: 'Εκπαίδευση', kind: 'seminar', source: { name: 'ΕΚΑΒ', url: 'https://example.com/karpa' }, publishedAt: '2026-12-13T10:00:00+02:00', importance: 'normal', text: 'Πρακτική ΚΑΡΠΑ' },
    { title: 'Προκήρυξη επικουρικού', topic: 'Προσλήψεις / ΑΣΕΠ', kind: 'announcement', source: 'ΑΣΕΠ', sourceUrl: 'https://example.com/asep', publishedAt: '2026-12-13T09:00:00+02:00', importance: 'normal', pinReason: 'ekab-proclamation', text: 'Θέσεις' },
    { title: 'Παλιό νέο', topic: 'Εκπαίδευση', kind: 'news', source: 'ΕΚΑΒ', publishedAt: '2026-12-10T09:00:00+02:00', importance: 'normal', text: 'Παλιό' },
  ];
  const now = new Date('2026-12-15T01:00:00+02:00');
  const nea = feedReply(posts, feedQuery('/nea'), now);
  assert.ok(!nea.includes('[object Object]') && nea.includes('Πηγή: ΕΚΑΒ') && nea.includes('2026-12-13') && nea.includes('Σεμινάριο ΚΑΡΠΑ') && !nea.includes('Παλιό νέο'));
  const ektakta = feedReply(posts, feedQuery('/ektakta'), now);
  assert.ok(ektakta.includes('Προκήρυξη επικουρικού') && !ektakta.includes('Σεμινάριο ΚΑΡΠΑ'));
  const thema = feedReply(posts, feedQuery('/thema καρπα'), now);
  assert.ok(thema.includes('Σεμινάριο ΚΑΡΠΑ') && !thema.includes('Προκήρυξη'));
  assert.ok(feedReply(posts, feedQuery('/thema'), now).includes('/thema ΚΑΡΠΑ'));
});
