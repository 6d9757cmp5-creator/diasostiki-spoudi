import test from 'node:test';
import assert from 'node:assert/strict';

function setup(t) {
  const hint = 'ekab.account.session-hint';
  const read = 'ekab.saek.read.v1.10.7';
  const seen = 'ekab.keep-progress.v1';
  const data = new Map([[hint, 'none']]);
  const shown = [], removed = [];
  const pending = 'ekab.keep-progress.pending.v1';
  const session = new Map();
  const node = () => Object.assign(new EventTarget(), {
    append() {}, setAttribute() {}, contains() { return false; }, remove() { removed.push(this.id); }
  });
  const globals = {
    window: new EventTarget(),
    sessionStorage: {
      getItem: key => session.get(key) ?? null,
      removeItem: key => session.delete(key)
    },
    localStorage: {
      get length() { return data.size; },
      key: i => [...data.keys()][i],
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value)
    },
    document: Object.assign(new EventTarget(), {
      createElement: node, getElementById: () => null,
      head: node(), body: {append: box => shown.push(box.id)}
    })
  };
  for (const [key, value] of Object.entries(globals)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {configurable:true, value});
    t.after(() => {
      if (prior) Object.defineProperty(globalThis, key, prior);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  t.mock.timers.enable({apis:['setTimeout']});
  return {hint, read, seen, data, shown, removed, pending, session};
}

test('only the first guest completion offers sync, even after several progress events', async t => {
  const {hint, read, seen, data, shown, removed} = setup(t);
  await import('./keep-progress.mjs');
  const notify = () => window.dispatchEvent(new Event('ekab:progress-changed'));
  const complete = () => { data.set(read, '1'); notify(); };
  const undo = () => { data.delete(read); notify(); };
  complete();
  undo();
  t.mock.timers.tick(1000);
  assert.equal(data.has(seen), false);
  complete();
  data.set(hint, 'yes');
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, []);
  undo();
  data.set(hint, 'none');
  complete();
  notify();
  t.mock.timers.tick(1000);
  assert.equal(data.get(seen), '1');
  undo();
  assert.deepEqual(removed, ['keep-progress']);
  complete();
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, ['keep-progress']);
});

test('quick navigation defers the first offer until the tab and lesson are visible', async t => {
  const {read, seen, data, shown, pending, session} = setup(t);
  data.set(read, '1');
  session.set(pending, '1');
  document.hidden = true;
  await import('./keep-progress.mjs?navigation');
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, []);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  document.querySelector = () => ({open:true});
  t.mock.timers.tick(1000);
  assert.equal(data.has(seen), false);
  assert.equal(session.has(pending), true);
  document.querySelector = () => null;
  document.dispatchEvent(new Event('close'));
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, ['keep-progress']);
  assert.equal(session.has(pending), false);
  assert.equal(data.get(read), '1');
});

test('a remote completion does not prompt, and a remote sign-in cancels a visible offer', async t => {
  const {hint, read, data, shown, removed} = setup(t);
  await import('./keep-progress.mjs?storage');
  const storage = key => window.dispatchEvent(Object.assign(new Event('storage'), {key}));
  data.set(read, '1');
  storage(read);
  window.dispatchEvent(new Event('ekab:progress-changed'));
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, []);
  data.delete(read);
  storage(read);
  data.set(read, '1');
  window.dispatchEvent(new Event('ekab:progress-changed'));
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, ['keep-progress']);
  data.set(hint, 'yes');
  storage(hint);
  assert.deepEqual(removed, ['keep-progress']);
  assert.equal(data.get(read), '1');
});

test('a download question appearing during the delay postpones the reminder until dismissal', async t => {
  const {read, seen, data, shown} = setup(t);
  await import('./keep-progress.mjs?offline');
  data.set(read, '1');
  window.dispatchEvent(new Event('ekab:progress-changed'));
  document.querySelector = selector => selector.includes('.b-offline-note') ? {} : null;
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, []);
  assert.equal(data.has(seen), false);
  document.querySelector = () => null;
  window.dispatchEvent(new Event('ekab:offline-note-closed'));
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, ['keep-progress']);
  assert.equal(data.get(read), '1');
});

test('undo while the download question is open cancels the queued reminder', async t => {
  const {read, seen, data, shown} = setup(t);
  await import('./keep-progress.mjs?offline-undo');
  document.querySelector = selector => selector.includes('.b-offline-note') ? {} : null;
  data.set(read, '1');
  window.dispatchEvent(new Event('ekab:progress-changed'));
  t.mock.timers.tick(1000);
  data.delete(read);
  window.dispatchEvent(new Event('ekab:progress-changed'));
  document.querySelector = () => null;
  window.dispatchEvent(new Event('ekab:offline-note-closed'));
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, []);
  assert.equal(data.has(seen), false);
});
