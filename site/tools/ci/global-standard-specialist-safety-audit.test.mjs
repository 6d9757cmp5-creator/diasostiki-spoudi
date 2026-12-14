import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../../global-standard/global-standard.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const specialist = data.levels.find(level => level.key === 'specialist');

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(item => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => strings(item, out));
  return out;
}

test('Specialist content avoids universal device and kit recipes', () => {
  assert.ok(specialist, 'Specialist level is present');
  const text = specialist.lessons.flatMap(lesson => lesson.protocol?.steps ?? []).join('\n');
  assert.doesNotMatch(text, /χειροκίνητο φούσκωμα\/ξεφούσκωμα με σύριγγα/);
  assert.doesNotMatch(text, /Επί ανίχνευσης ελεύθερου κοιλιακού υγρού \+ ΣΑΠ <90 mmHg/);
  assert.doesNotMatch(text, /Ατροπίνη 2 mg IM \(επανάληψη κάθε 5–10 min/);
  assert.doesNotMatch(text, /Αποφύγετε ΜΣΑΦ \(Ασπιρίνη\/Ιβουπροφαίνη\) σε τραυματία!/);
  assert.match(text, /το ισχύον CBRN πρωτόκολλο/);
  assert.match(text, /δεν υπάρχει καθολικός κανόνας χρόνου/);
});

test('Every specialist lesson has source metadata and an OSCE', () => {
  assert.equal(specialist.lessons.length, 5);
  for (const lesson of specialist.lessons) {
    assert.ok(lesson.sources?.length, `${lesson.id} has sources`);
    assert.ok(lesson.osce?.critical?.length >= 3, `${lesson.id} has critical OSCE criteria`);
  }
});
