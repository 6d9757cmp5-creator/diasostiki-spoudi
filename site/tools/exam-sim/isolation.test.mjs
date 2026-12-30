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
  let removed = false;
  const practice = {hidden:true,dataset:{safetyId:'L-safe-simpractice'}};
  const elements = new Map([
    ['#simGuidance',{parentElement:{remove(){removed=true}}}],
    ['[data-safety-id="L-safe-simpractice"]',practice]
  ]);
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
  assert.ok(removed);
  assert.equal(practice.hidden,false);
  assert.deepEqual(reads,['ekab.examsim.practical.v1']);
  win.dispatchEvent(new Event('pageshow'));
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(writes,[]);
});

test('opening a rules link never starts or grades a paper', async t => {
  const calls = [];
  const storage = {getItem:k=>calls.push(k),setItem:k=>calls.push(k)};
  const doc = new EventTarget(), win = new EventTarget();
  doc.createElement = () => ({});
  const loc = {};
  for (const [name,value] of Object.entries({document:doc,window:win,location:loc,localStorage:storage})) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(() => {
      if (previous) Object.defineProperty(globalThis,name,previous);
      else delete globalThis[name];
    });
  }
  for (const [type,id] of [['saek','simsaek'],['eoppep','sim'],['practical','simpractice']]) {
    const written = {dataset:{safetyId:'L-safe-sim',saekId:'L-safe-simsaek'},remove(){}};
    const practice = {dataset:{safetyId:'L-safe-simpractice'},hidden:true,remove(){}};
    const links = [];
    const elements = new Map([
      ['#simGuidance',{parentElement:written}],['#simTitle',{}],
      ['[data-safety-id="L-safe-simpractice"]',practice],['#sim',{append:a=>links.push(a.href)}]
    ]);
    doc.querySelector = s => elements.get(s);
    loc.search = '?type='+type;
    loc.hash = '#L-safe-'+id;
    await import('./app.mjs?notice='+type);
    win.dispatchEvent(new Event('pageshow'));
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.deepEqual(links,['exam-sim.html?type='+type]);
    assert.deepEqual(calls,[]);
  }
});
