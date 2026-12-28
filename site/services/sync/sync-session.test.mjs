import test from 'node:test';
import assert from 'node:assert/strict';
import { syncSession } from './sync-session.mjs';

function example() {
  const local = {owner:'first', account:'first'};
  let complete;
  const gate = new Promise(resolve => { complete = resolve; });
  const session = syncSession({
    userId:'first', owner:() => local.owner,
    current:async () => { await gate; return {$id:local.account,status:local.active}; },
    locks:{request:async (name,options,run) => {
      assert.equal(name,'ekab-cloud-sync-device');
      await gate;
      return run();
    }}
  });
  return {local,session,complete};
}

test('recovery requires the same active account and local owner throughout verification', async () => {
  for (const change of [{owner:'second'},{owner:null},{account:'second'},{active:false}]) {
    const {local,session,complete} = example();
    const check = session.verify('first');
    Object.assign(local,change);
    complete();
    await assert.rejects(check,/account-changed/);
  }
});

test('first activation can bind an unowned browser only while it stays unowned', async () => {
  const {local,session,complete} = example();
  local.owner = null;
  complete();
  await session.verify(null);
  local.owner = 'second';
  await assert.rejects(session.verify(null),/account-changed/);
});

test('stopping a manager drops late account responses and queued controls', async () => {
  const {session,complete} = example();
  let called = false;
  const check = session.verify('first');
  const queued = session.exclusive(() => {called=true;});
  session.stop();
  complete();
  await assert.rejects(check,/sync-stopped/);
  await assert.rejects(queued,/sync-stopped/);
  assert.equal(called,false);
  assert.equal(session.signal.aborted,true);
});

test('a session without browser locks never starts a write', async () => {
  const session = syncSession({userId:'example'});
  await assert.rejects(session.exclusive(()=>assert.fail()),/locks-unavailable/);
});

test('a stalled identity check releases the device for other tabs', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {session} = example();
  const waiting = assert.rejects(session.verify('first'),/account-timeout/);
  t.mock.timers.tick(10000);
  await waiting;
});
