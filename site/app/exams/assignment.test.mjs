import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { suggest, makeCode, subject, mailtoLink, combos, TO } from './assignment.mjs';

const data = JSON.parse(fs.readFileSync(new URL('../../content/assignments/topics.json', import.meta.url), 'utf8'));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('three suggestions with different topics', () => {
  const s = suggest(data, [], 3, rnd);
  assert.equal(s.length, 3);
  assert.equal(new Set(s.map((x) => x.topic)).size, 3);
});

test('combinations not given before come first, duplicates only when nothing else is left', () => {
  const all = combos(data);
  const keep = [], seen = new Set();
  for (const c of all) if (!seen.has(c.topic) && keep.length < 3) { seen.add(c.topic); keep.push(c.key); }
  const given = all.map((c) => c.key).filter((k) => !keep.includes(k));
  const s = suggest(data, given, 3, rnd);
  assert.deepEqual(s.map((x) => x.key).sort(), keep.slice().sort());
  const only = suggest(data, all.map((c) => c.key), 3, rnd);
  assert.equal(only.length, 3);
});

test('subject and mail link follow the agreed form', () => {
  const d = { path: 'ΣΑΕΚ', level: 'Επίπεδο 2', topic: 'Αναφυλαξία', question: 'Ε', code: makeCode(1735000000000, () => 0.5) };
  assert.match(d.code, /^ΕΡ-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  assert.equal(subject(d), `[Εργασία] ΣΑΕΚ, Επίπεδο 2, Αναφυλαξία, ${d.code}`);
  const link = mailtoLink(d);
  assert.ok(link.startsWith('mailto:' + TO + '?subject='));
  assert.ok(decodeURIComponent(link).includes('επισύναψε το αρχείο'));
});
