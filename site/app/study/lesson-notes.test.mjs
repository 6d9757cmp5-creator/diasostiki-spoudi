import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readPointNotes, phraseContext, phraseTitle, phraseOf } from './lesson-notes.mjs';

function saved(text, selection) {
  return { title: phraseTitle(selection, text) + 'Μάθημα', context: phraseContext(selection, text) };
}

test('old notes and whole paragraph highlights are not phrase selections', () => {
  for (const title of ['Μάθημα', 'Επισήμανση · Μάθημα']) {
    assert.equal(phraseOf({title, context: 'λέξη'}, 'λέξη και φράση'), null);
  }
});

test('a unique quote survives a moved position but not a changed or ambiguous quote', () => {
  const note = saved('Μια φράση', {start: 4, quote: 'φράση'});
  assert.deepEqual(phraseOf(note, 'Η φράση'), {start: 2, quote: 'φράση'});
  assert.equal(phraseOf(note, 'Η λέξη'), null);
  assert.equal(phraseOf(note, 'φράση ή φράση'), null);
});

test('the exact repeated occurrence needs unchanged surrounding words and count', () => {
  const text = 'Ναι εδώ, ναι εκεί, ναι τώρα';
  const selection = {start: text.lastIndexOf('ναι'), quote: 'ναι'};
  const note = saved(text, selection);
  assert.deepEqual(phraseOf(note, text), selection);
  assert.equal(phraseOf(note, text.replace('τώρα', 'αύριο')), null);
  assert.equal(phraseOf(note, text + ' ναι'), null);
  assert.throws(() => saved(text, {start: 0, quote: 'άλλο'}), /changed selection/);
});

import { paragraphSlots, noteId, notedParagraphs } from './lesson-notes.mjs';

const passages = ['intro', 'new example', 'second part', 'previous text', 'question'];
const parts = [null, '1', '2', null, null];
const note = context => ({title:'note', context});

test('old notes follow their original text and leave the new examples free', () => {
  const notes = [note('intro'), note('previous text'), note('question')];
  assert.deepEqual(paragraphSlots(passages, parts, notes), [1,'example-1','example-2',2,3]);
  assert.equal(notes[1].context,'previous text');
});

test('notes written after insertion keep the current numeric keys', () => {
  assert.deepEqual(paragraphSlots(passages, parts, passages.map(note)), [1,2,3,4,5]);
});

test('an earlier phrase and a later note on a different example coexist', () => {
  const old = saved('previous text',{start:0,quote:'previous'});
  assert.deepEqual(paragraphSlots(passages, parts, [null, old, note('second part')]), [1,'example-1',3,2,'original-3']);
});

test('ambiguous and missing excerpts stay out of both possible locations', () => {
  const both = saved('new example',{start:0,quote:'new'});
  const texts = ['intro','new example','second part','new detail','question'];
  assert.deepEqual(paragraphSlots(texts,parts,[null,both,note('missing')]),[1,'example-1','example-2','original-2','original-3']);
});

import { rememberReturn, takeReturn, noteScope, watchNoteScope } from './note-return.mjs';

