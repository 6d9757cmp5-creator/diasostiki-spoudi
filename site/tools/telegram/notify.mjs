/* Shared decongestion gate for the two notification topics (📣 Ανακοινώσεις and
   📰 Ενημέρωση), owner rule 2026-12-17.

   One durable queue and one sent log cover both topics: at most 3 notifications
   per Europe/Athens calendar day combined, at least 3 real hours between
   notifications, sent only in the 11:30 / 15:00 / 20:30 Athens slots, at most
   one message per slot. A queued item may be sent only until the end of the
   Athens day after its own day, and only after a topicality re-check by the
   caller; after that it expires unsent. Missed slots are never batched.

   Fail closed: an unreadable state or a reservation whose send outcome is
   unknown blocks further sends instead of risking a duplicate. */

export const NOTIFY_SLOTS = Object.freeze(['11:30', '15:00', '20:30']);
export const NOTIFY_DAILY_CAP = 3;
export const NOTIFY_MIN_GAP_MS = 3 * 60 * 60 * 1000;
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

export function validNotifyState(state) {
  if (!state || typeof state !== 'object') return false;
  for (const field of ['queue', 'sent', 'reservations', 'dropped']) {
    if (!Array.isArray(state[field])) return false;
  }
  const keyed = entry => entry && typeof entry.key === 'string' && entry.key.length > 0;
  if (!state.queue.every(entry => keyed(entry) && typeof entry.topic === 'string' && typeof entry.day === 'string')) return false;
  if (!state.sent.every(entry => keyed(entry) && typeof entry.sentAt === 'string' && !Number.isNaN(Date.parse(entry.sentAt)))) return false;
  if (!state.reservations.every(entry => keyed(entry) && typeof entry.slotKey === 'string')) return false;
  return true;
}

export function seenKeys(state) {
  const keys = new Set();
  for (const list of [state.queue, state.sent, state.reservations, state.dropped]) {
    for (const entry of list) keys.add(entry.key);
  }
  return keys;
}

/** Adds an item once; the stable key is the cross-topic duplicate guard. */
export function enqueueItem(state, item, now = new Date()) {
  if (!item || typeof item.key !== 'string' || !item.key) return false;
  if (seenKeys(state).has(item.key)) return false;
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
    if (!itemExpired(item, now)) return true;
    state.dropped.push({ key: item.key, reason: 'expired', at: now.toISOString() });
    expired++;
    return false;
  });
  return expired;
}

export function dropItem(state, key, reason, now = new Date()) {
  state.queue = state.queue.filter(item => item.key !== key);
  state.reservations = state.reservations.filter(entry => entry.key !== key);
  if (!state.dropped.some(entry => entry.key === key)) {
    state.dropped.push({ key, reason, at: now.toISOString() });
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
  // Last slot of the day: a real deadline or immediate usefulness goes first.
  const item = slot === NOTIFY_SLOTS[NOTIFY_SLOTS.length - 1]
    ? [...state.queue].sort((a, b) => (b.priority || 0) - (a.priority || 0) || String(a.enqueuedAt).localeCompare(String(b.enqueuedAt)))[0]
    : state.queue[0];
  return { action: 'send', item, slot, slotKey };
}

/** Records the intent to send before the API call, so a crash cannot duplicate. */
export function reserveItem(state, item, slotKey, now = new Date()) {
  state.reservations.push({ key: item.key, slotKey, reservedAt: now.toISOString() });
}

export function completeSend(state, item, slotKey, messageId, now = new Date()) {
  state.queue = state.queue.filter(entry => entry.key !== item.key);
  state.reservations = state.reservations.filter(entry => entry.key !== item.key);
  state.sent.push({
    key: item.key, topic: item.topic, sentAt: now.toISOString(),
    messageId: messageId ?? null, slotKey,
  });
}

/**
 * First-run seeding at the transition: past Ενημέρωση sends become seen history
 * (so the daily cap and the 3-hour gap stay truthful), but no pre-transition
 * backlog is queued.
 */
export function seedNotifyState(enimerosiState) {
  const state = emptyNotifyState();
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
