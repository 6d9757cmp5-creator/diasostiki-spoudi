import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publishedPrompt} from './active-prompt.mjs';
import {roundPoint} from './round-notes.mjs';

const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
test('active exam notes use the published question slot, never the answer or draft', () => {
  const sources = [read('../../official_questions.json'), read('../../content/saek/exam-bank.json').items];
  const keys = new Set();
  for (const items of sources) {
    const bank = new Map(items.map(item => [item.id,item]));
    for (const {id, question} of items) {
      const prompt = publishedPrompt(id,question,bank);
      assert.deepEqual(prompt,roundPoint(id));
      assert.notDeepEqual(prompt,roundPoint(id,false,true));
      assert.equal(publishedPrompt(id,question+' …',bank),null);
      assert.equal(publishedPrompt(id,'',bank),null);
      assert.equal(publishedPrompt(id,question,new Map()),null);
      keys.add([prompt.course,prompt.lesson,prompt.para].join('/'));
    }
  }
  assert.equal(keys.size,561);
});
