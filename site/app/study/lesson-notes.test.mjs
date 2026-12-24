import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { phraseContext, phraseTitle, phraseOf } from './lesson-notes.mjs';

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

import { paragraphSlots } from './lesson-notes.mjs';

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
