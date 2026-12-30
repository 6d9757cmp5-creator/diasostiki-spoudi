import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasPoints, atlasPage} from './atlas-points.mjs';
import {atlasExercise, atlasNote} from '../../tools/anatomy-3d/atlas-notes.mjs';

test('Atlas notes return to their exact structure and exercise without personal text in the URL', () => {
  const keys = new Set();
  for (const id of atlasPoints()) {
    if (!atlasExercise(id,'find')) continue;
    for (const mode of ['find','name']) {
      const exercise = atlasExercise(id,mode);
      keys.add(exercise.lesson);
      for (const prefix of ['', 'Επισήμανση · ', 'Επισήμανση φράσης · ']) {
        const note = {section:'general', title:prefix + exercise.chapter, body:'synthetic', href:''};
        const [item] = atlasNote(note);
        assert.equal(item.href, atlasPage + '?review=' + id + '&practice=' + mode);
        assert.equal(item.title, prefix + exercise.displayLabel);
      }
    }
  }
  assert.equal(keys.size, 2812 * 2);
});

test('Atlas notes reject unknown modes, ambiguous receipts and foreign links', () => {
  for (const id of ['A-f-09','A-f-10','A-v1-9999','A-v1-0001&other=1','']) {
    assert.equal(atlasExercise(id,'find'), undefined);
    assert.deepEqual(atlasNote({section:'general', title:'Ανατομία 3D · ' + id + ' · Εντοπισμός'}), []);
  }
  assert.equal(atlasExercise('A-v1-0001','other'),undefined);
  const title = atlasExercise('A-v1-0001','name').chapter;
  assert.deepEqual(atlasNote({title, section:'general', href:'other.html'}), []);
  assert.deepEqual(atlasNote({title, section:'saek'}), []);
});
