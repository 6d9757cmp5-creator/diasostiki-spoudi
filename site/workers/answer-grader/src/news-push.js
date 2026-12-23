import { hashKey, vapid, PUSH_HOSTS } from './community.js';
import { TOPICS, validateFeed, SITE_URL, parseDate, athensDateKey } from '../../../app/home/enimerosi-core.mjs';

const prefix = 'news-push:';
const lifetime = 200 * 86400;
const unavailable = { error: 'Η υπηρεσία ενημέρωσης δεν είναι διαθέσιμη.' };
function validEndpoint(url) {
 if (typeof url !== 'string' || url.length > 800 || !PUSH_HOSTS.test(url)) return false;
 try {
  const u = new URL(url);
  return u.href === url && !u.hash && u.pathname.length > 1;
 } catch { return false; }
}

async function currentFeed() {
 const response = await fetch(SITE_URL + 'content/enimerosi/posts.json', {
  cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(6000)
 });
 if (!response.ok) throw new Error('feed unavailable');
 const { posts, errors } = validateFeed(await response.json());
 if (errors.length || !posts.length) throw new Error('invalid feed');
 return posts;
}

function validChoice(body) {
 return typeof body.urgent === 'boolean' && Array.isArray(body.topics)
  && body.topics.length <= TOPICS.length && (body.urgent || body.topics.length > 0)
  && body.topics.every(t => TOPICS.includes(t));
}

function published(value, now) {
 return value.length === 10 ? value <= athensDateKey(new Date(now)) : parseDate(value) <= now;
}

export async function newsSubscription(action, body, env) {
 const kv = env.GRADES;
 const endpoint = body?.endpoint;
 const bad = [{ error: 'Έλεγξε τη συνδρομή και τα θέματα.' }, 400];
 if (!validEndpoint(endpoint)) return bad;
 const id = await hashKey(endpoint);
 const key = prefix + id;
 if (action === 'unsubscribe') {
  await kv.delete(key);
  return [{ ok: true }, 200];
 }
 if (action === 'status') {
  const row = await kv.get(key, 'json');
  return [{ ok: true, settings: row ? { topics: row.topics, urgent: row.urgent, until: row.until } : null }, 200];
 }
 if (action !== 'subscribe' || !validChoice(body)) return bad;
 if (!env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY || await kv.get('push:' + id)) return [unavailable, 503];
 const posts = await currentFeed();
 const known = posts.filter(p => published(p.publishedAt, Date.now())).map(p => p.id);
 const until = Math.floor(Date.now()/1000) + lifetime;
 const row = { endpoint, topics: [...new Set(body.topics)], urgent: body.urgent,
  known, until, revision: crypto.randomUUID() };
 await kv.put(key, JSON.stringify(row), { expiration: until });
 return [{ ok: true, until }, 200];
}

const urgent = p => p.importance === 'sos' || p.pinReason === 'sos';
export function matchesNews(post, row, seen, now) {
 const age = now - parseDate(post.publishedAt);
 return published(post.publishedAt, now) && age < 48 * 3600000 && !seen.has(post.id)
  && (!post.expiresAt || parseDate(post.expiresAt) >= now)
  && ((row.urgent && urgent(post)) || row.topics.includes(post.topic));
}

async function notify(key, posts, env, deliver) {
 const kv = env.GRADES;
 const row = await kv.get(key, 'json');
 if (!row || !validEndpoint(row.endpoint)) return 0;
 const journal = 'news-seen:' + row.revision;
 const seen = new Set(row.known);
 const candidates = posts.filter(p => matchesNews(p, row, seen, Date.now()));
 if (!candidates.length) return 0;
 const sent = new Set(await kv.get(journal, 'json') || []);
 const fresh = candidates.filter(p => !sent.has(p.id));
 if (!fresh.length || (await kv.get(key, 'json'))?.revision !== row.revision) return 0;
 const response = await deliver(row.endpoint, env, fresh.some(urgent));
 if (response.status === 404 || response.status === 410) {
  if ((await kv.get(key, 'json'))?.revision === row.revision) await kv.delete(key);
 }
 if (!response.ok) return 0;
 // The journal contains public post ids only. A late response cannot restore a revoked subscription.
 for (const p of fresh) sent.add(p.id);
 await kv.put(journal, JSON.stringify([...sent]), { expirationTtl: 3 * 86400 });
 return 1;
}

async function dispatch(endpoint, env, high) {
 return fetch(endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(6000),
  headers: { TTL: '3600', Urgency: high ? 'high' : 'normal', Authorization: await vapid(endpoint, env) } });
}

export async function sendNews(env, deliver = dispatch) {
 const kv = env.GRADES;
 if (!kv || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return 0;
 let cursor, posts, count = 0;
 do {
  const page = await kv.list({ prefix, cursor, limit: 8 });
  if (page.keys.length) {
   posts ??= await currentFeed();
   const outcomes = await Promise.all(page.keys.map(k => notify(k.name, posts, env, deliver).catch(() => 0)));
   count += outcomes.reduce((a,b) => a+b, 0);
  }
  cursor = page.list_complete ? null : page.cursor;
 } while (cursor);
 return count;
}
