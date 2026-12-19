// Cloudflare Worker: every 15 minutes deletes whatever in the Hetzner project "spoudi-tests" should not be there.
// Secrets (set in Cloudflare, never in the repository): HCLOUD_TOKEN (key for that project only), TELEGRAM_BOT_TOKEN.
import { config, runTick, emptyState, HOUR } from './guard.mjs';

const API = 'https://api.hetzner.cloud/v1';

function hetzner(env) {
  const call = async (method, path, { allow404 = false } = {}) => {
    const r = await fetch(API + path, { method, headers: { authorization: `Bearer ${env.HCLOUD_TOKEN}` } });
    if (r.status === 404 && allow404) return null;
    if (!r.ok) throw new Error(`Hetzner ${method} ${path} → ${r.status}`);
    return r.status === 204 ? null : r.json();
  };
  const all = async (path, key) => {
    const out = [];
    for (let page = 1, next = 1; next && page < 20; page = next) {
      const body = await call('GET', `${path}${path.includes('?') ? '&' : '?'}per_page=50&page=${page}`);
      out.push(...(body[key] || []));
      next = body.meta?.pagination?.next_page || 0;
    }
    return out;
  };
  return {
    servers: () => all('/servers', 'servers'),
    deleteServer: (id) => call('DELETE', `/servers/${id}`, { allow404: true }),
    async lists() {
      const [primary_ips, volumes, floating_ips, load_balancers, snapshots, backups] = await Promise.all([
        all('/primary_ips', 'primary_ips'), all('/volumes', 'volumes'), all('/floating_ips', 'floating_ips'),
        all('/load_balancers', 'load_balancers'), all('/images?type=snapshot', 'images'), all('/images?type=backup', 'images'),
      ]);
      return { primary_ips, volumes, floating_ips, load_balancers, images: [...snapshots, ...backups] };
    },
    async deleteOrphan(o) {
      if (o.unassign) await call('POST', `/floating_ips/${o.id}/actions/unassign`, { allow404: true });
      await call('DELETE', `/${o.kind}/${o.id}`, { allow404: true });
    },
  };
}

function telegram(env) {
  return async (text) => {
    console.log(text);
    if (!env.TELEGRAM_BOT_TOKEN || !env.GUARD_CHAT_ID) return;
    try {
      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: env.GUARD_CHAT_ID, text: `Hetzner φύλακας: ${text}`.slice(0, 4000) }),
      });
    } catch (e) { console.log('notify failed', String(e)); }
  };
}

export class GuardState {
  constructor(state) { this.storage = state.storage; }
  async fetch(request) {
    if (request.method === 'PUT') { await this.storage.put('state', await request.json()); return new Response('ok'); }
    return Response.json((await this.storage.get('state')) || null);
  }
}

const stub = (env) => env.GUARD.get(env.GUARD.idFromName('spoudi-tests'));
const store = (env) => ({
  get: async () => (await stub(env).fetch('https://guard/state')).json(),
  set: (s) => stub(env).fetch('https://guard/state', { method: 'PUT', body: JSON.stringify(s) }),
});

async function run(env) {
  const notify = telegram(env);
  try {
    if (!env.HCLOUD_TOKEN) throw new Error('λείπει το κλειδί HCLOUD_TOKEN');
    await runTick({ api: hetzner(env), store: store(env), notify, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), cfg: config(env) });
  } catch (e) {
    await notify(`ΑΠΟΤΥΧΙΑ: ${String(e.message || e)}. Ελέγξτε την κονσόλα της Hetzner.`);
    throw e;
  }
}

export default {
  scheduled: (event, env, ctx) => { ctx.waitUntil(run(env)); },
  // Public, tells nothing but whether a new machine may be opened. A guard that has not run for 45 minutes counts as locked.
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/status') return new Response('Not found', { status: 404 });
    const s = (await store(env).get()) || emptyState();
    const stale = Date.now() - s.checked > 3 * HOUR / 4;
    return Response.json({ locked: s.locked || stale, reason: stale ? 'guard-stale' : s.reason, checked: s.checked }, { headers: { 'cache-control': 'no-store' } });
  },
};
