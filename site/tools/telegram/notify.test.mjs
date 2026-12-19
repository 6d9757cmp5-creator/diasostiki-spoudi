import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyNotifyState, enqueueItem, planNotify, reserveItem, unreserveItem, completeSend,
  dropItem, reconcileReservation, mergeNotifyStates, validNotifyState,
  seedNotifyState, athensDayKey, addDays, currentSlot,
  parseNotifyStateText, sanitizeNotifyState, releaseReservation,
} from './notify.mjs';

const at = iso => new Date(iso);
const news = (id, day) => ({ key: `enimerosi:${id}`, topic: 'enimerosi', kind: 'enimerosi', refId: id, day });
const ann = (id, day) => ({ key: `release:${id}`, topic: 'announcements', kind: 'release', day, text: 'x' });

test('slots: hourly 09:30-20:30 Athens windows send', () => {
  assert.equal(currentSlot(at('2026-12-17T09:30:00+02:00')), '09:30');
  assert.equal(currentSlot(at('2026-12-17T11:30:00+02:00')), '11:30');
  assert.equal(currentSlot(at('2026-12-17T12:14:00+02:00')), '11:30');
  assert.equal(currentSlot(at('2026-12-17T12:16:00+02:00')), null);
  assert.equal(currentSlot(at('2026-12-17T12:30:00+02:00')), '12:30');
  assert.equal(currentSlot(at('2026-12-17T15:00:00+02:00')), '14:30');
  assert.equal(currentSlot(at('2026-12-17T20:30:00+02:00')), '20:30');
  assert.equal(currentSlot(at('2026-12-17T21:16:00+02:00')), null);
  assert.equal(currentSlot(at('2026-12-17T23:30:00+02:00')), null);
  assert.equal(currentSlot(at('2026-12-17T03:00:00+02:00')), null);
});

test('cross-topic dedupe: same stable key never queues twice', () => {
  const state = emptyNotifyState();
  assert.equal(enqueueItem(state, news('a', '2026-12-17'), at('2026-12-17T09:00:00+02:00')), true);
  assert.equal(enqueueItem(state, news('a', '2026-12-17'), at('2026-12-17T09:05:00+02:00')), false);
  assert.equal(enqueueItem(state, ann('a', '2026-12-17'), at('2026-12-17T09:06:00+02:00')), true);
  assert.equal(state.queue.length, 2);
});

test('empty queue and outside slot send nothing', () => {
  const state = emptyNotifyState();
  assert.deepEqual(planNotify(state, at('2026-12-17T11:30:00+02:00')), { action: 'none', reason: 'queue-empty', slotKey: '2026-12-17 11:30' });
  enqueueItem(state, news('a', '2026-12-17'), at('2026-12-17T09:00:00+02:00'));
  assert.equal(planNotify(state, at('2026-12-17T21:30:00+02:00')).reason, 'outside-slot');
});

test('one per slot, rerun in same slot sends nothing more', () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('a', '2026-12-17'), at('2026-12-17T09:00:00+02:00'));
  enqueueItem(state, ann('b', '2026-12-17'), at('2026-12-17T09:01:00+02:00'));
  const plan = planNotify(state, at('2026-12-17T11:31:00+02:00'));
  assert.equal(plan.action, 'send');
  assert.equal(plan.item.key, 'enimerosi:a');
  reserveItem(state, plan.item, plan.slotKey, at('2026-12-17T11:31:00+02:00'));
  completeSend(state, plan.item, plan.slotKey, 101, at('2026-12-17T11:31:05+02:00'));
  assert.equal(planNotify(state, at('2026-12-17T11:40:00+02:00')).reason, 'slot-used');
  // A concurrent second run that read the pre-send state is stopped by the reservation.
  const stale = emptyNotifyState();
  enqueueItem(stale, news('a', '2026-12-17'), at('2026-12-17T09:00:00+02:00'));
  reserveItem(stale, stale.queue[0], '2026-12-17 11:30', at('2026-12-17T11:31:00+02:00'));
  assert.equal(planNotify(stale, at('2026-12-17T11:32:00+02:00')).action, 'blocked');
});

