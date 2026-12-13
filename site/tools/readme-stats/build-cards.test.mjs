import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statsCard, newsCard, latestNotes } from './build-cards.mjs';
import { countStats } from './build-stats.mjs';

const version = JSON.parse(readFileSync(new URL('../../version.json', import.meta.url), 'utf8'));

test('the numbers card shows every count from countStats', () => {
  const stats = countStats();
  for (const width of [848, 420]) {
    const svg = statsCard(stats, width);
    assert.match(svg, /^<svg [^>]*role="img"/);
    for (const value of Object.values(stats)) assert.ok(svg.includes(`>${value}<`), value);
    assert.doesNotMatch(svg, /<script|on\w+=/i);
  }
});

test('what is new uses the latest version notes, newest first', () => {
  const notes = latestNotes(version);
  assert.equal(notes.length, 3);
  assert.equal(notes[0].v, version.version);
  const svg = newsCard(version, 420);
  assert.ok(svg.includes(version.version));
  assert.ok(Number(svg.match(/height="(\d+)"/)[1]) > 100);
});

test('notes text is escaped', () => {
  const svg = newsCard({ version: '1.0.0', build: '2026-12-13', notes: '1.0.0 — a <b> & "c"' }, 848);
  assert.ok(svg.includes('a &lt;b&gt; &amp; &quot;c&quot;'));
  assert.ok(svg.includes('13 Δεκεμβρίου 2026'));
});
