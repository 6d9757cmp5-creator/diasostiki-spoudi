import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../global-standard/global-standard.json');
const data = JSON.parse(fs.readFileSync(root, 'utf8'));
const level1 = data.levels.find(level => level.key === '1');

function allStrings(value, output = []) {
  if (typeof value === 'string') output.push(value);
  else if (Array.isArray(value)) value.forEach(item => allStrings(item, output));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => allStrings(item, output));
  return output;
}

test('Level 1 contains the focused safety-audit corrections', () => {
  assert.ok(level1, 'Level 1 is present');
  const text = allStrings(level1).join('\n');
  assert.doesNotMatch(text, /μην διακόψετε ποτέ το οξυγόνο/i);
  assert.doesNotMatch(text, /Η ΜΟΝΗ αιτιολογική θεραπεία/i);
  assert.doesNotMatch(text, /ΠΟΤΕ διττανθρακικά σε αμιγή αναπνευστική οξέωση/i);
  assert.doesNotMatch(text, /μην αποκλείετε ποτέ κρυφή.*αιμορραγία/i);
  assert.match(text, /τιτλοποιήστε προς τον κατάλληλο στόχο/);
  assert.match(text, /αναζητήστε ενεργά κρυφή.*αιμορραγία/);
  assert.match(text, /Τα διττανθρακικά δεν αποτελούν ρουτίνα/);
});

test('Level 1 keeps source display metadata separate from lesson prose', () => {
  assert.equal(level1.lessons.length, 6);
  for (const lesson of level1.lessons) {
    assert.ok(Array.isArray(lesson.sources) && lesson.sources.length > 0, `${lesson.id} has sources`);
    for (const question of lesson.quiz ?? []) {
      assert.equal(typeof question.source, 'string', `${lesson.id} question has source metadata`);
    }
  }
});
