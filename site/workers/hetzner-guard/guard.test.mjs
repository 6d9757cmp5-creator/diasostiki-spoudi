import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, runTick, orphans, config, emptyState, billedHours, HOUR } from './src/guard.mjs';

const T0 = Date.parse('2026-12-20T10:00:00Z');
const cfg = config({ CREDIT_EUR: '20' });
const server = (id, createdAgo, expiresIn, extra = {}) => ({
  id, name: `s${id}`, created: new Date(T0 - createdAgo).toISOString(),
  labels: expiresIn === null ? {} : { expires: String(Math.floor((T0 + expiresIn) / 1000)) },
  datacenter: { location: { name: 'hel1' } },
  server_type: { prices: [{ location: 'hel1', price_hourly: { net: '0.0400', gross: '0.0496' } }] },
  public_net: { ipv4: { id: 1 } }, ...extra,
});
const MIN = 60000;

test('a healthy machine is left alone and the guard is unlocked', () => {
  const p = plan(emptyState(), [server(1, 10 * MIN, 100 * MIN)], T0, cfg);
  assert.deepEqual(p.actions, []);
  assert.equal(p.state.locked, false);
});

test('machines without an expiry label or past it are deleted at once', () => {
  const p = plan(emptyState(), [server(1, 5 * MIN, null), server(2, 5 * MIN, -MIN)], T0, cfg);
  assert.deepEqual(p.actions.map((a) => [a.id, a.at]), [[1, T0], [2, T0]]);
});

test('hourly price includes the IPv4 address and 24% VAT', () => {
  const p = plan(emptyState(), [server(1, 10 * MIN, 100 * MIN)], T0, cfg);
  assert.ok(Math.abs(p.state.seen[1].hourly - 0.0408 * 1.24) < 1e-9);
});

test('a machine that is gone is billed for every started hour', () => {
  const first = plan(emptyState(), [server(1, 90 * MIN, 100 * MIN)], T0, cfg).state;
  const after = plan(first, [], T0 + 5 * MIN, cfg).state;
  assert.equal(billedHours(T0 - 90 * MIN, T0 + 5 * MIN), 2);
  assert.ok(Math.abs(after.spent - 2 * 0.0408 * 1.24) < 1e-9);
  assert.deepEqual(after.seen, {});
});

test('credit that cannot pay the next hour: notice first, deletion before the new hour starts', async () => {
  const poor = config({ CREDIT_EUR: '0.20' });
  let now = T0;
  const deleted = [];
  const sent = [];
  const live = [server(1, 40 * MIN, 100 * MIN)]; // next hour starts in 20 minutes
  const api = { servers: async () => live.filter((s) => !deleted.includes(s.id)), deleteServer: async (id) => deleted.push(id), lists: async () => ({}), deleteOrphan: async () => {} };
  let saved = null;
  const state = await runTick({
    api, store: { get: async () => saved, set: async (s) => { saved = s; } }, notify: async (t) => sent.push(t),
    sleep: async (ms) => { now += ms; }, now: () => now, cfg: poor,
  });
  // 0.20 - 0.0506 spent for the current hour = 0.149: enough, so nothing happens yet.
  assert.deepEqual(deleted, []);
  const tight = config({ CREDIT_EUR: '0.08' });
  saved = null; now = T0;
  await runTick({
    api, store: { get: async () => saved, set: async (s) => { saved = s; } }, notify: async (t) => sent.push(t),
    sleep: async (ms) => { now += ms; }, now: () => now, cfg: tight,
  });
  assert.deepEqual(deleted, [1]);
  assert.ok(sent[0].includes('Κατεβάστε'), 'owner is warned before the deletion');
  assert.ok(now - T0 <= 20 * MIN - tight.margin + 1, 'deleted before the next hour is charged');
  assert.equal(state.locked, false);
});

test('an exhausted credit locks the guard so no new machine may be opened', () => {
  const p = plan(emptyState(), [], T0, config({ CREDIT_EUR: '0.05' }));
  assert.equal(p.state.locked, true);
  assert.equal(p.state.reason, 'balance');
});

test('an expired promo locks and removes machines after notice', () => {
  const c = config({ CREDIT_EUR: '20', PROMO_EXPIRES: new Date(T0 - MIN).toISOString() });
  const p = plan(emptyState(), [server(1, 10 * MIN, 100 * MIN)], T0, c);
  assert.equal(p.state.reason, 'promo-expired');
  assert.equal(p.actions.length, 1);
  assert.ok(p.actions[0].at > T0 && p.actions[0].at <= T0 + 10 * MIN);
});

test('stray IPs, volumes, load balancers and snapshots are removed, fresh ones are given time', () => {
  const old = new Date(T0 - 30 * MIN).toISOString();
  const fresh = new Date(T0 - MIN).toISOString();
  const found = orphans({
    primary_ips: [{ id: 1, assignee_id: null, created: old }, { id: 2, assignee_id: 7, created: old }, { id: 3, assignee_id: null, created: fresh }],
    volumes: [{ id: 4, server: null, created: old }, { id: 5, server: 7, created: old }],
    floating_ips: [{ id: 6, server: 7, created: old }],
    load_balancers: [{ id: 8, created: old }],
    images: [{ id: 9, type: 'snapshot', created: old }, { id: 10, type: 'system', created: old }],
  }, T0, cfg);
  assert.deepEqual(found.map((o) => `${o.kind}:${o.id}`), ['primary_ips:1', 'volumes:4', 'floating_ips:6', 'load_balancers:8', 'images:9']);
});

test('HOUR constant is one hour', () => assert.equal(HOUR, 3600000));
