/* Shared notification gate for the two topics (📣 Ανακοινώσεις and
   📰 Ενημέρωση), owner rule 2026-12-19 (supersedes the 2026-12-17 cap).

   Importance is the gate, not a daily count: only important events and
   changes are enqueued (exams, deadlines, dosage/recall/guideline changes,
   app releases). Sends spread through the Athens day in hourly slots
   09:30–20:30, at most one message per slot and at least 55 minutes apart,
   so the channel stays alive without bursts. Deadline and SOS items go
   first at every slot. A queued item may be sent only until the end of the
   Athens day after its own day, and only after a topicality re-check by the
   caller; after that it expires unsent. Missed slots are never batched.

   Fail closed: an unreadable state or a reservation whose send outcome is
   unknown blocks further sends instead of risking a duplicate.

   Durability contract (2026-12-18 hardening, reconciled): a reservation only
   protects against duplicates once it is durably persisted. executeNotify
   therefore persists the reservation BEFORE the Telegram call and aborts the
   send when that persist fails. After the persist it re-validates against
   the merged state (a concurrent writer may have taken the slot) and
   re-checks that the slot window is still open. A crash after a durable
   reservation but before a recorded outcome leaves the reservation in
   place, which blocks every later send until a human reconciles it
   (markReservationSent / releaseReservation); it is never resent
   automatically. */

export const NOTIFY_SLOTS = Object.freeze([
  '09:30', '10:30', '11:30', '12:30', '13:30', '14:30',
  '15:30', '16:30', '17:30', '18:30', '19:30', '20:30',
]);
/* The slot count bounds the day; the importance gate at enqueue is the real
   limiter (owner, 2026-12-19: as many as needed, only the important ones). */
export const NOTIFY_DAILY_CAP = NOTIFY_SLOTS.length;
export const NOTIFY_MIN_GAP_MS = 55 * 60 * 1000;
export const NOTIFY_SLOT_WINDOW_MIN = 45;
export const NOTIFY_TRANSITION_DAY = '2026-12-17';

const athensFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false,
});

function athensParts(date) {
  const parts = athensFmt.formatToParts(date);
  const get = type => parts.find(part => part.type === type)?.value;
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

export function athensDayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  return Number.isNaN(d.getTime()) ? null : athensParts(d).day;
}

export function addDays(dayKey, count) {
  const [y, m, d] = String(dayKey).split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + count));
  return date.toISOString().slice(0, 10);
}

/** The slot whose sending window contains `now`, or null outside every window. */
export function currentSlot(now = new Date()) {
  const { minutes } = athensParts(now);
  for (const slot of NOTIFY_SLOTS) {
    const [h, m] = slot.split(':').map(Number);
    const diff = minutes - (h * 60 + m);
    if (diff >= 0 && diff < NOTIFY_SLOT_WINDOW_MIN) return slot;
  }
  return null;
}

