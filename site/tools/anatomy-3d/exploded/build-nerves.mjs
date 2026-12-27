/* Προσθέτει τα νεύρα του σώματος και τον νωτιαίο μυελό στον άτλαντα του ui-tools/anatomy-3d/exploded.
   One-off authoring tool, not run by CI. Όπως το build-geometry: npm i @gltf-transform/core @gltf-transform/extensions draco3dgltf,
   αντιγραφή δίπλα στο node_modules και EKAB_HERE σε αυτόν τον φάκελο. NERVES_SRC = φάκελος με τα έξι αρχεία:
   body-rest_{nerves,bones}.{deep,outer}.glb και upper-limb-left_{nerves,bones}.glb από το
   github.com/musi27/live-anatomy-atlas (commit 3fab82f9, public/models/…), σχήματα Z-Anatomy, άδεια CC BY-SA 4.0.
   Μπορεί να ξανατρέξει: αντικαθιστά ό,τι πρόσθεσε την προηγούμενη φορά. */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const HERE = process.env.EKAB_HERE ? pathToFileURL(path.resolve(process.env.EKAB_HERE) + path.sep) : new URL('./', import.meta.url);
const { nerveName } = await import(new URL('nerve-names.js', HERE));
const { faceOut, meshes: readMeshes, box, referencePairs, fitWarp, partWriter, loadPage } = await import(new URL('gltf-source.mjs', HERE));
const SRC = process.env.NERVES_SRC;
const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', HERE));
const OUT = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/nerves.bin.gz', HERE));
const CHUNK = 'local:nerves.bin.gz?v=3';
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });

let { page, rx, atlas } = loadPage(PAGE);
const meshes = filter => readMeshes(io, SRC, filter);

/* ευθυγράμμιση με τον δικό μας σκελετό: κοινή κλίμακα και μετατόπιση, μετά τοπική διόρθωση από τα ίδια οστά (κέντρο, κάτω άκρη, πάνω άκρη) */
const pairs = referencePairs(atlas, await meshes(f => /bones/.test(f)));
const warp = fitWarp(pairs);

/* ποια κομμάτια: περιφερικά νεύρα, πλέγματα, συμπαθητικό, νωτιαίος μυελός (ο εγκέφαλος και τα μάτια υπάρχουν ήδη) */
const WANT = /nerve|plexus|sympathetic|spinal ganglion|root of spinal|cauda equina|white matter of spinal cord|branch of|branches of/i;
const SKIP = /nucleus|optic|oculomotor|trochlear|ophthalmic|septal nuclei|choroid/i;
const found = (await meshes(f => /nerves/.test(f))).filter(m => WANT.test(m.name) && !SKIP.test(m.name));

/* ό,τι είχε προστεθεί πριν βγαίνει */
let chunk = atlas.chunks.findIndex(c => c[0] === CHUNK);
if (chunk >= 0) atlas.parts = atlas.parts.filter(p => p[3] !== chunk);
else chunk = atlas.chunks.length;

const seen = new Set(), missing = [];
const w = partWriter();
function add(en, el, pos, idx) {
  const { posAt, nrmAt, idxAt, lo, hi } = w.add(pos, idx);
  atlas.parts.push([en, el, 'nervous', chunk, posAt, nrmAt, idxAt, pos.length / 3, idx.length, ...lo, ...hi]);
}
for (const m of found) {
  const base = m.name === 'White matter of spinal cord' ? 'Spinal cord' : m.name.replace(/ \([IVX]+\)$/, '');
  const en = m.side ? (m.side === 'l' ? 'Left ' : 'Right ') + base[0].toLowerCase() + base.slice(1) : base;
  if (seen.has(en)) continue; seen.add(en);
  const el = nerveName(base, m.side); if (!el) { missing.push(base); continue; }
  const pos = new Float32Array(m.pos.length);
  for (let i = 0; i < m.pos.length; i += 3) pos.set(warp(m.pos[i], m.pos[i + 1], m.pos[i + 2]), i);
  const idx = new Uint32Array(m.idx);
  add(en, el, pos, idx);
}
/* Φρενικό νεύρο: δεν υπάρχει στο Z-Anatomy. Σχεδιάζεται σχηματικά πάνω στη γνωστή του πορεία, με σημεία από τον ίδιο τον άτλαντα:
   ρίζα στον Α4, μπροστά από τον πρόσθιο σκαληνό, δίπλα στα μεγάλα αγγεία και στο περικάρδιο, ως το διάφραγμα. */
