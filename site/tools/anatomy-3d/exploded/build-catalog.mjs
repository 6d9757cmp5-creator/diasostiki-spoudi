/* Embeds a compact catalogue of the whole atlas (names from greek-names.js, where each mesh sits in the
   pinned download) into ui-tools/anatomy-3d/exploded/index.html.  node site/tools/anatomy-3d/exploded/build-catalog.mjs */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { anatomyName } from '../greek-names.js';
import { atlasPoint } from '../../../services/report/atlas-points.mjs';

const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', import.meta.url));
const CDN = 'https://cdn.jsdelivr.net/gh/slorksmo/Human-Atlas@5bb5713aab18d7fe9380c3339eb09f173491ea06/public/models/';
/* γυναικείο: μόνο τα συστήματα που διαφέρουν· ίδια καρφιτσωμένη πηγή με το «Ολόκληρο σώμα» */
const FEMALE = 'https://cdn.jsdelivr.net/gh/HiMahendraBeniwal/female-atlas@b0a20fa3a009ca5f6bfa07b7479312e04c862af2/public/models/';
const read = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw Error(url + ' ' + r.status); return r.json(); };
const atlas = await read(CDN + 'atlas.json');
const woman = await read(FEMALE + 'atlas.json');
const round = v => Math.round(v * 1e4) / 1e4;
const entry = (p, chunk) => [p.name, anatomyName(p.name, p.system).el || 0, p.system, chunk, p.positions, p.normals, p.indices, p.vertexCount, p.indexCount, ...p.bounds[0].map(round), ...p.bounds[1].map(round)];
const parts = atlas.parts.map(p => entry(p, p.chunk));
const file = c => String(c.gzip).split('/').pop();
const chunks = atlas.chunks.map(c => [file(c), c.bytes, c.gzipBytes]);
const hers = woman.parts.filter(p => ['reproductive', 'pregnancy', 'urinary'].includes(p.system));
const needed = [...new Set(hers.map(p => p.chunk))].sort((a, b) => a - b);
const female = hers.map(p => entry(p, chunks.length + needed.indexOf(p.chunk)));
chunks.push(...needed.map(i => [FEMALE + file(woman.chunks[i]), woman.chunks[i].bytes, woman.chunks[i].gzipBytes]));
/* «Αναφορά λάθους» στην εξάσκηση: οι ίδιοι κωδικοί σημείων με πριν, ανά θέση κομματιού */
const points = {};
atlas.parts.forEach((p, i) => { const code = atlasPoint('male', p.id); if (code) points[i] = code; });
hers.forEach((p, i) => { const code = atlasPoint('female', p.id); if (code) points[100000 + i] = code; });
const json = JSON.stringify({ base: CDN, chunks, parts, female, points }).replace(/</g, '\\u003c');
const page = fs.readFileSync(PAGE, 'utf8');
fs.writeFileSync(PAGE, page.replace(/(<script type="application\/json" id="atlas">)[\s\S]*?(<\/script>)/, (m, a, b) => a + json + b));
const named = parts.filter(p => p[1]).length;
console.log(parts.length, 'parts,', named, 'with a Greek name,', female.length, 'female parts,', Object.keys(points).length, 'report points,', chunks.length, 'chunks,', Math.round(json.length / 1024), 'KB');
