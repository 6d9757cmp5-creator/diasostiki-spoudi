/* Durability tests for the decongestion gate: every crash point between
   "reserve" and "recorded as sent" must fail closed — a message may be
   lost to a human reconciliation, never delivered twice.

   Run: node --test tools/telegram/notify-durability.test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyNotifyState, enqueueItem, executeNotify, mergeNotifyStates,
  parseNotifyStateText, validNotifyState, reserveItem, completeSend,
  markReservationSent, releaseReservation, classifySendError,
} from './notify.mjs';

const at = iso => new Date(iso);
const news = (id, day = '2026-12-18') => ({ key: `enimerosi:${id}`, topic: 'enimerosi', kind: 'enimerosi', refId: id, day });
const SLOT = '2026-12-18T11:31:00+02:00';
const NEXT_SLOT = '2026-12-18T15:01:00+02:00';

/* A simulated durable store with optimistic concurrency, mirroring the
   Contents-API persist in post.mjs: a writer whose base version is stale
   gets the remote state merged into its own before its write lands. */
function makeStore(initial) {
  const store = { remote: structuredClone(initial), version: 0 };
  store.load = () => ({ state: structuredClone(store.remote), base: store.version });
  store.persistFor = ctx => async state => {
    if (ctx.base !== store.version) {
      Object.assign(state, mergeNotifyStates(state, structuredClone(store.remote)));
    }
    store.remote = structuredClone(state);
    store.version++;
    ctx.base = store.version;
  };
  return store;
}

const renderOk = item => ({ key: item.topic, method: 'sendMessage', body: { text: item.key } });

function harness(store, { now = () => at(SLOT), send, render = renderOk, persistWrap = null, afterSent = null } = {}) {
  const ctx = store.load();
  const calls = { send: 0 };
  const basePersist = store.persistFor(ctx);
  return {
    state: ctx.state,
    calls,
    run: () => executeNotify({
      state: ctx.state,
      now,
      render,
      send: async rendered => { calls.send++; return send(rendered); },
      persist: persistWrap ? persistWrap(basePersist) : basePersist,
      afterSent,
    }),
  };
}

const seeded = () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('a'), at('2026-12-18T09:00:00+02:00'));
  enqueueItem(state, news('b'), at('2026-12-18T09:01:00+02:00'));
  return state;
};

test('happy path: reservation lands durably before the send, outcome after', async () => {
  const store = makeStore(seeded());
  const order = [];
  const ctx = store.load();
  const result = await executeNotify({
    state: ctx.state,
    now: () => at(SLOT),
    render: renderOk,
    send: async () => {
      order.push('send');
      // At send time the durable store must already hold the reservation.
      assert.equal(store.remote.reservations.length, 1);
      assert.equal(store.remote.reservations[0].key, 'enimerosi:a');
      return { message_id: 501 };
    },
    persist: async state => { order.push('persist'); await store.persistFor(ctx)(state); },
  });
  assert.equal(result.action, 'sent');
  assert.deepEqual(order, ['persist', 'send', 'persist']);
  assert.equal(store.remote.sent.length, 1);
  assert.equal(store.remote.sent[0].messageId, 501);
  assert.equal(store.remote.queue.map(i => i.key).join(), 'enimerosi:b');
});

test('persist failure before the send aborts it: Telegram is never called', async () => {
  const store = makeStore(seeded());
  let fail = true;
  const h = harness(store, {
    send: async () => ({ message_id: 1 }),
    persistWrap: base => async state => { if (fail) throw new Error('HTTP 500'); return base(state); },
  });
  const result = await h.run();
  assert.equal(result.action, 'blocked');
  assert.equal(result.reason, 'persist-failed');
  assert.equal(h.calls.send, 0);
  // The reservation was rolled back, so the durable store shows no false block.
  assert.equal(store.remote.reservations.length, 0);
  assert.equal(store.remote.queue.length, 2);
  // Once persistence works again the same slot can still send exactly once.
  fail = false;
  const retry = await h.run();
  assert.equal(retry.action, 'sent');
  assert.equal(h.calls.send, 1);
});

