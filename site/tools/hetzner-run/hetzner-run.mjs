#!/usr/bin/env node
// Opens, renews and removes Hetzner machines for upgrade work, following "Laptop, Hetzner και διακοπές".
// The key comes only from the HCLOUD_TOKEN environment variable (project spoudi-tests) and is never written anywhere.
//   up <name> [type] [ssh-key-name]  → refuses if the guard is locked; helsinki, 2 hours of life
//   renew <id>                       → moves the expiry 2 hours ahead while work runs
//   down <id>                        → deletes the machine
//   verify-empty                     → exits 1 unless the project holds nothing at all
const API = 'https://api.hetzner.cloud/v1';
export const LIFETIME_MS = 2 * 3600000;
export const GUARD_STATUS = 'https://ekab-spoudi-hetzner-guard.6d9757cmp5.workers.dev/status';
export const expiryLabel = (now = Date.now()) => String(Math.floor((now + LIFETIME_MS) / 1000));

const call = async (method, path, body) => {
  const token = process.env.HCLOUD_TOKEN;
  if (!token) throw new Error('Λείπει το HCLOUD_TOKEN.');
  const r = await fetch(API + path, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 ? null : r.json();
};

export async function up(name, type = 'cpx32', key) {
  const g = await (await fetch(GUARD_STATUS)).json().catch(() => ({ locked: true, reason: 'unreachable' }));
  if (g.locked) throw new Error(`Ο φύλακας είναι κλειδωμένος (${g.reason}). Δεν ανοίγω μηχανή.`);
  const r = await call('POST', '/servers', { name, server_type: type, image: 'ubuntu-24.04', location: 'hel1', ssh_keys: key ? [key] : [], labels: { expires: expiryLabel(), purpose: 'upgrade' }, public_net: { enable_ipv4: true, enable_ipv6: false } });
  return r.server;
}
export const renew = (id) => call('PUT', `/servers/${id}`, { labels: { expires: expiryLabel(), purpose: 'upgrade' } });
export const down = (id) => call('DELETE', `/servers/${id}`);
export async function leftovers() {
  const out = {};
  for (const k of ['servers', 'primary_ips', 'volumes', 'floating_ips', 'load_balancers']) out[k] = (await call('GET', `/${k}?per_page=50`))[k].length;
  for (const t of ['snapshot', 'backup']) out[t] = (await call('GET', `/images?type=${t}&per_page=50`)).images.length;
  return out;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('hetzner-run.mjs')) {
  const [cmd, a, b, c] = process.argv.slice(2);
  try {
    if (cmd === 'up') { const s = await up(a, b, c); console.log(JSON.stringify({ id: s.id, ip: s.public_net.ipv4.ip })); }
    else if (cmd === 'renew') await renew(a);
    else if (cmd === 'down') await down(a);
    else if (cmd === 'verify-empty') { const l = await leftovers(); console.log(JSON.stringify(l)); process.exit(Object.values(l).some(Boolean) ? 1 : 0); }
    else { console.log('Χρήση: up <όνομα> [τύπος] [κλειδί-ssh] | renew <id> | down <id> | verify-empty'); process.exit(2); }
  } catch (e) { console.error(String(e.message || e).replace(/\p{C}/gu, ' ').slice(0, 300)); process.exit(1); }
}
