import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../../global-standard/global-standard.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const level3 = data.levels.find(level => level.key === '3');

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(item => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => strings(item, out));
  return out;
}

test('Level 3 avoids fixed high-risk recipes outside protocol context', () => {
  assert.ok(level3, 'Level 3 is present');
  const text = strings(level3).join('\n');
  assert.doesNotMatch(text, /Σαλβουταμόλη 5 mg \+ Ιπρατρόπιο 500 mcg με οξυγόνο 6–8 L\/min/);
  assert.doesNotMatch(text, /D10W 100–150 mL IV.*επανάληψη έως 250 mL/);
  assert.doesNotMatch(text, /νεφελοποιητή με 100% οξυγόνο για >15–20 λεπτά/);
  assert.doesNotMatch(text, /θανατηφόρα 10πλάσια σφάλματα/);
  assert.match(text, /σύμφωνα με το ισχύον τοπικό pathway/);
  assert.match(text, /ανεξάρτητο διπλό έλεγχο/);
});

test('Every Level 3 lesson has medication safety boundaries', () => {
  assert.equal(level3.lessons.length, 4);
  for (const lesson of level3.lessons) {
    assert.ok(lesson.sources?.length, `${lesson.id} has sources`);
    assert.ok(lesson.protocol?.summary || lesson.protocol?.steps?.length, `${lesson.id} has protocol content`);
  }
});
