import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newsSubscription, sendNews, matchesNews } from './src/news-push.js';

const feed = JSON.parse(readFileSync(new URL('../../content/enimerosi/posts.json',import.meta.url)));
const now = Date.now();
const post = { ...feed.posts[0], publishedAt: new Date(now-60000).toISOString(), id: 'mock-first' };
delete post.expiresAt;
delete post.pinReason;
post.importance = 'normal';
const choice = { topics: [post.topic], urgent: false };

test('only new unexpired posts in selected topics or explicit SOS', () => {
 const matches = (extra, prefs = choice) => matchesNews({ ...post, ...extra }, prefs, new Set(), now);
 assert.ok(matches({}));
 assert.ok(!matches({ publishedAt: new Date(now+60000).toISOString() }));
 assert.ok(!matches({ publishedAt: new Date(now-49*3600000).toISOString() }));
 assert.ok(!matches({ expiresAt: new Date(now-3600000).toISOString() }));
 const sos = { topics: [], urgent: true };
 assert.ok(!matches({ importance:'high' },sos));
 assert.ok(matches({ importance:'sos' },sos));
 assert.ok(matches({ pinReason:'sos' },sos));
 assert.ok(!matches({ topic:'other',importance:'sos' }));
});

test('isolated consent, no historical push, retry, deduplication and cancellation', async t => {
 const data = new Map([['push:daily','daily']]);
 const kv = {
  async get(k,type) { return type === 'json' ? JSON.parse(data.get(k) || 'null') : data.get(k); },
  async put(k,v) { data.set(k,v); }, async delete(k) { data.delete(k); },
  async list({prefix}) { return { keys:[...data.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})), list_complete:true }; }
 };
 const env = { GRADES:kv, VAPID_PUBLIC_KEY:true, VAPID_PRIVATE_KEY:true };
 const posts = [post];
 t.mock.method(globalThis,'fetch',async url=>{
  assert.ok(url.endsWith('/content/enimerosi/posts.json'));
  return Response.json({ ...feed, posts });
 });
 const input = { ...choice, endpoint:'https://fcm.googleapis.com/fcm/send/mock-news' };
 const call = (action,extra) => newsSubscription(action,{ ...input,...extra },env);
 for (const extra of [{ topics:[] },{ topics:['unknown'] },{ endpoint:'https://example.invalid/x' },{ urgent:'yes' }]) {
  assert.equal((await call('subscribe',extra))[1],400);
 }
 assert.equal((await call('subscribe'))[1],200);
 assert.deepEqual((await call('status'))[0].settings.topics,choice.topics);
 let deliveries = 0;
 const send = async () => { deliveries++; return { ok:true }; };
 posts[0].title = 'Τίτλος δοκιμής';
 assert.equal(await sendNews(env,send),0);
 assert.equal(deliveries,0);
 posts.push({ ...post, id:'mock-second' },{ ...post, id:'mock-third' });
 assert.equal(await sendNews(env,async()=>({ok:false,status:503})),0);
 assert.equal(await sendNews(env,send),1);
 assert.equal(await sendNews(env,send),0);
 assert.equal(deliveries,1);
 posts.push({ ...post, id:'mock-fourth' });
 await sendNews(env,async()=>{ await call('unsubscribe'); return {ok:true}; });
 assert.equal((await call('status'))[0].settings,null);
 await call('subscribe');
 posts.push({ ...post, id:'mock-last' });
 await sendNews(env,async()=>({ok:false,status:410}));
 assert.equal((await call('status'))[0].settings,null);
 assert.equal(data.get('push:daily'),'daily');
});