test('note return is scoped to one navigation in this tab, without text or an account identifier', t => {
  const local = new Map(), tab = new Map(), listeners = new EventTarget();
  const storage = map => ({
    getItem:key => map.get(key) ?? null,
    setItem:(key,value) => map.set(key,value),
    removeItem:key => map.delete(key)
  });
  const globals = {localStorage:storage(local),sessionStorage:storage(tab),window:listeners};
  for (const [name,value] of Object.entries(globals)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(() => prior ? Object.defineProperty(globalThis,name,prior) : delete globalThis[name]);
  }
  let nav = 'navigate';
  t.mock.method(performance,'getEntriesByType',()=>[{type:nav}]);
  const key = 'ekab.note-return.v1', owner = 'ekab.sync.owner.v1', epoch = 'ekab.gs.context.v1';
  const id = 'a'.repeat(32), href = 'saek-course-10.html#lesson-7';
  local.set(owner,'sample-user');
  const scope = noteScope();
  rememberReturn(id,href);
  assert.deepEqual(Object.keys(JSON.parse(tab.get(key))).sort(),['at','context','href','id']);
  assert.ok(!tab.get(key).includes('sample-user'));
  assert.equal(takeReturn('saek-course-10.html#lesson-6'),null);
  assert.equal(takeReturn(href),id);
  assert.equal(takeReturn(href),null);
  for (nav of ['reload','back_forward']) {
    rememberReturn(id,href);
    assert.equal(takeReturn(href),null);
    assert.ok(!tab.has(key));
  }
  nav = 'navigate';
  for (const at of [Date.now()-62000,Date.now()+10000,'bad']) {
    tab.set(key,JSON.stringify({id,href,at,context:null}));
    assert.equal(takeReturn(href),null);
  }
  tab.set(key,'{');
  assert.equal(takeReturn(href),null);
  rememberReturn('invalid',href);
  assert.ok(!tab.has(key));
  rememberReturn(id,href);
  local.set(epoch,'new');
  assert.notEqual(noteScope(),scope);
  assert.equal(takeReturn(href),null);
  let resets=0;
  watchNoteScope(()=>resets++);
  rememberReturn(id,href);
  local.set(owner,'other');
  listeners.dispatchEvent(Object.assign(new Event('storage'),{key:owner}));
  assert.equal(resets,1);
  assert.ok(!tab.has(key));
  local.set(epoch,'after-back');
  listeners.dispatchEvent(new Event('pageshow'));
  assert.equal(resets,2);
  listeners.dispatchEvent(new Event('ekab:study-context'));
  assert.equal(resets,3);
  assert.equal(local.size,2);
});

test('international notes are read once and remain attached to their own passage', async t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  });
  const point = 'G-L1-01-T2';
  const raw = new TextEncoder().encode('paragraph|global|' + point + '|1');
  const id = Buffer.from(await crypto.subtle.digest('SHA-256', raw)).subarray(0, 16).toString('hex');
  let reads = 0;
  const item = {title:'Επισήμανση · Διεθνές πρότυπο · ' + point + ' · Θεωρία 2',
    body:'', section:'general', href:'', context:'Δείγμα', updatedAt:1};
  const getItem = () => { reads++; return JSON.stringify({[id]:item}); };
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{getItem}});
  const find = readPointNotes('global');
  assert.deepEqual(await find(point, item.context), {marked:true, phrase:null, returnId:id});
  assert.deepEqual(await find(point, 'Αλλαγή'), {marked:false, phrase:null, returnId:null});
  assert.equal(await find('G-L1-01-T3', item.context), undefined);
  assert.equal(reads, 1);
});

test('exercise prompts keep separate note ids across reordered items and never capture paragraph notes', async () => {
  const keys = ['exercise-90','exercise-101','exercise-106'];
  const ids = await Promise.all([...keys, 1, 2, 3].map(key => noteId('10','7',key)));
  const notes = Object.fromEntries(ids.map(id => [id, {title:'Επισήμανση · Μάθημα', context:'Ίδιο κείμενο'}]));
  const snippets = keys.map(() => 'Ίδιο κείμενο');
  const passages = await notedParagraphs('10','7',snippets,null,notes);
  assert.deepEqual([...passages.values()].map(row => row.returnId), ids.slice(3));
  const layout = {points:keys.reverse()};
  const prompts = await notedParagraphs('10','7',snippets,layout,notes);
  assert.deepEqual([...prompts.values()].map(row => row.returnId), ids.slice(0,3).reverse());
  const changed = await notedParagraphs('10','7',['Άλλη ερώτηση'],{points:[keys[0]]},notes);
  assert.equal(changed.get(1).returnId, null);
  assert.equal(changed.get(1).marked, false);
  assert.equal((await notedParagraphs('10','8',snippets,layout,notes)).size, 0);
});
