import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';

test('generic notification and correct news link under a project subdirectory', async () => {
 const handlers = {};
 const calls = [];
 const self = {
  registration: {
   scope:'https://example.invalid/project/services/community/',
   async showNotification(title,options) { calls.push({title,options}); }
  },
  clients:{ async openWindow(url) { calls.push(url); } },
  addEventListener(name,fn) { handlers[name] = fn; }
 };
 runInNewContext(readFileSync(new URL('./news-sw.js',import.meta.url),'utf8'),{ self, URL });
 let work;
 const event = { waitUntil(task) { work = task; }, notification:{ close(){ calls.push('close'); } } };
 handlers.push(event);
 await work;
 assert.equal(calls[0].options.tag,'study-news');
 assert.equal(calls[0].options.renotify,true);
 handlers.notificationclick(event);
 await work;
 assert.deepEqual(calls.slice(1),['close','https://example.invalid/project/index.html#enimerosi']);
});
