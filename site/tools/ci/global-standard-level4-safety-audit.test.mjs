import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../../global-standard/global-standard.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const level4 = data.levels.find(level => level.key === '4');

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(item => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => strings(item, out));
  return out;
}

test('Level 4 keeps airway, ventilation and pacing guidance conditional', () => {
  assert.ok(level4, 'Level 4 is present');
  const text = strings(level4).join('\n');
  assert.doesNotMatch(text, /ο ασθενής πεθαίνει/);
  assert.doesNotMatch(text, /αποτελεί Ψευδο-PEA/);
  assert.match(text, /δεν ονομάζεται από μόνη της pseudo-PEA/);
  assert.match(text, /σχέδιο B \(SGA\)/);
  assert.match(text, /κανένα μεμονωμένο όριο ή χρόνος δεν καθορίζει μόνος του/);
});

test('Every Level 4 lesson has an OSCE and protocol boundary', () => {
  assert.equal(level4.lessons.length, 4);
  for (const lesson of level4.lessons) {
    assert.ok(lesson.sources?.length, `${lesson.id} has sources`);
    assert.ok(lesson.osce?.critical?.length >= 3, `${lesson.id} has critical OSCE criteria`);
    assert.ok(lesson.protocol?.steps?.length, `${lesson.id} has protocol steps`);
  }
});
