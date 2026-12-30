import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './src/index.js';
import { REPORT_REPO } from './src/report-repo.mjs';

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

// Structured reports accept a category and an optional public page. Never forward chat text.
test('/lathos files a structured report privately and rejects free text', async () => {
  const calls = [];
  const store = new Map();
  const kv = { get: async k => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = init?.body ? JSON.parse(init.body) : null;
    calls.push({ url: String(url), body });
    if (url === 'https://api.github.com/repos/' + REPORT_REPO && init.method === 'GET') {
      return Response.json({ id: 1482271400, full_name: REPORT_REPO, private: true });
    }
    if (String(url).endsWith('/issues')) return new Response(JSON.stringify({ number: 41 }), { status: 201 });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 0 } }), { status: 200 });
  };
  const send = text => worker.fetch(new Request('https://w.dev/telegram-bot', {
    method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
    body: JSON.stringify({ message: { message_id: 3, chat: { id: -100, type: 'supergroup' }, from: { id: 77, is_bot: false, first_name: 'Μαρία', username: 'maria' }, text } }),
  }), { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't', GITHUB_ISSUES_TOKEN: 'g', GRADES: kv });
  try {
    assert.equal((await send('/lathos content practical_exam.html')).status, 200);
    const created = calls.filter(c => c.url.endsWith('/diasostiki-spoudi-reports/issues'));
    assert.equal(created.length, 1, 'one issue in the private reports repository');
    assert.deepEqual(calls.filter(c => c.url.includes('api.github.com')).map(c => c.url),
      ['', '/issues'].map(path => 'https://api.github.com/repos/' + REPORT_REPO + path));
    assert.deepEqual(created[0].body.labels, ['αναφορά λάθους']);
    assert.ok(created[0].body.body.includes('practical_exam.html'));
    assert.ok(created[0].body.body.includes('Δομημένη αναφορά Telegram'));
    assert.ok(!/Μαρία|maria|77/.test(JSON.stringify(created[0].body)), 'no name, username or id of the sender');
    const answer = calls.find(c => c.url.endsWith('/sendMessage'));
    assert.match(answer.body.text, /καταχωρίστηκε \(αρ\. 41\)/);
    assert.equal(answer.body.ephemeral_message_parameters.receiver_user_id, 77, 'only the reporter sees the answer');
    assert.ok(calls.some(c => c.url.endsWith('/deleteMessage')), 'the report is removed from the group');

    for (const command of ['/λάθος κείμενο δοκιμής', '/lathos content practical_exam.html δοκιμή', '/lathos content practical_exam.html?private=1']) {
      calls.length = 0;
      assert.equal((await send(command)).status, 200);
      assert.ok(!calls.some(c => c.url.includes('api.github.com')), 'no issue or comment for free text');
      const reply = calls.find(c => c.url.endsWith('/sendMessage')).body;
      assert.match(reply.text, /Μην γράφεις προσωπικά στοιχεία/);
      assert.ok(!reply.text.includes(command));
      assert.equal(reply.ephemeral_message_parameters.receiver_user_id, 77);
    }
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
    assert.match(calls.find(c => c.url.endsWith('/sendMessage')).body.text, /Χρησιμοποίησε \/lathos content/);
  } finally { globalThis.fetch = realFetch; }
});

test('webhook logs omit the update, Telegram response and transport error details', async t => {
  const logs = [];
  for (const method of ['log', 'warn', 'error']) {
    t.mock.method(console, method, (...args) => logs.push(JSON.stringify(args)));
  }
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    if (requests === 1) return Response.json({ ok: true, result: { text: 'reply-marker' } });
    throw new Error('transport-marker');
  });
  const env = { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't' };
  const message = {
    message_id: 123451, chat: { id: 123452, type: 'private' }, from: { id: 123453 },
    text: '/lathos update-marker',
  };
  for (let i=0; i<2; i++) {
    const response = await worker.fetch(new Request('https://w.dev/telegram-bot', {
      method: 'POST', headers: { 'content-type':'application/json', 'X-Telegram-Bot-Api-Secret-Token':env.TELEGRAM_WEBHOOK_SECRET },
      body: JSON.stringify({ message }),
    }), env);
    assert.equal(response.status, 200);
  }
  assert.equal(requests, 2);
  assert.ok(logs.every(line => !/marker|12345[123]/.test(line)), 'sensitive data in webhook logs');
});
