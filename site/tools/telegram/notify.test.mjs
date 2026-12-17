import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyNotifyState, enqueueItem, planNotify, reserveItem, completeSend,
  dropItem, seedNotifyState, athensDayKey, addDays, currentSlot,
} from './notify.mjs';

const at = iso => new Date(iso);
const news = (id, day) => ({ key: `enimerosi:${id}`, topic: 'enimerosi', kind: 'enimerosi', refId: id, day });
const ann = (id, day) => ({ key: `release:${id}`, topic: 'announcements', kind: 'release', day, text: 'x' });

test('slots: only 11:30/15:00/20:30 Athens windows send', () => {
  assert.equal(currentSlot(at('2026-12-17T11:30:00+02:00')), '11:30');
  assert.equal(currentSlot(at('2026-12-17T12:14:00+02:00')), '11:30');
  assert.equal(currentSlot(at('2026-12-17T12:16:00+02:00')), null);
  assert.equal(currentSlot(at('2026-12-17T15:00:00+02:00')), '15:00');
  assert.equal(currentSlot(at('2026-12-17T20:30:00+02:00')), '20:30');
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
  assert.equal(planNotify(state, at('2026-12-17T13:00:00+02:00')).reason, 'outside-slot');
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

test('combined daily cap of 3 across both topics', () => {
  const state = emptyNotifyState();
  const day = '2026-12-17';
  state.sent = [
    { key: 'enimerosi:a', topic: 'enimerosi', sentAt: '2026-12-17T09:30:00.000Z', messageId: 1, slotKey: `${day} 11:30` },
    { key: 'release:b', topic: 'announcements', sentAt: '2026-12-17T13:00:00.000Z', messageId: 2, slotKey: `${day} 15:00` },
    { key: 'enimerosi:c', topic: 'enimerosi', sentAt: '2026-12-17T18:30:00.000Z', messageId: 3, slotKey: `${day} 20:30` },
  ];
  enqueueItem(state, news('d', day), at('2026-12-17T19:00:00+02:00'));
  assert.equal(planNotify(state, at('2026-12-17T20:35:00+02:00')).reason, 'slot-used');
  state.sent.pop();
  state.sent.push({ key: 'release:x', topic: 'announcements', sentAt: '2026-12-17T10:00:00.000Z', messageId: 4, slotKey: null });
  assert.equal(planNotify(state, at('2026-12-17T20:35:00+02:00')).reason, 'daily-cap');
});

test('at least 3 real hours between notifications', () => {
  const state = emptyNotifyState();
  state.sent = [{ key: 'release:a', topic: 'announcements', sentAt: '2026-12-17T13:20:00.000Z', messageId: 1, slotKey: '2026-12-17 15:00' }];
  enqueueItem(state, news('b', '2026-12-17'), at('2026-12-17T16:00:00+02:00'));
  // 20:30 Athens is 18:30Z, only 3h10m after 13:20Z+... use a tighter case:
  state.sent[0].sentAt = '2026-12-17T16:00:00.000Z'; // 18:00 Athens
  assert.equal(planNotify(state, at('2026-12-17T20:30:00+02:00')).reason, 'min-gap');
  state.sent[0].sentAt = '2026-12-17T15:29:00.000Z'; // 17:29 Athens, 3h01m before slot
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
