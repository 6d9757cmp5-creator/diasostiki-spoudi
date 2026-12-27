/* Προσθέτει τα οστάρια του αυτιού (σφύρα, άκμονας, αναβολέας) στον άτλαντα του ui-tools/anatomy-3d/exploded.
   One-off authoring tool, not run by CI. Λείπουν από την κύρια πηγή (Human-Atlas). Βρίσκονται στο
   bones.deep.glb του github.com/musi27/live-anatomy-atlas (commit 3fab82f9, public/models/body-rest/…),
   σχήματα Z-Anatomy, άδεια CC BY-SA 4.0 — ίδια πηγή με το build-nerves.mjs.
   npm i @gltf-transform/core @gltf-transform/extensions draco3dgltf σε φάκελο εκτός αποθετηρίου,
   EKAB_HERE σε αυτόν τον φάκελο. EAR_SRC = φάκελος με το bones.deep.glb.
   Μπορεί να ξανατρέξει: αντικαθιστά ό,τι πρόσθεσε την προηγούμενη φορά. */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const HERE = process.env.EKAB_HERE ? pathToFileURL(path.resolve(process.env.EKAB_HERE) + path.sep) : new URL('./', import.meta.url);
const { anatomyName } = await import(new URL('../greek-names.js', HERE));
const { meshes: readMeshes, referencePairs, fitWarp, partWriter, loadPage } = await import(new URL('gltf-source.mjs', HERE));
const SRC = process.env.EAR_SRC;
const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', HERE));
const OUT = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/ear-ossicles.bin.gz', HERE));
const CHUNK = 'local:ear-ossicles.bin.gz?v=1';
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });

let { page, rx, atlas } = loadPage(PAGE);
const meshes = filter => readMeshes(io, SRC, filter);

/* ευθυγράμμιση με τον δικό μας σκελετό: ίδια κοινά οστά (οδόντες, πλευρές, σπόνδυλοι, κρανιακά οστά) ως σημεία αναφοράς */
const pairs = referencePairs(atlas, await meshes(f => /bones\.deep/.test(f)));
console.log(pairs.length / 3, 'κοινά οστά για ευθυγράμμιση');
const warp = fitWarp(pairs);

const WANT = /^(malleus|incus|stapes)$/i;
const found = (await meshes(f => /bones\.deep/.test(f))).filter(m => WANT.test(m.name));

let chunk = atlas.chunks.findIndex(c => c[0] === CHUNK);
if (chunk >= 0) atlas.parts = atlas.parts.filter(p => p[3] !== chunk);
else chunk = atlas.chunks.length;

const w = partWriter();
function add(en, el, pos, idx) {
  const { posAt, nrmAt, idxAt, lo, hi } = w.add(pos, idx);
  atlas.parts.push([en, el, 'skeletal', chunk, posAt, nrmAt, idxAt, pos.length / 3, idx.length, ...lo, ...hi]);
}
const seen = new Set();
for (const m of found) {
  const en = (m.side === 'l' ? 'Left ' : 'Right ') + m.name.toLowerCase();
  if (seen.has(en)) continue; seen.add(en);
  const el = anatomyName(en, 'skeletal').el; if (!el) throw Error('χωρίς ελληνικό όνομα: ' + en);
  const pos = new Float32Array(m.pos.length);
  for (let i = 0; i < m.pos.length; i += 3) pos.set(warp(m.pos[i], m.pos[i + 1], m.pos[i + 2]), i);
  const idx = new Uint32Array(m.idx);
  add(en, el, pos, idx);
}
if (seen.size !== 6) throw Error('αναμένονταν 6 (σφύρα/άκμονας/αναβολέας x2), βρέθηκαν ' + seen.size);

const raw = w.buffer, gz = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(OUT, gz);
atlas.chunks[chunk] = [CHUNK, raw.length, gz.length];
const json = JSON.stringify(atlas).replace(/</g, '\\u003c');
page = page.replace(rx, (m, a, b, c) => a + json + c);
fs.writeFileSync(PAGE, page);
console.log(seen.size, 'κομμάτια ·', (raw.length / 1e3).toFixed(1), 'KB,', (gz.length / 1e3).toFixed(1), 'KB συμπιεσμένα');
console.log('σημεία αναφοράς σκελετού (κοινά οστά με το δικό μας άτλαντα):', pairs.length / 3);
