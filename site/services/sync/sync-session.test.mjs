import test from 'node:test';
import assert from 'node:assert/strict';
import { pdfUploadRecord, samePdfInventory, sameUpload, syncSession } from './sync-session.mjs';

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
