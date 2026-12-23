import test from 'node:test';
import assert from 'node:assert/strict';
import { reminderSetting, setReminder, reminder } from './community.mjs';

function environment(t, { remote = true, local = true, blocked = false, missing = false } = {}) {
 let value = '{"hour":10}';
 const events = [];
 const sub = { endpoint: 'https://example.invalid/mock', async unsubscribe() { events.push('local'); return local; } };
 const manager = { async getSubscription() { return missing ? null : sub; }, async subscribe() { return sub; } };
 const notification = { permission: 'granted', async requestPermission() { return 'granted'; } };
 const mocks = {
  Notification: notification,
  window: { PushManager: {}, Notification: notification, EkabAIConfig: { workerUrl: 'https://example.invalid/' } },
  navigator: { serviceWorker: { ready: Promise.resolve({ pushManager: manager }) } },
  localStorage: {
   getItem() { if (blocked) throw new Error('locked'); return value; },
   setItem(k, v) { if (blocked) throw new Error('locked'); value = v; },
   removeItem() { if (blocked) throw new Error('locked'); value = null; }
  },
  async fetch(url) { events.push(new URL(url).pathname); return Response.json({ ok: remote }); }
 };
 for (const [k,v] of Object.entries(mocks)) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,k);
  t.after(() => descriptor ? Object.defineProperty(globalThis,k,descriptor) : Reflect.deleteProperty(globalThis,k));
  Object.defineProperty(globalThis,k,{ value:v, configurable:true });
 }
 return events;
}

test('failed cancellation retains hour and tries both paths', async t => {
 const events = environment(t,{ remote:false, local:false });
 await assert.rejects(setReminder(null), /επιβεβαίωσε/);
 assert.equal(await reminderSetting(),'10');
 assert.deepEqual(events.sort(),['/push/unsubscribe','local']);
});
for (const options of [{ remote:false },{ local:false }]) {
 test('partial cancellation explains the remaining registration '+JSON.stringify(options), async t => {
  environment(t,options);
  assert.match(await setReminder(null),/σταμάτησε/);
  assert.equal(reminder(),null);
 });
}
test('missing browser subscription supersedes stale hour', async t => {
 environment(t,{ missing:true });
 assert.equal(await reminderSetting(),'');
 await setReminder(12);
 assert.equal(reminder().hour,12);
});
test('blocked storage keeps a way to stop the active subscription', async t => {
 environment(t,{ blocked:true });
 assert.equal(await reminderSetting(),'unknown');
 assert.match(await setReminder(12),/αποθηκεύσει/);
});
test('invalid hour or missing acknowledgement cannot replace a saved hour', async t => {
 const events = environment(t,{ remote:false });
 await assert.rejects(setReminder(24));
 await assert.rejects(setReminder(12));
 assert.deepEqual(events,['/push/subscribe']);
 assert.equal(reminder().hour,10);
});
