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
