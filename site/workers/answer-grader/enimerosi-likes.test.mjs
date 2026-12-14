import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { strict as a } from 'node:assert';
import { initEnimerosiLikes, enimerosiLikesAction, forwardEnimerosiLikes } from './src/enimerosi-likes.mjs';

test('one heart per device, anonymous totals, decay, rate limit, hashed device/IP', async () => {

      const db = new DatabaseSync(':memory:');
      const sql = { exec(q, ...params) { const rows = db.prepare(q).all(...params); return { toArray: () => rows }; } };
      initEnimerosiLikes(sql);
      const u = 'a'.repeat(64), v = 'b'.repeat(64);
        const now = Date.parse('2026-12-14T10:00:00Z');
        const act = (voter, body, at = now) => enimerosiLikesAction(sql, voter, voter, body, at);
        
        a.deepEqual(act(u, { action: 'status', postIds: ['post-a'] })[0],
          { likes: { 'post-a': { count: 0, score: 0 } }, liked: [] });
        a.equal(act(u, { action: 'toggle', postId: 'post-a', liked: true })[0].count, 1);
        // Idempotent: the same device pressing again never counts twice.
        a.equal(act(u, { action: 'toggle', postId: 'post-a', liked: true })[0].count, 1);
        a.equal(act(v, { action: 'toggle', postId: 'post-a', liked: true })[0].count, 2);
        a.deepEqual(act(u, { action: 'status', postIds: ['post-a', 'post-b'] })[0].liked, ['post-a']);
        a.equal(act(u, { action: 'toggle', postId: 'post-a', liked: false })[0].count, 1);
        a.equal(act(u, { action: 'toggle', postId: 'Bad Id!', liked: true })[1], 400);
        a.equal(act('nope', { action: 'status', postIds: [] })[1], 400);
        // Decay: a 30-day-old heart scores about half of a fresh one.
        act(u, { action: 'toggle', postId: 'post-old', liked: true }, now - 30 * 86400000);
        const old = act(u, { action: 'status', postIds: ['post-old'] })[0].likes['post-old'];
        a.equal(old.count, 1);
        a.ok(old.score > 0.45 && old.score < 0.55, 'score should decay, got ' + old.score);
        // Rate limit: 60 toggles an hour per device+IP, then 429.
        let limited = false;
        for (let i = 0; i < 70; i++) {
          if (act(v, { action: 'toggle', postId: 'post-a', liked: i % 2 === 0 })[1] === 429) { limited = true; break; }
        }
        a.ok(limited, 'toggle rate limit never fired');
        
        let forwarded;
        const env = { SITE_RATINGS: { idFromName: n => n, get: () => ({ fetch: (_, req) => {
          forwarded = JSON.parse(req.body);
          const [d, s] = enimerosiLikesAction(sql, forwarded.voter, forwarded.rateKey, forwarded.body, now);
          return Response.json(d, { status: s });
        } }) } };
        const deviceId = '123e4567-e89b-42d3-a456-426614174000';
        a.equal((await forwardEnimerosiLikes({}, { deviceId, action: 'status', postIds: [] }, '1.2.3.4'))[1], 503);
        a.equal((await forwardEnimerosiLikes(env, { deviceId: 'not-a-uuid', action: 'status', postIds: [] }, ''))[1], 400);
        a.equal((await forwardEnimerosiLikes(env, { deviceId, action: 'status', postIds: ['post-a'] }, '1.2.3.4'))[1], 200);
        a.match(forwarded.voter, /^[a-f0-9]{64}$/);
        a.equal(JSON.stringify(forwarded).includes(deviceId), false, 'raw device id must never be stored');
        a.equal(JSON.stringify(forwarded).includes('1.2.3.4'), false, 'raw IP must never be stored');
});
