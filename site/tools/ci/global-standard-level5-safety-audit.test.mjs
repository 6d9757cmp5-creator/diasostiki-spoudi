import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../../global-standard/global-standard.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const level5 = data.levels.find(level => level.key === '5');

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(item => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => strings(item, out));
  return out;
}

test('Level 5 avoids blanket high-risk emergency recipes', () => {
  assert.ok(level5, 'Level 5 is present');
  const text = strings(level5).join('\n');
  assert.doesNotMatch(text, /NEWS2 ≥5 \/ Red Flags/);
  assert.doesNotMatch(text, /ΟΧΙ πτώση ΑΠ στο πεδίο/);
  assert.doesNotMatch(text, /≥2 L NaCl 0\.9%.*≥20–30 min/);
  assert.doesNotMatch(text, /1\.000 mL NaCl 0\.9% \(όχι Ringer’s!\)/);
  assert.match(text, /με το ισχύον stroke\/neurocritical protocol/);
  assert.match(text, /κανένα συγκεκριμένο διάλυμα ή προληπτικός συνδυασμός/);
  assert.match(text, /άμεση άφθονη έκπλυση/);
});

test('Every Level 5 lesson has an OSCE and protocol content', () => {
  assert.equal(level5.lessons.length, 9);
  for (const lesson of level5.lessons) {
    assert.ok(lesson.sources?.length, `${lesson.id} has sources`);
    assert.ok(lesson.osce?.critical?.length >= 3, `${lesson.id} has critical OSCE criteria`);
    assert.ok(lesson.protocol?.steps?.length >= 4, `${lesson.id} has protocol steps`);
  }
});