test('no small daily cap: the 12 hourly slots bound the day', () => {
  const state = emptyNotifyState();
  const day = '2026-12-17';
  state.sent = [
    { key: 'enimerosi:a', topic: 'enimerosi', sentAt: '2026-12-17T09:30:00.000Z', messageId: 1, slotKey: `${day} 11:30` },
    { key: 'release:b', topic: 'announcements', sentAt: '2026-12-17T13:00:00.000Z', messageId: 2, slotKey: `${day} 15:30` },
    { key: 'enimerosi:c', topic: 'enimerosi', sentAt: '2026-12-17T16:30:00.000Z', messageId: 3, slotKey: `${day} 18:30` },
  ];
  enqueueItem(state, news('d', day), at('2026-12-17T19:00:00+02:00'));
  // A 4th send the same day is fine now (importance, not count, is the gate).
  assert.equal(planNotify(state, at('2026-12-17T20:35:00+02:00')).action, 'send');
  // Only the slot count (12) bounds the day.
  for (let i = 0; i < 9; i++) {
    state.sent.push({ key: `enimerosi:x${i}`, topic: 'enimerosi', sentAt: '2026-12-17T08:00:00.000Z', messageId: 10 + i, slotKey: null });
  }
  assert.equal(planNotify(state, at('2026-12-17T20:35:00+02:00')).reason, 'daily-cap');
});

test('at least 55 minutes between notifications', () => {
  const state = emptyNotifyState();
  state.sent = [{ key: 'release:a', topic: 'announcements', sentAt: '2026-12-17T18:00:00.000Z', messageId: 1, slotKey: '2026-12-17 19:30' }];
  enqueueItem(state, news('b', '2026-12-17'), at('2026-12-17T19:00:00+02:00'));
  // 20:30 Athens is 18:30Z, only 30 minutes after the 18:00Z send.
  assert.equal(planNotify(state, at('2026-12-17T20:30:00+02:00')).reason, 'min-gap');
  state.sent[0].sentAt = '2026-12-17T17:34:00.000Z'; // 19:34 Athens, 56 minutes before slot
  assert.equal(planNotify(state, at('2026-12-17T20:30:00+02:00')).action, 'send');
});

test('expiry: today and tomorrow may send, the day after may not', () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('a', '2026-12-17'), at('2026-12-17T09:00:00+02:00'));
  assert.equal(planNotify(state, at('2026-12-17T11:30:00+02:00')).action, 'send');
  assert.equal(planNotify(state, at('2026-12-18T20:30:00+02:00')).action, 'send');
  const late = planNotify(state, at('2026-12-19T11:30:00+02:00'));
  assert.equal(late.reason, 'queue-empty');
  assert.deepEqual(state.dropped.map(d => d.reason), ['expired']);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('Athens day change resets the cap, DST-safe day keys', () => {
  assert.equal(athensDayKey(at('2026-12-17T22:30:00.000Z')), '2026-12-18'); // 00:30 Athens next day
  assert.equal(athensDayKey(at('2026-07-01T21:30:00.000Z')), '2026-07-02'); // summer +03
  const state = emptyNotifyState();
  state.sent = [1, 2, 3].map(i => ({
    key: `enimerosi:s${i}`, topic: 'enimerosi', sentAt: `2026-12-17T0${i}:00:00.000Z`, messageId: i, slotKey: null,
  }));
  enqueueItem(state, news('next', '2026-12-18'), at('2026-12-18T08:00:00+02:00'));
  assert.equal(planNotify(state, at('2026-12-18T11:30:00+02:00')).action, 'send');
});

test('corrupt or unreadable state blocks sending', () => {
  assert.equal(planNotify(null, at('2026-12-17T11:30:00+02:00')).action, 'blocked');
  assert.equal(planNotify({ queue: 'x' }, at('2026-12-17T11:30:00+02:00')).action, 'blocked');
  assert.equal(planNotify({ queue: [{ key: 5 }], sent: [], reservations: [], dropped: [] }, at('2026-12-17T11:30:00+02:00')).action, 'blocked');
});

