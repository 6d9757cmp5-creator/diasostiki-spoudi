import test from 'node:test';
import assert from 'node:assert/strict';

test('a practical simulation registers only its own timer, even with an expired written exam', async t => {
  const reads = [];
  const writes = [];
  const written = {type:'eoppep', done:false, startedAt:Date.now()-4*3600000, at:0, answers:[''],
    topics:[{id:'sample',section:'eoppep',question:'Sample',answer:'Example'}]};
  const storage = {
    getItem(key) {
      reads.push(key);
      return key === 'ekab.examsim.eoppep.v1' ? JSON.stringify(written) : null;
    },
    setItem(key) { writes.push(key); }
  };
  const doc = new EventTarget();
  const elements = new Map();
  doc.querySelector = selector => {
    if (selector === '#simResume') return null;
    if (!elements.has(selector)) elements.set(selector, {});
    return elements.get(selector);
  };
  doc.getElementById = id => doc.querySelector('#' + id);
  const win = new EventTarget();
  const globals = {window:win, document:doc, localStorage:storage, location:{search:'?type=practical'}};
  for (const [name,value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(() => {
      if (previous) Object.defineProperty(globalThis,name,previous);
      else delete globalThis[name];
    });
  }
  await import('./app.mjs');
  for (let i=0; i<100 && !doc.querySelector('#simStart').onclick; i++) {
    await new Promise(resolve => setTimeout(resolve,10));
  }
  assert.equal(typeof doc.querySelector('#simStart').onclick,'function');
  assert.deepEqual(reads,['ekab.examsim.practical.v1']);
  win.dispatchEvent(new Event('pageshow'));
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(writes,[]);
});
