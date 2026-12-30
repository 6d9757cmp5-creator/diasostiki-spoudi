import test from 'node:test';
import assert from 'node:assert/strict';
import { captureEdits, mergeEntries, visibleEntries } from './sync-model.js';
import { appliedProgress, pdfUploadRecord, samePdfInventory, sameUpload, syncSession, watchSyncSetting } from './sync-session.mjs';

test('a retry counts only attempts made after importing progress from another device', () => {
  const key = 'x:saek-exams';
  const id = 'saek-10-7';
  const a = 'a'.repeat(32), b = 'b'.repeat(32);
  const history = (correct, partial, incorrect) => ({
    [key]: { [id]: { correct, partial, incorrect, lastAt:1000+correct+partial+incorrect } },
  });
  const prior = history(1,0,0);
  const entries = captureEdits({}, {}, prior, a, 1000);
  const remote = captureEdits(entries, prior, history(2,1,1), b, 2000);
  const merged = mergeEntries(entries, remote);
  const saved = appliedProgress({entries,view:prior}, merged, visibleEntries(merged));
  for (const observed of [history(2,1,1), history(3,2,2)]) {
    const retry = captureEdits(saved.entries, saved.view, observed, a, 3000);
    const received = mergeEntries(remote, retry);
    assert.deepEqual(visibleEntries(received), observed);
    assert.deepEqual(visibleEntries(mergeEntries(retry, received)), observed);
  }
});

test('applied progress preserves local PDFs and their deletion history until document commit', () => {
  const entries = { 'p:old':{v:1}, 'p:deleted':{v:null,retired:['old']}, 'r:10:7':{v:'1'} };
  const state = {entries,view:visibleEntries(entries),hashes:{old:{}},enabled:true};
  const merged = { 'p:new':{v:2}, 'p:old':{v:null}, 'r:10:7':{v:null}, 'r:10:8':{v:'1'} };
  const before = structuredClone({state,merged});
  const saved = appliedProgress(state, merged, visibleEntries(merged));
  assert.deepEqual(saved.view, {'p:old':1,'r:10:8':'1'});
  assert.deepEqual(saved.entries, {...entries,'r:10:7':{v:null},'r:10:8':{v:'1'}});
  assert.deepEqual(saved.hashes, state.hashes);
  assert.equal(saved.enabled, true);
  assert.deepEqual({state,merged},before);
});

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

test('sync controls follow the saved device setting, never a message payload', async () => {
  const {session,complete}=example();
  complete();
  let channel, closed=false, enabled=false;
  const applied=[], sent=[];
  class Channel {
    constructor() { channel=this; }
    postMessage(value) { sent.push(value); }
    close() { closed=true; }
  }
  const settings=watchSyncSetting(session,'first',async()=>({enabled}),value=>applied.push(value),Channel);
  try {
    settings.notify();
    assert.deepEqual(sent,['changed']);
    await channel.onmessage({data:{enabled:true}});
    enabled=true;
    await channel.onmessage({data:'changed'});
    enabled=false;
    await settings.refresh();
    assert.deepEqual(applied,[false,true,false]);
  } finally { session.stop(); }
  assert.equal(closed,true);
  settings.notify();
  await settings.refresh();
  assert.equal(sent.length,1);
  assert.equal(applied.length,3);
});

test('a late device setting cannot cross accounts or outlive the session', async () => {
  for (const action of ['switch','stop']) {
    const {session,complete,local}=example();
    complete();
    const applied=[];
    let reads=0;
    const settings=watchSyncSetting(session,'first',async()=>{
      reads++;
      if(action==='switch')local.owner='second';
      else session.stop();
      return {enabled:true};
    },value=>applied.push(value),null);
    settings.notify();
    await settings.refresh();
    await settings.refresh();
    assert.equal(reads,1);
    assert.deepEqual(applied,[]);
    session.stop();
  }
});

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

test('PDF changes during upload keep the sync status pending', () => {
  const doc = {id:'a', name:'one.pdf', course:'10', semester:'1', created:123, blob:{size:42}};
  const other = {...doc, id:'b', name:'two.pdf'};
  const snapshot = {'r:10:7':'1', 'p:a':{name:'one.pdf', course:'10', semester:'1', created:123, size:42, fileId:'remote'}};
  assert.ok(samePdfInventory(snapshot, [doc]));
  assert.ok(samePdfInventory({'r:10:7':'1'}, []));
  assert.ok(!samePdfInventory(snapshot, []));
  assert.ok(!samePdfInventory(snapshot, [doc, other]));
  for (const change of [{id:'b'}, {name:'new.pdf'}, {course:'1'}, {semester:'2'}, {created:456}, {blob:{size:43}}]) {
    assert.ok(!samePdfInventory(snapshot, [{...doc, ...change}]));
  }
  assert.ok(samePdfInventory({...snapshot, 'p:b':{...snapshot['p:a'], name:'two.pdf'}}, [other, doc]));
});

test('upload confirmation identifies the complete PDF or progress snapshot', () => {
  for (const name of ['example.pdf', 'example.json']) {
    const file = {name, size:123};
    const receipt = {$id:'expected', name, sizeOriginal:123};
    assert.ok(sameUpload(receipt, 'expected', file));
    assert.ok(sameUpload({...receipt, chunksTotal:2, chunksUploaded:2}, 'expected', file));
    assert.equal(sameUpload(null, 'expected', file), false);
    for (const change of [{$id:'other'}, {name:'other'}, {sizeOriginal:122}, {sizeOriginal:'123'},
      {chunksTotal:1}, {chunksUploaded:1}, {chunksTotal:2, chunksUploaded:1}, {chunksTotal:0, chunksUploaded:0}]) {
      assert.equal(sameUpload({...receipt, ...change}, 'expected', file), false);
    }
  }
});

test('restoring a deleted PDF cannot reuse its retired upload, even after a stale successful sync', async () => {
  const cached = {fileId:'removed', stamp:'20:10', hash:'old'};
  for (const v of [null, cached]) {
    const entry = {v, retired:['removed']};
    const result = await pdfUploadRecord(cached, entry, cached.stamp, async () => 'old');
    assert.deepEqual(result, {stamp:cached.stamp, hash:'old'});
    assert.equal(cached.fileId, 'removed');
  }
});

test('retry keeps the new upload and a changed document never borrows the old file', async () => {
  const cached = {fileId:'new', stamp:'20:10', hash:'old'};
  const entry = {v:null, retired:['removed']};
  assert.equal(await pdfUploadRecord(cached, entry, cached.stamp, () => assert.fail()), cached);
  entry.v = cached;
  assert.deepEqual(await pdfUploadRecord(undefined, entry, '20:11', async () => 'old'),
    {...cached, stamp:'20:11'});
  assert.deepEqual(await pdfUploadRecord(cached, entry, '21:10', async () => 'changed'),
    {stamp:'21:10', hash:'changed'});
});
