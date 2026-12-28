import test from 'node:test';
import assert from 'node:assert/strict';

test('only the first guest completion offers sync, even after several progress events', async t => {
  const hint = 'ekab.account.session-hint';
  const read = 'ekab.saek.read.v1.10.7';
  const seen = 'ekab.keep-progress.v1';
  const data = new Map([[hint, 'none']]);
  const shown = [];
  const node = () => Object.assign(new EventTarget(), {append() {}, setAttribute() {}});
  const globals = {
    window: new EventTarget(),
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
  complete();
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, ['keep-progress']);
});
