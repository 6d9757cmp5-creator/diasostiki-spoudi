/* Group likes for «Ενημέρωση»: one heart per device per post, anonymous totals only.
   The device sends a random UUID it keeps itself; the server stores only a SHA-256
   hash of it, never the UUID, and answers with totals plus this device's own hearts.
   Score decays with a 30-day half-life so the common order stays fresh.
   Honest limit: a device UUID can be minted again, so this stops casual double
   taps and simple scripts (rate limits below), not a determined flood. */
const LIKES = 'enimerosi_likes_v1';
const RATE = 'enimerosi_rate_v1';
const POST_ID = /^[a-z0-9][a-z0-9-]{2,79}$/;
const DEVICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HALF_LIFE_DAYS = 30;

export function initEnimerosiLikes(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS ${LIKES} (
    post_id TEXT NOT NULL,
    voter TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (post_id, voter)
  ) STRICT`);
  sql.exec(`CREATE TABLE IF NOT EXISTS ${RATE} (
    rate_key TEXT PRIMARY KEY NOT NULL,
    window_start INTEGER NOT NULL,
    hits INTEGER NOT NULL
  ) STRICT`);
}

function rateLimited(sql, key, limit, now) {
  const hour = Math.floor(now / 3600000) * 3600000;
  const row = sql.exec(`SELECT window_start, hits FROM ${RATE} WHERE rate_key=?`, key).toArray()[0];
  if (!row || row.window_start !== hour) {
    sql.exec(`INSERT INTO ${RATE} (rate_key, window_start, hits) VALUES (?,?,1)
      ON CONFLICT(rate_key) DO UPDATE SET window_start=excluded.window_start, hits=1`, key, hour);
    return false;
  }
  if (row.hits >= limit) return true;
  sql.exec(`UPDATE ${RATE} SET hits=hits+1 WHERE rate_key=?`, key);
  return false;
}

function totals(sql, postIds, now) {
  const likes = {};
  for (const id of postIds) likes[id] = { count: 0, score: 0 };
  if (!postIds.length) return likes;
  const marks = postIds.map(() => '?').join(',');
  const rows = sql.exec(
    `SELECT post_id, CAST(created_at / 86400000 AS INTEGER) AS day, COUNT(*) AS n
     FROM ${LIKES} WHERE post_id IN (${marks}) GROUP BY post_id, day`, ...postIds).toArray();
  for (const row of rows) {
    const ageDays = Math.max(0, now / 86400000 - row.day);
    likes[row.post_id].count += row.n;
    likes[row.post_id].score += row.n * Math.pow(0.5, ageDays / HALF_LIFE_DAYS);
  }
  for (const id of postIds) likes[id].score = Math.round(likes[id].score * 1000) / 1000;
  return likes;
}

/** body: {action:'status', postIds} or {action:'toggle', postId, liked}. Returns [data, status]. */
export function enimerosiLikesAction(sql, voter, rateKey, body, now = Date.now()) {
  if (typeof voter !== 'string' || !/^[0-9a-f]{64}$/.test(voter)) return [{ error: 'invalid_device' }, 400];
  if (!body || typeof body !== 'object') return [{ error: 'invalid_body' }, 400];
  if (body.action === 'status') {
    if (!Array.isArray(body.postIds) || body.postIds.length > 100 ||
        body.postIds.some(id => typeof id !== 'string' || !POST_ID.test(id))) {
      return [{ error: 'invalid_posts' }, 400];
    }
    if (rateLimited(sql, rateKey + ':status', 240, now)) return [{ error: 'rate_limited' }, 429];
    const postIds = [...new Set(body.postIds)];
    const liked = postIds.length
      ? sql.exec(`SELECT post_id FROM ${LIKES} WHERE voter=? AND post_id IN (${postIds.map(() => '?').join(',')})`,
          voter, ...postIds).toArray().map(row => row.post_id)
      : [];
    return [{ likes: totals(sql, postIds, now), liked }, 200];
  }
  if (body.action === 'toggle') {
    if (typeof body.postId !== 'string' || !POST_ID.test(body.postId) ||
        typeof body.liked !== 'boolean') return [{ error: 'invalid_toggle' }, 400];
    if (rateLimited(sql, rateKey + ':toggle', 60, now)) return [{ error: 'rate_limited' }, 429];
    if (body.liked) {
      sql.exec(`INSERT OR IGNORE INTO ${LIKES} (post_id, voter, created_at) VALUES (?,?,?)`,
        body.postId, voter, now);
    } else {
      sql.exec(`DELETE FROM ${LIKES} WHERE post_id=? AND voter=?`, body.postId, voter);
    }
    const total = totals(sql, [body.postId], now)[body.postId];
    return [{ postId: body.postId, liked: body.liked, count: total.count, score: total.score }, 200];
  }
  return [{ error: 'not_found' }, 404];
}

const sha256Hex = async text => {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(bytes, v => v.toString(16).padStart(2, '0')).join('');
};

/** Hashes the device UUID (and the caller IP for rate limits) before anything is stored. */
export async function forwardEnimerosiLikes(env, body, ip) {
  if (!env.SITE_RATINGS) return [{ error: 'unavailable' }, 503];
  if (!body || typeof body.deviceId !== 'string' || !DEVICE_ID.test(body.deviceId)) {
    return [{ error: 'invalid_device' }, 400];
  }
  const voter = await sha256Hex('ekab-enimerosi:' + body.deviceId);
  const rateKey = await sha256Hex('ekab-enimerosi-rate:' + (ip || 'unknown') + ':' + body.deviceId);
  const { deviceId, ...rest } = body;
  const stub = env.SITE_RATINGS.get(env.SITE_RATINGS.idFromName('main-v1'));
  const response = await stub.fetch('https://internal.invalid/enimerosi-likes', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'enimerosi-likes', voter, rateKey, body: rest })
  });
  return [await response.json(), response.status];
}