test('crash after send, before the outcome is recorded: no duplicate on restart', async () => {
  const store = makeStore(seeded());
  let persists = 0;
  const h = harness(store, {
    send: async () => ({ message_id: 777 }),
    persistWrap: base => async state => {
      persists++;
      if (persists === 2) throw new Error('runner died'); // outcome persist never lands
      return base(state);
    },
  });
  const result = await h.run();
  assert.equal(result.action, 'sent-unrecorded');
  assert.equal(h.calls.send, 1);
  // Durable truth: reservation present, no sent record.
  assert.equal(store.remote.reservations.length, 1);
  assert.equal(store.remote.sent.length, 0);
  // A restarted run must block, not resend.
  const restarted = harness(store, { send: async () => ({ message_id: 778 }) });
  const blocked = await restarted.run();
  assert.equal(blocked.action, 'blocked');
  assert.equal(blocked.reason, 'uncertain-send');
  assert.equal(restarted.calls.send, 0);
  // Human finds message 777 in the topic and reconciles; the queue moves on.
  const ctx = store.load();
  assert.equal(markReservationSent(ctx.state, 'enimerosi:a', 777, at('2026-12-18T12:00:00+02:00')), true);
  await store.persistFor(ctx)(ctx.state);
  const next = harness(store, { now: () => at(NEXT_SLOT), send: async () => ({ message_id: 779 }) });
  const sent = await next.run();
  assert.equal(sent.action, 'sent');
  assert.equal(sent.key, 'enimerosi:b');
  assert.equal(store.remote.sent.filter(s => s.key === 'enimerosi:a').length, 1);
});

test('network failure during send is uncertain: reservation blocks, never auto-resends', async () => {
  const store = makeStore(seeded());
  const h = harness(store, { send: async () => { throw new Error('fetch failed'); } });
  const result = await h.run();
  assert.deepEqual([result.action, result.reason], ['blocked', 'uncertain-send']);
  assert.equal(store.remote.reservations.length, 1);
  // Even in a later slot, nothing moves until a human reconciles.
  const later = harness(store, { now: () => at(NEXT_SLOT), send: async () => ({ message_id: 2 }) });
  assert.equal((await later.run()).action, 'blocked');
  assert.equal(later.calls.send, 0);
  // Human verifies the message is absent: release, and the item may go next slot.
  const ctx = store.load();
  assert.equal(releaseReservation(ctx.state, 'enimerosi:a'), true);
  await store.persistFor(ctx)(ctx.state);
  const retry = harness(store, { now: () => at(NEXT_SLOT), send: async () => ({ message_id: 3 }) });
  const sent = await retry.run();
  assert.equal(sent.action, 'sent');
  assert.equal(sent.key, 'enimerosi:a');
});

test('double notify in the same slot sends exactly once', async () => {
  const store = makeStore(seeded());
  const first = harness(store, { send: async () => ({ message_id: 10 }) });
  assert.equal((await first.run()).action, 'sent');
  const second = harness(store, { now: () => at('2026-12-18T11:40:00+02:00'), send: async () => ({ message_id: 11 }) });
  const result = await second.run();
  assert.deepEqual([result.action, result.reason], ['none', 'slot-used']);
  assert.equal(second.calls.send, 0);
  assert.equal(store.remote.sent.length, 1);
});

test('concurrent writer with a stale state cannot duplicate the slot', async () => {
  const store = makeStore(seeded());
  // Both writers load the same base state.
  const a = harness(store, { send: async () => ({ message_id: 20 }) });
  const b = harness(store, { now: () => at('2026-12-18T11:32:00+02:00'), send: async () => ({ message_id: 21 }) });
  assert.equal((await a.run()).action, 'sent');
  // B's persist hits the version conflict, merges A's sent record, and the
  // post-persist revalidation stops B before Telegram is called.
  const result = await b.run();
  assert.equal(result.action, 'none');
  assert.equal(result.reason, 'slot-used');
  assert.equal(b.calls.send, 0);
  assert.equal(store.remote.sent.length, 1);
  assert.equal(store.remote.sent[0].messageId, 20);
});

test('429 releases the reservation; the item waits for a later slot', async () => {
  const store = makeStore(seeded());
  const limited = Object.assign(new Error('sendMessage: 429 Too Many Requests'), { errorCode: 429 });
  const h = harness(store, { send: async () => { throw limited; } });
  const result = await h.run();
  assert.deepEqual([result.action, result.reason], ['none', 'rate-limited']);
  assert.equal(store.remote.reservations.length, 0);
  assert.equal(store.remote.queue.length, 2);
  const next = harness(store, { now: () => at(NEXT_SLOT), send: async () => ({ message_id: 30 }) });
  assert.equal((await next.run()).action, 'sent');
});