const cache = new Map();
async function verts(en) {
  const p = atlas.parts.find(q => q[0] === en); if (!p) throw Error('λείπει από τον άτλαντα: ' + en);
  if (!cache.has(p[3])) cache.set(p[3], (async () => { const r = await fetch(new URL(atlas.chunks[p[3]][0], atlas.base)); if (!r.ok) throw Error(r.status); let b = Buffer.from(await r.arrayBuffer()); if (b[0] === 31 && b[1] === 139) b = zlib.gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); })());
  const f = new Float32Array(await cache.get(p[3]), p[4], p[7] * 3);
  return Array.from({ length: p[7] }, (_, i) => [f[i * 3], f[i * 3 + 1], f[i * 3 + 2]]);
}
/* σημείο πάνω στην επιφάνεια ενός μέρους, σε ύψος y, προς την κατεύθυνση dir, λίγο έξω από αυτήν */
async function on(en, y, dir, z) {
  const all = await verts(en);
  for (let h = .004; h < .05; h += .004) {
    const near = all.filter(v => Math.abs(v[1] - y) < h && (z === undefined || Math.abs(v[2] - z) < .012));
    if (near.length) { const d = v => v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2], v = near.reduce((a, b) => d(b) > d(a) ? b : a, near[0]); return v.map((c, k) => c + dir[k] * .0025); }
  }
  throw Error('χωρίς σημείο: ' + en + ' ' + y);
}
async function onDiaphragm(x, z) {
  const near = (await verts('Diaphragm')).filter(v => Math.hypot(v[0] - x, v[2] - z) < .014), v = near.reduce((a, b) => b[1] > a[1] ? b : a, near[0]);
  return [v[0], v[1] + .0015, v[2]];
}
const L = [1, 0, 0], R = [-1, 0, 0], FRONT = [0, 0, 1];
const route = {
  r: [[-.024, 1.497, -.022], await on('Right scalenus anterior', 1.466, FRONT), await on('Right scalenus anterior', 1.434, FRONT),
    await on('Right brachiocephalic vein', 1.398, R), await on('Superior vena cava', 1.37, R), await on('Wall of right atrium', 1.335, R, .018),
    await on('Wall of right atrium', 1.303, R, .018), await on('Wall of right atrium', 1.275, R, .018), await onDiaphragm(-.032, .016)],
  l: [[.023, 1.497, -.022], await on('Left scalenus anterior', 1.466, FRONT), await on('Left scalenus anterior', 1.434, FRONT),
    await on('Left subclavian artery', 1.4, FRONT), await on('Arch of aorta', 1.378, L, .006), await on('Pulmonary trunk', 1.352, L, .024),
    await on('Wall of ventricle', 1.322, L, .02), await on('Wall of ventricle', 1.3, L, .02), await on('Wall of ventricle', 1.275, L, .018), await onDiaphragm(.062, .025)]
};
/* ομαλός σωλήνας κατά μήκος των σημείων */
function tube(pts, radius = .0008, sides = 8, steps = 10) {
  const at = i => pts[Math.max(0, Math.min(pts.length - 1, i))], line = [];
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < steps; j++) {
    const t = j / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    line.push([0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  line.push(pts.at(-1));
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const pos = [], idx = [];
  let n = [1, 0, 0];
  line.forEach((p, i) => {
    const t = unit([0, 1, 2].map(k => line[Math.min(line.length - 1, i + 1)][k] - line[Math.max(0, i - 1)][k]));
    const dot = n[0] * t[0] + n[1] * t[1] + n[2] * t[2];
    n = unit(n.map((c, k) => c - dot * t[k]));
    const b = cross(t, n);
    for (let j = 0; j < sides; j++) { const a = 2 * Math.PI * j / sides; for (let k = 0; k < 3; k++) pos.push(p[k] + radius * (Math.cos(a) * n[k] + Math.sin(a) * b[k])); }
  });
  for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides;
    idx.push(a, b, c, b, d, c);
  }
  return { pos, idx };
}
for (const [side, pts] of Object.entries(route)) {
  /* οι ρίζες Α3 και Α5 ενώνονται με τον κορμό πάνω στον σκαληνό */
  const main = tube(pts), sx = pts[0][0];
  for (const root of [[[sx * .95, 1.51, -.022], pts[1]], [[sx, 1.482, -.024], pts[1]]]) {
    const r = tube(root, .0006), base = main.pos.length / 3;
    main.pos.push(...r.pos); main.idx.push(...r.idx.map(i => i + base));
  }
  faceOut(main.pos, main.idx);
  add(side === 'l' ? 'Left phrenic nerve' : 'Right phrenic nerve', nerveName('Phrenic nerve', side), Float32Array.from(main.pos), new Uint32Array(main.idx));
  seen.add('phrenic ' + side);
}
if (missing.length) throw Error('χωρίς ελληνικό όνομα: ' + [...new Set(missing)].join(' | '));
const raw = w.buffer, gz = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(OUT, gz);
atlas.chunks[chunk] = [CHUNK, raw.length, gz.length];
const json = JSON.stringify(atlas).replace(/</g, '\\u003c');
page = page.replace(rx, (m, a, b, c) => a + json + c);
fs.writeFileSync(PAGE, page);

/* πόσο κοντά έπεσε η ευθυγράμμιση: κάθε σημείο ελέγχου υπολογίζεται χωρίς τον εαυτό του */
const err = pairs.map(([z, o], i) => Math.hypot(...warp(...z, i).map((v, k) => v - o[k])) * 100).sort((a, b) => a - b);
console.log(seen.size, 'κομμάτια ·', (raw.length / 1e6).toFixed(1), 'MB,', (gz.length / 1e6).toFixed(1), 'MB συμπιεσμένα');
console.log('ευθυγράμμιση (εκ.): διάμεση', err[err.length >> 1].toFixed(2), '· 95%', err[Math.floor(err.length * .95)].toFixed(2), '· μέγιστη', err.at(-1).toFixed(2));