export function emptyNotifyState() {
  return { version: 1, transitionDay: NOTIFY_TRANSITION_DAY, queue: [], sent: [], reservations: [], dropped: [] };
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const validDayKey = value => typeof value === 'string' && DAY_RE.test(value) &&
  !Number.isNaN(Date.parse(value + 'T12:00:00Z'));

export function validNotifyState(state) {
  if (!state || typeof state !== 'object') return false;
  for (const field of ['queue', 'sent', 'reservations', 'dropped']) {
    if (!Array.isArray(state[field])) return false;
  }
  const keyed = entry => entry && typeof entry.key === 'string' && entry.key.length > 0;
  // A malformed day would never expire and would block the queue head forever.
  if (!state.queue.every(entry => keyed(entry) && typeof entry.topic === 'string' && validDayKey(entry.day))) return false;
  if (!state.sent.every(entry => keyed(entry) && typeof entry.sentAt === 'string' && !Number.isNaN(Date.parse(entry.sentAt)))) return false;
  if (!state.reservations.every(entry => keyed(entry) && typeof entry.slotKey === 'string')) return false;
  if (!state.dropped.every(keyed)) return false;
  // One key lives in exactly one list (a reservation shares its queue entry's
  // key until the send completes); duplicates mean a torn or merged-bad state.
  const inList = list => list.map(entry => entry.key);
  const unique = list => new Set(list).size === list.length;
  if (!unique(inList(state.queue)) || !unique(inList(state.sent)) ||
      !unique(inList(state.reservations)) || !unique(inList(state.dropped))) return false;
  const sentKeys = new Set(inList(state.sent));
  const droppedKeys = new Set(inList(state.dropped));
  if (state.queue.some(entry => sentKeys.has(entry.key) || droppedKeys.has(entry.key))) return false;
  if (state.reservations.some(entry => droppedKeys.has(entry.key))) return false;
  return true;
}

/**
 * Parses the persisted state text. Returns { state } on success or
 * { error } when the text exists but is not a valid state. A missing file
 * is the caller's concern (text === null): "absent" may seed, "corrupt"
 * must block — the two must never be conflated, or a torn write would
 * silently reset the sent history and allow duplicates.
 */
export function parseNotifyStateText(text) {
  if (text === null || text === undefined) return { state: null, missing: true };
  let parsed;
  try { parsed = JSON.parse(text); } catch { return { error: 'state-parse-failed' }; }
  if (!validNotifyState(parsed)) return { error: 'state-invalid' };
  return { state: parsed };
}

/**
 * Repairs the one defect that can never endanger a duplicate: a queued
 * entry whose day is malformed. Such an entry can never be sent (it has no
 * valid expiry), so dropping it — recorded, with its key — cannot resend
 * anything, while blocking on it would freeze the whole queue forever for
 * one bad row. An entry carrying a reservation is never repaired this way:
 * a reservation may hide a delivered message, so it stays fail-closed.
 * Returns { state, repaired } with the dropped keys, or null when the
 * state has any other defect (duplicates, cross-listed keys, bad shapes):
 * those still block.
 */
export function sanitizeNotifyState(state, now = new Date()) {
  if (validNotifyState(state)) return { state, repaired: [] };
  if (!state || typeof state !== 'object') return null;
  for (const field of ['queue', 'sent', 'reservations', 'dropped']) {
    if (!Array.isArray(state[field])) return null;
  }
  const keyed = entry => entry && typeof entry.key === 'string' && entry.key.length > 0;
  if (!state.sent.every(entry => keyed(entry) && typeof entry.sentAt === 'string' && !Number.isNaN(Date.parse(entry.sentAt)))) return null;
  if (!state.reservations.every(entry => keyed(entry) && typeof entry.slotKey === 'string')) return null;
  if (!state.dropped.every(keyed)) return null;
  const reservedKeys = new Set(state.reservations.map(entry => entry.key));
  const sentKeys = new Set(state.sent.map(entry => entry.key));
  const repaired = [];
  const queue = [];
  for (const entry of state.queue) {
    if (keyed(entry) && typeof entry.topic === 'string' && validDayKey(entry.day)) { queue.push(entry); continue; }
    if (keyed(entry) && typeof entry.topic === 'string' && !reservedKeys.has(entry.key) && !sentKeys.has(entry.key)) {
      repaired.push(entry.key);
      continue;
    }
    return null;
  }
  if (!repaired.length) return null;
  const dropped = [...state.dropped];
  for (const key of repaired) {
    if (!dropped.some(entry => entry.key === key)) {
      dropped.push({ key, reason: 'invalid-day', day: null, at: now.toISOString() });
    }
  }
  const fixed = { ...state, queue, dropped };
  return validNotifyState(fixed) ? { state: fixed, repaired } : null;
}

export function seenKeys(state) {
  const keys = new Set();
  for (const list of [state.queue, state.sent, state.reservations, state.dropped]) {
    for (const entry of list) keys.add(entry.key);
  }
  return keys;
}

/** Adds an item once; the stable key is the cross-topic duplicate guard.
 * One exception: an item that expired unsent may queue again when the same
 * event is published on a later Athens day (a correction that changes what
 * the reader must do) — never for the same day, never after a real send. */
export function enqueueItem(state, item, now = new Date()) {
  if (!item || typeof item.key !== 'string' || !item.key) return false;
  if (!validDayKey(item.day)) return false;
  const seen = seenKeys(state);
  if (seen.has(item.key)) {
    const dropped = state.dropped.find(entry => entry.key === item.key);
    const revivable = dropped && dropped.reason === 'expired' &&
      !state.sent.some(entry => entry.key === item.key) &&
      !state.queue.some(entry => entry.key === item.key) &&
      !state.reservations.some(entry => entry.key === item.key) &&
      validDayKey(dropped.day) && item.day > dropped.day;
    if (!revivable) return false;
    state.dropped = state.dropped.filter(entry => entry.key !== item.key);
  }
  state.queue.push({ ...item, enqueuedAt: now.toISOString() });
  return true;
}

/** An item lives for its own Athens day plus the immediately following one. */
export function itemExpired(item, now = new Date()) {
  const today = athensDayKey(now);
  return !today || today > addDays(item.day, 1);
}

/** Moves expired queue items to dropped; returns how many expired. */
export function expireQueue(state, now = new Date()) {
  let expired = 0;
  state.queue = state.queue.filter(item => {
    if (validDayKey(item.day) && !itemExpired(item, now)) return true;
    state.dropped.push({
      key: item.key,
      reason: validDayKey(item.day) ? 'expired' : 'invalid-day',
      day: validDayKey(item.day) ? item.day : null,
      at: now.toISOString(),
    });
    expired++;
    return false;
  });
  return expired;
}

export function dropItem(state, key, reason, now = new Date()) {
  const item = state.queue.find(entry => entry.key === key);
  state.queue = state.queue.filter(entry => entry.key !== key);
  state.reservations = state.reservations.filter(entry => entry.key !== key);
  if (!state.dropped.some(entry => entry.key === key)) {
    state.dropped.push({ key, reason, day: item && validDayKey(item.day) ? item.day : null, at: now.toISOString() });
  }
}

/**
 * Decides the next send. Returns { action: 'send', item, slot, slotKey },
 * { action: 'none', reason } when a rule simply says wait, or
 * { action: 'blocked', reason, key } when sending would be unsafe.
 * Expired items are pruned first (the caller persists the state).
 */
export function planNotify(state, now = new Date()) {
  if (!validNotifyState(state)) return { action: 'blocked', reason: 'state-invalid' };
  const sentKeys = new Set(state.sent.map(entry => entry.key));
  const uncertain = state.reservations.find(entry => !sentKeys.has(entry.key));
  if (uncertain) return { action: 'blocked', reason: 'uncertain-send', key: uncertain.key };

  expireQueue(state, now);

  const slot = currentSlot(now);
  if (!slot) return { action: 'none', reason: 'outside-slot' };
  const today = athensDayKey(now);
  const slotKey = `${today} ${slot}`;
  if (state.sent.some(entry => entry.slotKey === slotKey)) return { action: 'none', reason: 'slot-used', slotKey };

  const sentToday = state.sent.filter(entry => athensDayKey(entry.sentAt) === today);
  if (sentToday.length >= NOTIFY_DAILY_CAP) return { action: 'none', reason: 'daily-cap', slotKey };

  const lastSentAt = state.sent.reduce((max, entry) => Math.max(max, Date.parse(entry.sentAt)), 0);
  if (lastSentAt && now.getTime() - lastSentAt < NOTIFY_MIN_GAP_MS) return { action: 'none', reason: 'min-gap', slotKey };

  if (!state.queue.length) return { action: 'none', reason: 'queue-empty', slotKey };
  // A future-dated item (an upcoming event published early) is not due yet:
  // it waits for its own Athens day instead of notifying ahead of time.
  const due = state.queue.filter(item => item.day <= today);
  if (!due.length) return { action: 'none', reason: 'not-due', slotKey };
  // SOS and real deadlines go first at every slot; then oldest first.
  const item = [...due].sort((a, b) =>
    (b.priority || 0) - (a.priority || 0) ||
    String(a.enqueuedAt).localeCompare(String(b.enqueuedAt)))[0];
  return { action: 'send', item, slot, slotKey };
}

/**
 * Records the intent to send. The caller MUST durably persist the state
 * after this and before the API call (executeNotify does); a reservation
 * that only exists in memory protects nothing. Returns false when the key
 * is already reserved or already sent, so a second writer cannot reserve
 * the same item twice. attemptId identifies this one send attempt for
 * later human reconciliation.
 */
export function reserveItem(state, item, slotKey, now = new Date(), attemptId = null) {
  if (state.reservations.some(entry => entry.key === item.key)) return false;
  if (state.sent.some(entry => entry.key === item.key)) return false;
  state.reservations.push({
    key: item.key, slotKey, reservedAt: now.toISOString(),
    attemptId: attemptId || `${item.key}@${slotKey}`,
  });
  return true;
}

/** Removes a reservation without recording a send: only for outcomes that
 *  prove nothing was delivered (persist failed before the call, the slot
 *  window passed before the call, Telegram answered 429). The item stays
 *  queued for a later slot. Never use this for an uncertain outcome. */
export function releaseReservation(state, key) {
  const before = state.reservations.length;
  state.reservations = state.reservations.filter(entry => entry.key !== key);
  return state.reservations.length !== before;
}

/** Releases a reservation when Telegram definitely did not accept the
 * message (HTTP 429): the item stays queued for the next slot. */
export function unreserveItem(state, key) {
  releaseReservation(state, key);
}

export function completeSend(state, item, slotKey, messageId, now = new Date()) {
  state.queue = state.queue.filter(entry => entry.key !== item.key);
  state.reservations = state.reservations.filter(entry => entry.key !== item.key);
  if (state.sent.some(entry => entry.key === item.key)) return;
  state.sent.push({
    key: item.key, topic: item.topic, sentAt: now.toISOString(),
    messageId: messageId ?? null, slotKey,
  });
}

/**
 * Human reconciliation of an uncertain reservation, after checking the
 * Telegram topic by eye: the message is there, so record it as sent with
 * its real message id. This is the only way an uncertain reservation
 * becomes a send record; nothing retries it automatically.
 */
export function markReservationSent(state, key, messageId, now = new Date()) {
  const reservation = state.reservations.find(entry => entry.key === key);
  if (!reservation) return false;
  const item = state.queue.find(entry => entry.key === key) || { key, topic: null };
  completeSend(state, item, reservation.slotKey, messageId, now);
  return true;
}

/**
 * Human reconciliation of an uncertain send (the owner rule: an unknown
 * outcome never resends blindly). outcome is { sent: true, messageId } when
 * the message is visible in the topic, or { sent: false, reason } when a
 * person confirmed it never arrived and the item should not go out at all
 * (for "absent but still wanted", releaseReservation keeps it queued).
 * Returns false when no reservation exists for the key.
 */
export function reconcileReservation(state, key, outcome, now = new Date()) {
  const reservation = state.reservations.find(entry => entry.key === key);
  if (!reservation) return false;
  if (outcome && outcome.sent) {
    return markReservationSent(state, key, outcome.messageId ?? null, now);
  }
  dropItem(state, key, (outcome && outcome.reason) || 'reconciled-not-sent', now);
  return true;
}

/**
 * Merges two states after a state-branch write conflict: sends and drops
 * union (a send recorded anywhere wins), the queue keeps every item that
 * was neither sent nor dropped anywhere, reservations survive unless their
 * send completed. Used by the durable save so a stale writer can never
 * resurrect a sent item or erase a reservation. Merging is idempotent:
 * merge(a, a) equals a.
 */
export function mergeNotifyStates(local, remote) {
  if (!validNotifyState(local)) return remote;
  if (!validNotifyState(remote)) return local;
  const byKey = list => new Map(list.map(entry => [entry.key, entry]));
  const sent = byKey(remote.sent);
  for (const entry of local.sent) {
    const existing = sent.get(entry.key);
    if (!existing || (existing.messageId == null && entry.messageId != null)) sent.set(entry.key, entry);
    else if (existing.channelMessageId == null && entry.channelMessageId != null) {
      sent.set(entry.key, { ...existing, channelMessageId: entry.channelMessageId });
    }
  }
  const dropped = byKey(remote.dropped);
  for (const entry of local.dropped) if (!dropped.has(entry.key)) dropped.set(entry.key, entry);
  for (const key of sent.keys()) dropped.delete(key);
  const queue = byKey(remote.queue);
  for (const entry of local.queue) if (!queue.has(entry.key)) queue.set(entry.key, entry);
  for (const key of [...sent.keys(), ...dropped.keys()]) queue.delete(key);
  const reservations = byKey(remote.reservations);
  for (const entry of local.reservations) if (!reservations.has(entry.key)) reservations.set(entry.key, entry);
  for (const key of [...sent.keys(), ...dropped.keys()]) reservations.delete(key);
  return {
    version: 1,
    transitionDay: remote.transitionDay || local.transitionDay,
    queue: [...queue.values()],
    sent: [...sent.values()],
    reservations: [...reservations.values()],
    dropped: [...dropped.values()],
  };
}

/**
 * Classifies a failed send. Only a definite 4xx answer from Telegram
 * (the request was received and refused) may drop the item. 429 means
 * "not sent, slow down": the reservation is released and the item waits
 * for a later slot. Everything else — 5xx, network failure, a lost
 * response — is uncertain: Telegram may have delivered the message, so
 * the reservation stays and blocks until a human reconciles it.
 */
export function classifySendError(error) {
  const code = Number(error?.errorCode ?? error?.code);
  if (code === 429) return 'rate-limited';
  if (Number.isInteger(code) && code >= 400 && code < 500) return 'rejected';
  return 'uncertain';
}

/**
 * Runs one notify slot end to end with injected effects, so crash points
 * can be tested without Telegram or GitHub:
 *   now()      -> Date, read fresh at each decision point
 *   render(item) -> { key, method, body, post? } or null when the item no
 *                   longer qualifies (it is dropped and the next may go),
 *                   or { noTopic: true } when the destination topic has no
 *                   number configured (a definite non-send decided before
 *                   any reservation: dropped as 'no-topic', never blocks)
 *   send(rendered) -> { message_id } or throws (errorCode set when
 *                   Telegram answered with an error code)
 *   persist(state) -> durably saves; throws when the save did not land.
 *                   On a write conflict it merges the remote state into
 *                   `state` in place before returning, so the checks
 *                   below see the merged truth.
 *   afterSent(rendered, posted) -> optional best-effort follow-up (pin,
 *                   mirror state); runs only after the send is recorded,
 *                   so its failure can never strand a delivered message
 *                   without a send record.
 *
 * Order inside a send: plan -> render -> reserve -> persist (abort the
 * send when this fails) -> re-check the slot window and the merged state
 * -> send -> record sent -> persist -> afterSent. A crash anywhere after
 * the durable reservation leaves an uncertain reservation that blocks
 * later sends.
 */
export async function executeNotify({ state, now = () => new Date(), render, send, persist, afterSent = null, log = () => {} }) {
  const tryPersist = async () => {
    try { await persist(state); return true; } catch (error) {
      log(`notify: state persist failed (${String(error?.message ?? error).replace(/[\r\n]+/g, ' ')})`);
      return false;
    }
  };
  for (let attempt = 0; attempt < 6; attempt++) {
    const plan = planNotify(state, now());
    if (plan.action !== 'send') {
      await tryPersist();
      return { action: plan.action, reason: plan.reason, key: plan.key || null, slotKey: plan.slotKey || null };
    }
    const rendered = render(plan.item);
    if (!rendered || rendered.noTopic) {
      dropItem(state, plan.item.key, rendered ? 'no-topic' : 'recheck-failed', now());
      log(`notify: dropped ${plan.item.key} (${rendered ? 'no topic number' : 're-check failed'})`);
      if (!await tryPersist()) return { action: 'blocked', reason: 'persist-failed', key: plan.item.key, slotKey: plan.slotKey };
      continue;
    }
    if (!reserveItem(state, plan.item, plan.slotKey, now())) {
      // Already reserved or already sent in the state we hold: never send.
      return { action: 'blocked', reason: 'already-reserved-or-sent', key: plan.item.key, slotKey: plan.slotKey };
    }
    if (!await tryPersist()) {
      // Nothing was sent and the reservation did not land durably; take it
      // back so a later backup save cannot resurrect it as a false block.
      releaseReservation(state, plan.item.key);
      await tryPersist();
      return { action: 'blocked', reason: 'persist-failed', key: plan.item.key, slotKey: plan.slotKey };
    }
    // The persist may have merged a concurrent writer's state in place.
    // Re-validate against that truth before touching Telegram: the slot
    // may already be used, our item may already be sent, or an earlier
    // reservation for this slot may own it.
    const mine = state.reservations.find(entry => entry.key === plan.item.key);
    const slotTaken = state.sent.some(entry => entry.slotKey === plan.slotKey);
    const earlierRival = state.reservations.some(entry =>
      entry.slotKey === plan.slotKey && entry.key !== plan.item.key &&
      String(entry.reservedAt || '') < String(mine?.reservedAt || ''));
    if (!mine || slotTaken || earlierRival) {
      releaseReservation(state, plan.item.key);
      await tryPersist();
      return { action: 'none', reason: slotTaken ? 'slot-used' : 'slot-reserved-by-other', key: plan.item.key, slotKey: plan.slotKey };
    }
    if (currentSlot(now()) !== plan.slot) {
      // The window closed while persisting; nothing was sent yet.
      releaseReservation(state, plan.item.key);
      await tryPersist();
      return { action: 'none', reason: 'slot-window-passed', key: plan.item.key, slotKey: plan.slotKey };
    }
    let posted;
    try {
      posted = await send(rendered);
    } catch (error) {
      const outcome = classifySendError(error);
      if (outcome === 'rejected') {
        dropItem(state, plan.item.key, 'send-rejected', now());
        log(`notify: ${plan.item.key} rejected, dropped`);
        if (!await tryPersist()) return { action: 'blocked', reason: 'persist-failed', key: plan.item.key, slotKey: plan.slotKey };
        continue;
      }
      if (outcome === 'rate-limited') {
        releaseReservation(state, plan.item.key);
        await tryPersist();
        return { action: 'none', reason: 'rate-limited', key: plan.item.key, slotKey: plan.slotKey };
      }
      await tryPersist();
      return { action: 'blocked', reason: 'uncertain-send', key: plan.item.key, slotKey: plan.slotKey };
    }
    if (!posted) {
      // The sender declined before calling Telegram: nothing was
      // delivered, but the setup is broken; keep the reservation so a
      // human sees the block instead of a silent retry loop.
      await tryPersist();
      return { action: 'blocked', reason: 'send-not-attempted', key: plan.item.key, slotKey: plan.slotKey };
    }
    const rawMessageId = Number(posted?.message_id);
    const messageId = Number.isSafeInteger(rawMessageId) ? rawMessageId : null;
    completeSend(state, plan.item, plan.slotKey, messageId, now());
    const recorded = await tryPersist();
    if (afterSent) {
      try { await afterSent(rendered, posted); } catch (error) {
        log(`notify: after-sent step failed for ${plan.item.key} (${String(error?.message ?? error).replace(/[\r\n]+/g, ' ')}); the send itself is recorded`);
      }
    }
    return {
      action: recorded ? 'sent' : 'sent-unrecorded',
      reason: recorded ? 'sent' : 'sent-but-persist-failed',
      key: plan.item.key, slotKey: plan.slotKey, messageId,
    };
  }
  await tryPersist();
  return { action: 'none', reason: 'recheck-loop-exhausted', key: null, slotKey: null };
}

/**
 * First-run seeding at the transition: past Ενημέρωση sends become seen history
 * (so the daily cap and the 3-hour gap stay truthful), but no pre-transition
 * backlog is queued.
 */
export function seedNotifyState(enimerosiState, todayKey = athensDayKey(new Date())) {
  const state = emptyNotifyState();
  // The transition is the go-live day, not a date baked in earlier: seeding
  // on the first real run keeps the pre-transition backlog out of the queue
  // even when go-live slips past the originally planned day.
  if (validDayKey(todayKey)) state.transitionDay = todayKey;
  const sent = enimerosiState && typeof enimerosiState.sent === 'object' && enimerosiState.sent
    ? enimerosiState.sent : {};
  for (const [id, entry] of Object.entries(sent)) {
    if (entry && typeof entry.sentAt === 'string') {
      state.sent.push({
        key: `enimerosi:${id}`, topic: 'enimerosi', sentAt: entry.sentAt,
        messageId: entry.messageId ?? null, slotKey: null, seeded: true,
      });
    }
  }
  return state;
}
