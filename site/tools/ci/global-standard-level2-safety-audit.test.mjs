import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../../global-standard/global-standard.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const level2 = data.levels.find(level => level.key === '2');

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(item => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => strings(item, out));
  return out;
}

test('Level 2 uses protocol-gated clinical judgment', () => {
  assert.ok(level2, 'Level 2 is present');
  const text = strings(level2).join('\n');
  assert.doesNotMatch(text, /επιμένει σε αποτυχημένη λαρυγγοσκόπηση >30 sec/i);
  assert.match(text, /σχέδιο αποτυχίας του τοπικού πρωτοκόλλου/);
  assert.match(text, /NEWS2.*δεν αποτελεί αυτόματο όριο/);
  assert.match(text, /αποκλείετε ACS με μία πρώιμη αρνητική hs-troponin/i);
  assert.match(text, /δεν επιβεβαιώνει ΠΕ/);
});

test('Every Level 2 lesson has source metadata and an OSCE', () => {
  assert.equal(level2.lessons.length, 6);
  for (const lesson of level2.lessons) {
    assert.ok(lesson.sources?.length, `${lesson.id} has sources`);
    assert.ok(lesson.osce?.station && lesson.osce?.scenario, `${lesson.id} has OSCE station/scenario`);
  }
});
