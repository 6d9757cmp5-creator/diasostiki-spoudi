/* Embeds a compact catalogue of the whole atlas (names from greek-names.js, where each mesh sits in the
   pinned download) into ui-tools/anatomy-3d/exploded/index.html.  node site/tools/anatomy-3d/exploded/build-catalog.mjs */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { anatomyName } from '../greek-names.js';

const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', import.meta.url));
const CDN = 'https://cdn.jsdelivr.net/gh/slorksmo/Human-Atlas@5bb5713aab18d7fe9380c3339eb09f173491ea06/public/models/';
const atlas = await (await fetch(CDN + 'atlas.json', { signal: AbortSignal.timeout(60000) })).json();
const round = v => Math.round(v * 1e4) / 1e4;
const parts = atlas.parts.map(p => [p.name, anatomyName(p.name, p.system).el || 0, p.system, p.chunk, p.positions, p.normals, p.indices, p.vertexCount, p.indexCount, ...p.bounds[0].map(round), ...p.bounds[1].map(round)]);
const chunks = atlas.chunks.map(c => [String(c.gzip).split('/').pop(), c.bytes, c.gzipBytes]);
const json = JSON.stringify({ base: CDN, chunks, parts }).replace(/</g, '\\u003c');
const page = fs.readFileSync(PAGE, 'utf8');
fs.writeFileSync(PAGE, page.replace(/(<script type="application\/json" id="atlas">)[\s\S]*?(<\/script>)/, (m, a, b) => a + json + b));
const named = parts.filter(p => p[1]).length;
console.log(parts.length, 'parts,', named, 'with a Greek name,', chunks.length, 'chunks,', Math.round(json.length / 1024), 'KB');