test('uncertain send blocks; definite drop unblocks the next item', () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('a', '2026-12-17'), at('2026-12-17T09:00:00+02:00'));
  enqueueItem(state, news('b', '2026-12-17'), at('2026-12-17T09:01:00+02:00'));
  reserveItem(state, state.queue[0], '2026-12-17 11:30', at('2026-12-17T11:30:00+02:00'));
  const blocked = planNotify(state, at('2026-12-17T15:00:00+02:00'));
  assert.deepEqual([blocked.action, blocked.reason], ['blocked', 'uncertain-send']);
  dropItem(state, 'enimerosi:a', 'send-rejected', at('2026-12-17T15:01:00+02:00'));
  const plan = planNotify(state, at('2026-12-17T15:02:00+02:00'));
  assert.equal(plan.action, 'send');
  assert.equal(plan.item.key, 'enimerosi:b');
});

test('transition seeding keeps history seen and queues no backlog', () => {
  const state = seedNotifyState({ sent: { old1: { sentAt: '2026-12-16T21:05:05.000Z', messageId: 187 } } });
  assert.equal(state.queue.length, 0);
  assert.equal(enqueueItem(state, news('old1', '2026-12-16'), at('2026-12-17T08:00:00+02:00')), false);
  assert.equal(planNotify(state, at('2026-12-17T11:30:00+02:00')).reason, 'queue-empty');
});

test('durability: a reservation persisted before the send blocks a rerun that lost the completion', () => {
  // Run A reserves and persists, Telegram accepts, run A dies before the
  // completion save. Run B loads the persisted reservation: it must block,
  // never resend.
  const persisted = emptyNotifyState();
  enqueueItem(persisted, news('a', '2026-12-18'), at('2026-12-18T09:00:00+02:00'));
  const plan = planNotify(persisted, at('2026-12-18T11:30:00+02:00'));
  assert.equal(reserveItem(persisted, plan.item, plan.slotKey, at('2026-12-18T11:30:00+02:00')), true);
  const runB = JSON.parse(JSON.stringify(persisted));
  const blocked = planNotify(runB, at('2026-12-18T15:00:00+02:00'));
  assert.deepEqual([blocked.action, blocked.reason, blocked.key], ['blocked', 'uncertain-send', 'enimerosi:a']);
  // Human reconciliation with the visible message id unblocks cleanly.
  assert.equal(reconcileReservation(runB, 'enimerosi:a', { sent: true, messageId: 555 }, at('2026-12-18T15:05:00+02:00')), true);
  assert.equal(runB.sent[0].messageId, 555);
  assert.equal(runB.queue.length, 0);
  // No longer blocked as uncertain: the ordinary rules govern again (the
  // reconciled send just happened, so the 3-hour gap applies).
  assert.equal(planNotify(runB, at('2026-12-18T15:06:00+02:00')).reason, 'min-gap');
  // Reconciling a key without a reservation changes nothing.
  assert.equal(reconcileReservation(runB, 'enimerosi:zz', { sent: true, messageId: 1 }), false);
});

test('rate-limit release: unreserve keeps the item queued for the next slot', () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('a', '2026-12-18'), at('2026-12-18T09:00:00+02:00'));
  const plan = planNotify(state, at('2026-12-18T11:30:00+02:00'));
  reserveItem(state, plan.item, plan.slotKey, at('2026-12-18T11:30:00+02:00'));
  unreserveItem(state, plan.item.key);
  assert.equal(state.queue.length, 1);
  assert.equal(planNotify(state, at('2026-12-18T15:00:00+02:00')).action, 'send');
});

test('reserve and complete are idempotent', () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('a', '2026-12-18'), at('2026-12-18T09:00:00+02:00'));
  assert.equal(reserveItem(state, state.queue[0], '2026-12-18 11:30'), true);
  assert.equal(reserveItem(state, state.queue[0], '2026-12-18 11:30'), false);
  assert.equal(state.reservations.length, 1);
  completeSend(state, { key: 'enimerosi:a', topic: 'enimerosi' }, '2026-12-18 11:30', 7, at('2026-12-18T11:31:00+02:00'));
  completeSend(state, { key: 'enimerosi:a', topic: 'enimerosi' }, '2026-12-18 11:30', 7, at('2026-12-18T11:31:00+02:00'));
  assert.equal(state.sent.length, 1);
});

