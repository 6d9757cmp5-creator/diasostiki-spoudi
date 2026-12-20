import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './src/index.js';

/* The webhook must answer 200 even when the lexicon cannot be fetched: Telegram retries anything else,
   and a throw here is what silently stopped every command once before. */
test('the telegram webhook answers and never throws on a command update', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push(String(url));
    if (String(url).includes('medical-lexicon.json')) return new Response(JSON.stringify({ items: [{ en: 'hypotension', el: ['υπόταση'] }] }), { status: 200 });
    return new Response('{"ok":true}', { status: 200 });
  };
  try {
    const env = { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't' };
    const body = { message: { message_id: 1, chat: { id: -100 }, from: { id: 5, is_bot: false }, text: '/oros υπόταση' } };
    const res = await worker.fetch(new Request('https://w.dev/telegram-bot', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
      body: JSON.stringify(body),
    }), env);
    assert.equal(res.status, 200, 'Telegram must get a 200, or it keeps retrying');
    assert.ok(calls.some(u => u.includes('medical-lexicon.json')), 'the lexicon was consulted');
    assert.ok(calls.some(u => u.includes('/sendMessage')), 'an answer was sent');
  } finally { globalThis.fetch = realFetch; }
});

test('an inline search is answered to that one person, and nothing is posted to a chat', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    calls.push(String(url));
    if (String(url).includes('medical-lexicon.json')) return new Response(JSON.stringify({ items: [{ en: 'epidemic', el: ['επιδημία'] }] }), { status: 200 });
    return new Response('{"ok":true}', { status: 200 });
  };
  try {
    const env = { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't' };
    const res = await worker.fetch(new Request('https://w.dev/telegram-bot', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
      body: JSON.stringify({ inline_query: { id: '9', query: 'επιδημία', from: { id: 5 } } }),
    }), env);
    assert.equal(res.status, 200);
    assert.ok(calls.some(u => u.includes('/answerInlineQuery')), 'the person gets their own results');
    assert.ok(!calls.some(u => u.includes('/sendMessage')), 'nothing is sent into any chat');
  } finally { globalThis.fetch = realFetch; }
});

test('a command in a group is answered only to the person who asked', async () => {
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    sent.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : null });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 0 } }), { status: 200 });
  };
  try {
    const res = await worker.fetch(new Request('https://w.dev/telegram-bot', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
      body: JSON.stringify({ message: { message_id: 9, chat: { id: -100, type: 'supergroup' }, from: { id: 55, is_bot: false }, text: '/help', is_topic_message: true, message_thread_id: 7 } }),
    }), { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't' });
    assert.equal(res.status, 200);
    const answer = sent.find(c => c.url.includes('/sendMessage'));
    assert.ok(answer, 'the question is answered');
    assert.equal(answer.body.ephemeral_message_parameters.receiver_user_id, 55);
    assert.equal(answer.body.message_thread_id, 7);
    assert.equal(sent.some(c => c.url.includes('/deleteMessage') && c.body.message_id !== 9), false,
      'nothing of anyone else is deleted');
  } finally { globalThis.fetch = realFetch; }
});

test('without KV the bot still answers, it just keeps nothing', async () => {
  const realFetch = globalThis.fetch;
  let sent = 0;
  globalThis.fetch = async url => { if (String(url).includes('/sendMessage')) sent += 1; return new Response('{"ok":true}', { status: 200 }); };
  try {
    const res = await worker.fetch(new Request('https://w.dev/telegram-bot', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
      body: JSON.stringify({ message: { message_id: 9, chat: { id: -100 }, from: { id: 5, is_bot: false }, text: '/help' } }),
    }), { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't' });
    assert.equal(res.status, 200);
    assert.equal(sent, 1);
  } finally { globalThis.fetch = realFetch; }
});

/* /lathos: a report is filed once in the private reports repository. The same mistake reported again
   joins the first issue as a comment instead of opening a second one. Nothing about the sender is sent. */
test('/lathos files a report, and the same report again joins the first issue', async () => {
  const calls = [];
  const store = new Map();
  const kv = { get: async k => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = init?.body ? JSON.parse(init.body) : null;
    calls.push({ url: String(url), body });
    if (String(url).endsWith('/issues')) return new Response(JSON.stringify({ number: 41 }), { status: 201 });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 0 } }), { status: 200 });
  };
  const send = text => worker.fetch(new Request('https://w.dev/telegram-bot', {
    method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
    body: JSON.stringify({ message: { message_id: 3, chat: { id: -100, type: 'supergroup' }, from: { id: 77, is_bot: false, first_name: 'Μαρία', username: 'maria' }, text } }),
  }), { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't', GITHUB_ISSUES_TOKEN: 'g', GRADES: kv });
  try {
    assert.equal((await send('/lathos Στην ερώτηση 12 του κεφαλαίου 3 η σωστή απάντηση είναι η Β')).status, 200);
    const created = calls.filter(c => c.url.endsWith('/diasostiki-spoudi-reports/issues'));
    assert.equal(created.length, 1, 'one issue in the private reports repository');
    assert.deepEqual(created[0].body.labels, ['αναφορά λάθους']);
    assert.ok(!/Μαρία|maria|77/.test(JSON.stringify(created[0].body)), 'no name, username or id of the sender');
    const answer = calls.find(c => c.url.endsWith('/sendMessage'));
    assert.match(answer.body.text, /καταχωρίστηκε \(αρ\. 41\)/);
    assert.equal(answer.body.ephemeral_message_parameters.receiver_user_id, 77, 'only the reporter sees the answer');
    assert.ok(calls.some(c => c.url.endsWith('/deleteMessage')), 'the report is removed from the group');

    calls.length = 0;
    await send('/λάθος κεφάλαιο 3, ερώτηση 12: η σωστή απάντηση είναι η Β');
    assert.equal(calls.filter(c => c.url.endsWith('/issues')).length, 0, 'no second issue');
    assert.ok(calls.some(c => c.url.endsWith('/issues/41/comments')), 'added to the first one');
    assert.match(calls.find(c => c.url.endsWith('/sendMessage')).body.text, /ήδη αναφέρει/);
  } finally { globalThis.fetch = realFetch; }
});

test('/lathos alone explains how to use it and files nothing', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : null }); return new Response('{"ok":true}', { status: 200 }); };
  try {
    await worker.fetch(new Request('https://w.dev/telegram-bot', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
      body: JSON.stringify({ message: { message_id: 3, chat: { id: 5, type: 'private' }, from: { id: 5, is_bot: false }, text: '/lathos' } }),
    }), { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't', GITHUB_ISSUES_TOKEN: 'g' });
    assert.ok(!calls.some(c => c.url.includes('api.github.com')), 'nothing filed');
    assert.match(calls.find(c => c.url.endsWith('/sendMessage')).body.text, /Γράψε τι είδες/);
  } finally { globalThis.fetch = realFetch; }
});