test('definite 4xx drops the item and the next queued item takes the slot', async () => {
  const store = makeStore(seeded());
  const rejected = Object.assign(new Error('sendMessage: 400 Bad Request'), { errorCode: 400 });
  let first = true;
  const h = harness(store, {
    send: async () => { if (first) { first = false; throw rejected; } return { message_id: 40 }; },
  });
  const result = await h.run();
  assert.equal(result.action, 'sent');
  assert.equal(result.key, 'enimerosi:b');
  assert.deepEqual(store.remote.dropped.map(d => [d.key, d.reason]), [['enimerosi:a', 'send-rejected']]);
});

test('5xx is uncertain, not a rejection: nothing is dropped', async () => {
  const store = makeStore(seeded());
  const serverError = Object.assign(new Error('sendMessage: 502 Bad Gateway'), { errorCode: 502 });
  const h = harness(store, { send: async () => { throw serverError; } });
  const result = await h.run();
  assert.deepEqual([result.action, result.reason], ['blocked', 'uncertain-send']);
  assert.equal(store.remote.dropped.length, 0);
  assert.equal(store.remote.reservations.length, 1);
});

test('slot window closing during persist cancels the send before Telegram', async () => {
  const store = makeStore(seeded());
  let clock = at('2026-12-18T12:14:00+02:00'); // last minute of the 11:30 window
  const h = harness(store, {
    now: () => clock,
    send: async () => ({ message_id: 50 }),
    persistWrap: base => async state => { await base(state); clock = at('2026-12-18T12:16:00+02:00'); },
  });
  const result = await h.run();
  assert.deepEqual([result.action, result.reason], ['none', 'slot-window-passed']);
  assert.equal(h.calls.send, 0);
  assert.equal(store.remote.reservations.length, 0);
  assert.equal(store.remote.queue.length, 2);
});

test('a failing after-sent step (pin) cannot strand a delivered message', async () => {
  const store = makeStore(seeded());
  const h = harness(store, {
    send: async () => ({ message_id: 60 }),
    afterSent: async () => { throw new Error('pinChatMessage: 400'); },
  });
  const result = await h.run();
  assert.equal(result.action, 'sent');
  assert.equal(store.remote.sent.length, 1);
  assert.equal(store.remote.reservations.length, 0);
});

test('re-check failure drops the item and persists the drop', async () => {
  const store = makeStore(seeded());
  const h = harness(store, {
    render: item => (item.key === 'enimerosi:a' ? null : renderOk(item)),
    send: async () => ({ message_id: 70 }),
  });
  const result = await h.run();
  assert.equal(result.action, 'sent');
  assert.equal(result.key, 'enimerosi:b');
  assert.deepEqual(store.remote.dropped.map(d => d.reason), ['recheck-failed']);
});

test('merge never resurrects a sent item and is idempotent', () => {
  const a = seeded();
  reserveItem(a, a.queue[0], '2026-12-18 11:30', at(SLOT));
  completeSend(a, a.queue[0], '2026-12-18 11:30', 80, at(SLOT));
  const stale = seeded(); // writer B never saw the send
  const merged = mergeNotifyStates(stale, a);
  assert.equal(merged.sent.length, 1);
  assert.equal(merged.queue.some(i => i.key === 'enimerosi:a'), false);
  assert.equal(merged.reservations.length, 0);
  assert.deepEqual(mergeNotifyStates(merged, merged), merged);
  assert.equal(validNotifyState(merged), true);
});

test('missing state may seed; corrupt state must block', () => {
  assert.deepEqual(parseNotifyStateText(null), { state: null, missing: true });
  assert.equal(parseNotifyStateText('{broken json').error, 'state-parse-failed');
  assert.equal(parseNotifyStateText('{"queue":1}').error, 'state-invalid');
  assert.equal(parseNotifyStateText(JSON.stringify(emptyNotifyState())).state.queue.length, 0);
});

test('state validation rejects lost-update shapes', () => {
  const dup = emptyNotifyState();
  dup.sent = [
    { key: 'enimerosi:a', sentAt: '2026-12-18T09:30:00.000Z', messageId: 1, slotKey: null },
    { key: 'enimerosi:a', sentAt: '2026-12-18T09:31:00.000Z', messageId: 2, slotKey: null },
  ];
  assert.equal(validNotifyState(dup), false);
  const resurrected = seeded();
  resurrected.sent = [{ key: 'enimerosi:a', sentAt: '2026-12-18T09:30:00.000Z', messageId: 1, slotKey: null }];
  assert.equal(validNotifyState(resurrected), false);
  const badDay = seeded();
  badDay.queue[0].day = '18/12/2026';
  assert.equal(validNotifyState(badDay), false);
});