test('state-save conflict merge: a stale writer cannot resurrect a sent item or erase a reservation', () => {
  const remote = emptyNotifyState();
  enqueueItem(remote, news('a', '2026-12-18'), at('2026-12-18T09:00:00+02:00'));
  enqueueItem(remote, news('b', '2026-12-18'), at('2026-12-18T09:01:00+02:00'));
  reserveItem(remote, remote.queue[0], '2026-12-18 11:30', at('2026-12-18T11:30:00+02:00'));
  completeSend(remote, remote.queue[0], '2026-12-18 11:30', 42, at('2026-12-18T11:30:05+02:00'));
  reserveItem(remote, remote.queue[0], '2026-12-18 15:00', at('2026-12-18T15:00:00+02:00'));
  // A stale local copy from before both sends tries to save over it.
  const stale = emptyNotifyState();
  enqueueItem(stale, news('a', '2026-12-18'), at('2026-12-18T09:00:00+02:00'));
  enqueueItem(stale, news('b', '2026-12-18'), at('2026-12-18T09:01:00+02:00'));
  enqueueItem(stale, news('c', '2026-12-18'), at('2026-12-18T10:00:00+02:00'));
  const merged = mergeNotifyStates(stale, remote);
  assert.deepEqual(merged.sent.map(e => e.key), ['enimerosi:a']);
  assert.deepEqual(merged.queue.map(e => e.key).sort(), ['enimerosi:b', 'enimerosi:c']);
  assert.deepEqual(merged.reservations.map(e => e.key), ['enimerosi:b']);
  assert.equal(validNotifyState(merged), true);
});

test('state-save conflict merge: the channel mirror id survives when only the local copy has it', () => {
  const remote = emptyNotifyState();
  enqueueItem(remote, news('a', '2026-12-19'), at('2026-12-19T09:00:00+02:00'));
  reserveItem(remote, remote.queue[0], '2026-12-19 09:30', at('2026-12-19T09:30:00+02:00'));
  completeSend(remote, remote.queue[0], '2026-12-19 09:30', 202, at('2026-12-19T09:30:05+02:00'));
  // The local copy recorded the channel mirror after the group send.
  const local = emptyNotifyState();
  local.sent.push({ ...remote.sent[0], channelMessageId: 8 });
  const merged = mergeNotifyStates(local, remote);
  assert.equal(merged.sent.length, 1);
  assert.equal(merged.sent[0].messageId, 202);
  assert.equal(merged.sent[0].channelMessageId, 8);
  assert.equal(validNotifyState(merged), true);
});

test('future-dated items wait for their own day; invalid days never enter or block', () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('future', '2026-12-20'), at('2026-12-18T09:00:00+02:00'));
  assert.equal(planNotify(state, at('2026-12-18T11:30:00+02:00')).reason, 'not-due');
  enqueueItem(state, news('today', '2026-12-18'), at('2026-12-18T09:01:00+02:00'));
  assert.equal(planNotify(state, at('2026-12-18T11:30:00+02:00')).item.key, 'enimerosi:today');
  assert.equal(enqueueItem(state, news('bad', 'not-a-day'), at('2026-12-18T09:02:00+02:00')), false);
  const torn = emptyNotifyState();
  torn.queue.push({ key: 'enimerosi:torn', topic: 'enimerosi', day: 'garbage' });
  assert.equal(validNotifyState(torn), false);
  assert.equal(planNotify(torn, at('2026-12-18T11:30:00+02:00')).action, 'blocked');
});

test('an expired item may queue again only when republished on a later day', () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('a', '2026-12-17'), at('2026-12-17T09:00:00+02:00'));
  planNotify(state, at('2026-12-19T11:30:00+02:00')); // expires unsent
  assert.deepEqual(state.dropped.map(d => [d.reason, d.day]), [['expired', '2026-12-17']]);
  assert.equal(enqueueItem(state, news('a', '2026-12-17'), at('2026-12-19T12:00:00+02:00')), false);
  assert.equal(enqueueItem(state, news('a', '2026-12-19'), at('2026-12-19T12:00:00+02:00')), true);
  assert.equal(planNotify(state, at('2026-12-19T15:00:00+02:00')).action, 'send');
  // A sent item never revives.
  completeSend(state, state.queue[0], '2026-12-19 15:00', 9, at('2026-12-19T15:00:05+02:00'));
  assert.equal(enqueueItem(state, news('a', '2026-12-20'), at('2026-12-20T09:00:00+02:00')), false);
});

