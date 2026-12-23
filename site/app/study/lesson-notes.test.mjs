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
