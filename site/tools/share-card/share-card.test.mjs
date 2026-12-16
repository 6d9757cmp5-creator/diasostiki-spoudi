import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withShareCard } from './share-card.mjs';

const page = '<!doctype html><html><head><meta name="description" content="Φάρμακα"><title>Φαρμακολογία | Διασωστική Σπουδή</title></head></html>';

test('a page without a card gets title, description, its own URL and the image', () => {
  const out = withShareCard(Buffer.from(page), 'farmaka.html').toString();
  assert.match(out, /<meta property="og:title" content="Φαρμακολογία \| Διασωστική Σπουδή">/);
  assert.match(out, /<meta property="og:description" content="Φάρμακα">/);
  assert.match(out, /og:url" content="https:\/\/6d9757cmp5-creator\.github\.io\/diasostiki-spoudi\/farmaka\.html"/);
  assert.match(out, /og:image" content="[^"]+ekab-share-card\.jpg"/);
  assert.match(out, /twitter:card" content="summary_large_image"/);
});

test('a page that already has a card is left untouched', () => {
  const own = page.replace('</title>', '</title><meta property="og:image" content="x.jpg">');
  assert.equal(withShareCard(own, 'a.html'), own);
});

test('quotes in a title cannot break the attribute', () => {
  const out = withShareCard('<title>Το "ΑΒΓ"</title>', 'b.html');
  assert.match(out, /og:title" content="Το &quot;ΑΒΓ&quot;"/);
});