test('seeding on go-live day moves the transition, so the 17/12 backlog stays out', () => {
  const state = seedNotifyState({ sent: {} }, '2026-12-18');
  assert.equal(state.transitionDay, '2026-12-18');
  const fallback = seedNotifyState({ sent: {} }, 'garbage');
  assert.equal(fallback.transitionDay, '2026-12-17');
});

test('torn states with duplicate or cross-listed keys are blocked', () => {
  const dup = emptyNotifyState();
  dup.queue.push({ key: 'enimerosi:a', topic: 'enimerosi', day: '2026-12-18' }, { key: 'enimerosi:a', topic: 'enimerosi', day: '2026-12-18' });
  assert.equal(validNotifyState(dup), false);
  const crossed = emptyNotifyState();
  crossed.queue.push({ key: 'enimerosi:a', topic: 'enimerosi', day: '2026-12-18' });
  crossed.sent.push({ key: 'enimerosi:a', topic: 'enimerosi', sentAt: '2026-12-18T09:30:00.000Z', messageId: 1, slotKey: null });
  assert.equal(validNotifyState(crossed), false);
});

test('sanitize: a malformed-day entry is dropped and recorded, the queue moves on', () => {
  const torn = emptyNotifyState();
  torn.queue.push({ key: 'enimerosi:bad', topic: 'enimerosi', day: 'garbage' });
  enqueueItem(torn, news('good', '2026-12-18'), at('2026-12-18T09:00:00+02:00'));
  assert.equal(validNotifyState(torn), false);
  assert.equal(planNotify(torn, at('2026-12-18T11:30:00+02:00')).action, 'blocked');
  const fixed = sanitizeNotifyState(torn, at('2026-12-18T10:00:00+02:00'));
  assert.deepEqual(fixed.repaired, ['enimerosi:bad']);
  assert.deepEqual(fixed.state.dropped.map(d => [d.key, d.reason]), [['enimerosi:bad', 'invalid-day']]);
  assert.equal(validNotifyState(fixed.state), true);
  assert.equal(planNotify(fixed.state, at('2026-12-18T11:30:00+02:00')).item.key, 'enimerosi:good');
});

test('sanitize: a reserved malformed-day entry and duplicate keys still block', () => {
  const reserved = emptyNotifyState();
  reserved.queue.push({ key: 'enimerosi:bad', topic: 'enimerosi', day: 'garbage' });
  reserved.reservations.push({ key: 'enimerosi:bad', slotKey: '2026-12-18 11:30', reservedAt: '2026-12-18T09:30:00.000Z' });
  assert.equal(sanitizeNotifyState(reserved), null);
  const dup = emptyNotifyState();
  dup.queue.push(
    { key: 'enimerosi:a', topic: 'enimerosi', day: '2026-12-18' },
    { key: 'enimerosi:a', topic: 'enimerosi', day: '2026-12-18' });
  assert.equal(sanitizeNotifyState(dup), null);
  assert.equal(sanitizeNotifyState(null), null);
  const clean = emptyNotifyState();
  assert.deepEqual(sanitizeNotifyState(clean), { state: clean, repaired: [] });
});

test('reservations carry an attemptId for human reconciliation', () => {
  const state = emptyNotifyState();
  enqueueItem(state, news('a', '2026-12-18'), at('2026-12-18T09:00:00+02:00'));
  reserveItem(state, state.queue[0], '2026-12-18 11:30', at('2026-12-18T11:30:00+02:00'));
  assert.equal(state.reservations[0].attemptId, 'enimerosi:a@2026-12-18 11:30');
  assert.equal(releaseReservation(state, 'enimerosi:a'), true);
  assert.equal(releaseReservation(state, 'enimerosi:a'), false);
  assert.equal(state.queue.length, 1);
});

test('parseNotifyStateText: absent may seed, corrupt must block', () => {
  assert.deepEqual(parseNotifyStateText(null), { state: null, missing: true });
  assert.equal(parseNotifyStateText('{broken').error, 'state-parse-failed');
  assert.equal(parseNotifyStateText('{"queue":1}').error, 'state-invalid');
  assert.equal(parseNotifyStateText(JSON.stringify(emptyNotifyState())).state.queue.length, 0);
});
