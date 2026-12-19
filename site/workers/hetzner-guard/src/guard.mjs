// Hetzner cleanup guard: pure decision logic plus one tick runner with injected dependencies (testable offline).
// Rules: owner decision 19/12/2026, "Laptop, Hetzner και διακοπές", section 3.
export const HOUR = 3600000;
const MINUTE = 60000;
const num = (v, d = 0) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : d);

export function config(env = {}) {
  return {
    credit: num(env.CREDIT_EUR, 20),
    vat: num(env.VAT_RATE, 0.24),
    promoExpires: env.PROMO_EXPIRES ? Date.parse(env.PROMO_EXPIRES) : null,
    minStart: num(env.MIN_START_EUR, 0.1),
    lookahead: num(env.LOOKAHEAD_MIN, 25) * MINUTE,
    noticeWait: num(env.NOTICE_WAIT_MIN, 10) * MINUTE,
    margin: 3 * MINUTE,
    maxWait: 11 * MINUTE,
    orphanAge: 10 * MINUTE,
    ipv4Net: num(env.IPV4_HOURLY_NET, 0.0008),
  };
}

export const billedHours = (created, end) => Math.max(1, Math.ceil((end - created) / HOUR));

// Hourly cost with VAT: server type price at its location, plus the IPv4 address when it has one.
export function hourlyGross(server, cfg) {
  const location = server.datacenter?.location?.name;
  const prices = server.server_type?.prices || [];
  const price = prices.find((p) => p.location === location) || prices[0];
  const net = num(price?.price_hourly?.net) + (server.public_net?.ipv4 ? cfg.ipv4Net : 0);
  return net * (1 + cfg.vat);
}

export const emptyState = () => ({ spent: 0, seen: {}, gone: {}, notice: {}, locked: true, reason: 'not-run', checked: 0 });

// Decide what to do with the servers listed right now. Never calls the network.
export function plan(prev, servers, now, cfg) {
  const state = { ...emptyState(), ...prev, seen: { ...prev.seen }, gone: { ...prev.gone }, notice: { ...prev.notice } };
  // 1. Servers that disappeared are billed for every started hour up to the moment they went.
  const listed = new Set(servers.map((s) => String(s.id)));
  for (const id of Object.keys(state.seen)) {
    if (listed.has(id)) continue;
    const s = state.seen[id];
    state.spent += billedHours(s.created, state.gone[id] ?? now) * s.hourly;
    delete state.seen[id]; delete state.gone[id]; delete state.notice[id];
  }
  // 2. Running servers: every started hour is already charged.
  let running = 0;
  const rows = servers.map((s) => {
    const created = Date.parse(s.created);
    const hourly = hourlyGross(s, cfg);
    state.seen[s.id] = { created, hourly };
    const hours = billedHours(created, now);
    running += hours * hourly;
    return { s, id: s.id, created, hourly, boundary: created + hours * HOUR, expires: Number(s.labels?.expires) * 1000 };
  });
  const remaining = cfg.credit - state.spent - running;
  const promoPassed = cfg.promoExpires !== null && now >= cfg.promoExpires;
  const due = rows.filter((r) => r.boundary - now <= cfg.lookahead);
  const need = due.reduce((a, r) => a + r.hourly, 0);
  const short = remaining < need;
  const actions = [];
  const notices = [];
  let trouble = false;
  for (const r of rows) {
    const name = r.s.name || r.id;
    if (!Number.isFinite(r.expires) || r.expires <= 0) { actions.push({ id: r.id, name, reason: 'χωρίς ώρα λήξης', at: now }); continue; }
    if (r.expires <= now) { actions.push({ id: r.id, name, reason: 'πέρασε η ώρα λήξης', at: now }); continue; }
    const nextHourPromoPassed = cfg.promoExpires !== null && r.boundary >= cfg.promoExpires;
    const bad = promoPassed || remaining < 0 || (r.boundary - now <= cfg.lookahead && (short || nextHourPromoPassed));
    if (!bad) { delete state.notice[r.id]; continue; }
    trouble = true;
    const reason = promoPassed || nextHourPromoPassed ? 'λήγει η προσφορά' : 'δεν φτάνει το υπόλοιπο για την επόμενη ώρα';
    if (state.notice[r.id] === undefined) { state.notice[r.id] = now; notices.push(`${name}: ${reason}. Κατεβάστε τα αποτελέσματα, θα διαγραφεί σε λίγα λεπτά.`); }
    const at = Math.min(state.notice[r.id] + cfg.noticeWait, r.boundary - cfg.margin);
    actions.push({ id: r.id, name, reason, at });
  }
  state.locked = trouble || promoPassed || remaining < cfg.minStart;
  state.reason = promoPassed ? 'promo-expired' : remaining < cfg.minStart ? 'balance' : trouble ? 'closing' : '';
  state.remaining = Math.round(remaining * 1000) / 1000;
  state.checked = now;
  return { state, actions, notices, remaining };
}

// Resources that are billed on their own and must not outlive a server (all of them are forbidden for this project).
export function orphans(lists, now, cfg) {
  const old = (x) => now - Date.parse(x.created) >= cfg.orphanAge;
  const out = [];
  for (const x of lists.primary_ips || []) if (!x.assignee_id && old(x)) out.push({ kind: 'primary_ips', id: x.id });
  for (const x of lists.volumes || []) if (!x.server && old(x)) out.push({ kind: 'volumes', id: x.id });
  for (const x of lists.floating_ips || []) if (old(x)) out.push({ kind: 'floating_ips', id: x.id, unassign: !!x.server });
  for (const x of lists.load_balancers || []) if (old(x)) out.push({ kind: 'load_balancers', id: x.id });
  for (const x of lists.images || []) if (['snapshot', 'backup'].includes(x.type) && old(x)) out.push({ kind: 'images', id: x.id });
  return out;
}

// One run. `api` talks to Hetzner, `store` keeps the state, `notify` reaches the owner, `sleep` waits.
export async function runTick({ api, store, notify, sleep, now: clock = Date.now, cfg }) {
  let state = (await store.get()) || emptyState();
  for (let round = 0; round < 2; round++) {
    const now = clock();
    const p = plan(state, await api.servers(), now, cfg);
    state = p.state;
    for (const text of p.notices) await notify(text);
    for (const a of p.actions.filter((x) => x.at <= now)) {
      await api.deleteServer(a.id);
      state.gone[a.id] = now;
      await notify(`Διαγράφηκε η μηχανή ${a.name}: ${a.reason}.`);
    }
    const waiting = p.actions.filter((x) => x.at > now);
    await store.set(state);
    if (!waiting.length || round === 1) break;
    await sleep(Math.min(Math.min(...waiting.map((x) => x.at)) - now, cfg.maxWait));
  }
  for (const o of orphans(await api.lists(), clock(), cfg)) {
    await api.deleteOrphan(o);
    await notify(`Διαγράφηκε ξεχασμένος πόρος (${o.kind} ${o.id}).`);
  }
  await store.set(state);
  return state;
}
