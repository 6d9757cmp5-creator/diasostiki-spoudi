import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {exerciseLink, supplementaryLinks} from './supplementary-notes.mjs';
import {noteId} from './lesson-notes.mjs';
import {validNote} from '../../services/notes/notes-store.js';

test('question and explanation notes open separate, stable exercise links', async () => {
  const bank = JSON.parse(readFileSync(new URL('../../content/saek/supplementary-exercises.json', import.meta.url), 'utf8'));
  const links = await supplementaryLinks();
  assert.equal(links.size, 2 * bank.length);
  for (const {id} of bank) {
    const href = 'theory.html?mode=exam&section=practice&type=mcq&exercise=' + id;
    assert.equal(links.get(await noteId('eoppep', id, 1)), href);
    assert.equal(links.get(await noteId('eoppep', id, 2)), href + '&view=explanation');
  }
  assert.ok(validNote({title:'Τίτλος', section:'eoppep', context:'', body:'', href:'', updatedAt:Date.now()}));
});

test('unknown exercises and invalid slots cannot create a note destination', () => {
  for (const id of ['EOP-A-105','officialpilot-007','study-078','erc25-01&view=explanation','']) {
    assert.equal(exerciseLink(id, 1), '');
  }
  assert.equal(exerciseLink('erc25-01', 0), '');
});