test('reserve and complete are idempotent guards', () => {
  const state = seeded();
  assert.equal(reserveItem(state, state.queue[0], '2026-12-18 11:30', at(SLOT)), true);
  assert.equal(reserveItem(state, state.queue[0], '2026-12-18 11:30', at(SLOT)), false);
  completeSend(state, state.queue[0], '2026-12-18 11:30', 90, at(SLOT));
  completeSend(state, { key: 'enimerosi:a', topic: 'enimerosi' }, '2026-12-18 11:30', 91, at(SLOT));
  assert.equal(state.sent.length, 1);
  assert.equal(state.sent[0].messageId, 90);
  assert.equal(reserveItem(state, { key: 'enimerosi:a' }, '2026-12-18 15:00', at(NEXT_SLOT)), false);
});

test('send-error classification follows the owner rule', () => {
  const withCode = code => Object.assign(new Error('x'), { errorCode: code });
  assert.equal(classifySendError(withCode(400)), 'rejected');
  assert.equal(classifySendError(withCode(403)), 'rejected');
  assert.equal(classifySendError(withCode(429)), 'rate-limited');
  assert.equal(classifySendError(withCode(500)), 'uncertain');
  assert.equal(classifySendError(new Error('fetch failed')), 'uncertain');
  assert.equal(classifySendError(null), 'uncertain');
});

test('DST edges: both cron variants land in exactly one Athens slot window', async () => {
  const { currentSlot } = await import('./notify.mjs');
  // Winter (+02): hourly slots; 09:30Z is 11:30, 08:30Z is 10:30, 07:30Z is 09:30.
  assert.equal(currentSlot(at('2026-12-18T09:30:00Z')), '11:30');
  assert.equal(currentSlot(at('2026-12-18T08:30:00Z')), '10:30');
  assert.equal(currentSlot(at('2026-12-18T07:30:00Z')), '09:30');
  assert.equal(currentSlot(at('2026-12-18T06:30:00Z')), null);
  // Summer (+03): 08:30Z is 11:30; 09:30Z is 12:30; 19:30Z is past the last window.
  assert.equal(currentSlot(at('2026-07-01T08:30:00Z')), '11:30');
  assert.equal(currentSlot(at('2026-07-01T09:30:00Z')), '12:30');
  assert.equal(currentSlot(at('2026-07-01T19:30:00Z')), null);
  // Spring-forward day (2026-03-29): slots still exist in Athens time.
  assert.equal(currentSlot(at('2026-03-29T08:30:00Z')), '11:30');
  assert.equal(currentSlot(at('2026-03-29T17:30:00Z')), '20:30');
  // Autumn fallback day (2026-10-25): 20:30 Athens is 18:30Z.
  assert.equal(currentSlot(at('2026-10-25T18:30:00Z')), '20:30');
  assert.equal(currentSlot(at('2026-10-25T17:30:00Z')), '19:30');
});

test('missing topic number drops the item before any reservation; the next item sends', async () => {
  const store = makeStore(seeded());
  const h = harness(store, {
    render: item => (item.key === 'enimerosi:a' ? { noTopic: true, key: 'enimerosi' } : renderOk(item)),
    send: async () => ({ message_id: 95 }),
  });
  const result = await h.run();
  assert.equal(result.action, 'sent');
  assert.equal(result.key, 'enimerosi:b');
  assert.deepEqual(store.remote.dropped.map(d => [d.key, d.reason]), [['enimerosi:a', 'no-topic']]);
  assert.equal(store.remote.reservations.length, 0);
});

test('a rival reservation merged in by persist stops the send before Telegram', async () => {
  const store = makeStore(seeded());
  // Writer B loads the base state first, then writer A reserves
  // enimerosi:b for the same slot and persists it.
  const b = harness(store, { now: () => at('2026-12-18T11:32:00+02:00'), send: async () => ({ message_id: 96 }) });
  const a = store.load();
  reserveItem(a.state, a.state.queue[1], '2026-12-18 11:30', at('2026-12-18T11:30:00+02:00'));
  await store.persistFor(a)(a.state);
  // B tries to send enimerosi:a from its stale base: its persist merges
  // A's earlier reservation, and the post-persist re-validation must stop
  // B without calling Telegram.
  const result = await b.run();
  assert.equal(result.action, 'none');
  assert.equal(result.reason, 'slot-reserved-by-other');
  assert.equal(b.calls.send, 0);
  assert.equal(store.remote.sent.length, 0);
  assert.deepEqual(store.remote.reservations.map(r => r.key), ['enimerosi:b']);
});
