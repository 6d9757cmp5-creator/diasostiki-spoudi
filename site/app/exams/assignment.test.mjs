import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { suggest, makeCode, subject, mailtoLink, TO } from './assignment.mjs';

const data = JSON.parse(fs.readFileSync(new URL('../../content/assignments/topics.json', import.meta.url), 'utf8'));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('one suggestion per difficulty, and every task points to a real page', () => {
  const s = suggest(data, [], 3, rnd);
  assert.deepEqual(s.map((x) => x.difficulty), ['easy', 'medium', 'hard']);
  for (const t of data.tasks) assert.ok(fs.existsSync(new URL('../../pages/source/' + (t.page.startsWith('saek') ? 'saek/' : 'study/') + t.page, import.meta.url)), t.page);
});

test('tasks not given before come first; a repeat is allowed when all were given', () => {
  const easy = data.tasks.filter((t) => t.difficulty === 'easy').map((t) => t.id);
  const left = easy[0];
  const s = suggest(data, easy.slice(1), 3, rnd);
  assert.equal(s[0].id, left);
  assert.equal(suggest(data, data.tasks.map((t) => t.id), 3, rnd).length, 3);
});

test('subject and mail link follow the agreed form', () => {
  const d = { path: 'ΣΑΕΚ', level: 'Επίπεδο 2', topic: 'Αναφυλαξία', question: 'Ε', code: makeCode(1735000000000, () => 0.5) };
  assert.match(d.code, /^ΕΡ-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  assert.equal(subject(d), `[Εργασία] ΣΑΕΚ, Επίπεδο 2, Αναφυλαξία, ${d.code}`);
  const link = mailtoLink(d);
  assert.ok(link.startsWith('mailto:' + TO + '?subject='));
  assert.ok(decodeURIComponent(link).includes('επισύναψε το αρχείο'));
});
