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
const SRC = process.env.NERVES_SRC;
const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', HERE));
const OUT = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/nerves.bin.gz', HERE));
const CHUNK = 'local:nerves.bin.gz?v=2';
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });

let page = fs.readFileSync(PAGE, 'utf8');
const rx = /(<script type="application\/json" id="atlas">)([\s\S]*?)(<\/script>)/;
const atlas = JSON.parse(page.match(rx)[2]);

/* κάθε συνεχόμενο κομμάτι πρέπει να «κοιτάζει» προς τα έξω, αλλιώς φωτίζεται από μέσα (καθρεφτισμένα ή ανάποδα στην πηγή).
   Σε σωλήνα, κάθε κορυφή εξέχει από τον μέσο όρο των γειτόνων της προς τα έξω: αν η κάθετος δείχνει αντίθετα, γυρίζει η φορά. */
function faceOut(pos, idx) {
  const n = pos.length / 3, id = [], key = new Map(), root = [];
  for (let v = 0; v < n; v++) { const k = [0, 1, 2].map(j => Math.round(pos[v * 3 + j] * 1e5)).join(); if (!key.has(k)) { key.set(k, root.length); root.push(root.length); } id.push(key.get(k)); }
  const find = a => { while (root[a] !== a) a = root[a] = root[root[a]]; return a; };
  const at = [], near = root.map(() => new Set()), nrm = root.map(() => [0, 0, 0]);
  for (let v = 0; v < n; v++) at[id[v]] = pos.slice(v * 3, v * 3 + 3);
  for (let i = 0; i < idx.length; i += 3) {
    const t = [0, 1, 2].map(j => id[idx[i + j]]), [a, b, c] = t.map(x => at[x]);
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const x of t) { for (let k = 0; k < 3; k++) nrm[x][k] += f[k]; for (const y of t) if (y !== x) near[x].add(y); }
    root[find(t[1])] = find(t[0]); root[find(t[2])] = find(t[0]);
  }
  const out = new Map();
  near.forEach((set, x) => {
    if (!set.size) return;
    let d = 0; for (let k = 0; k < 3; k++) { let m = 0; for (const y of set) m += at[y][k]; d += nrm[x][k] * (at[x][k] - m / set.size); }
    out.set(find(x), (out.get(find(x)) || 0) + d);
  });
  for (let i = 0; i < idx.length; i += 3) if (out.get(find(id[idx[i]])) < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
}

/* όλα τα κομμάτια των αρχείων, σε συντεταγμένες κόσμου */
async function meshes(filter) {
  const out = [];
  for (const file of fs.readdirSync(SRC).filter(filter).sort()) {
    const doc = await io.read(path.join(SRC, file));
    for (const node of doc.getRoot().listNodes()) {
      const mesh = node.getMesh(); if (!mesh) continue;
      const m = node.getWorldMatrix(), pos = [], idx = [];
      for (const prim of mesh.listPrimitives()) {
        const a = prim.getAttribute('POSITION'), base = pos.length / 3, v = [];
        for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let k = 0; k < 3; k++) pos.push(m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]); }
        const ind = prim.getIndices(); for (let i = 0; i < ind.getCount(); i++) idx.push(base + ind.getScalar(i));
      }
      let name = node.getName().replace(/^exp_/, '').trim(), side = '';
      const s = name.match(/\.([lr])$/); if (s) { side = s[1]; name = name.slice(0, -2); }
      faceOut(pos, idx);
      out.push({ name, side, pos, idx });
    }
  }
  return out;
}
const box = pos => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); } return { lo, hi }; };

/* ευθυγράμμιση με τον δικό μας σκελετό: κοινή κλίμακα και μετατόπιση, μετά τοπική διόρθωση από τα ίδια οστά */
const ours = new Map(atlas.parts.filter(p => p[2] === 'skeletal').map(p => [p[0].toLowerCase(), { lo: p.slice(9, 12), hi: p.slice(12, 15) }]));
const ORD = { c: 'cervical', t: 'thoracic', l: 'lumbar' };
const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const boneName = ({ name, side }) => {
  const v = name.toLowerCase().match(/^vertebra ([ctl])(\d+)$/); if (v) return `${NTH[+v[2]]} ${ORD[v[1]]} vertebra`;
  return (side === 'l' ? 'left ' : side === 'r' ? 'right ' : '') + name.toLowerCase();
};
const pairs = [];
for (const b of await meshes(f => /bones/.test(f))) {
  const o = ours.get(boneName(b)); if (!o) continue;
  const z = box(b.pos);
  /* τρία σημεία ανά οστό: κέντρο, κάτω άκρη, πάνω άκρη */
  for (const t of [.5, 0, 1]) pairs.push([z, o].map(q => [(q.lo[0] + q.hi[0]) / 2, q.lo[1] + (q.hi[1] - q.lo[1]) * t, (q.lo[2] + q.hi[2]) / 2]));
}
const fit = [0, 1, 2].map(k => {
  const x = pairs.map(p => p[0][k]), y = pairs.map(p => p[1][k]), mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length;
  const s = x.reduce((t, v, i) => t + (v - mx) * (y[i] - my), 0) / x.reduce((t, v) => t + (v - mx) ** 2, 0);
  return [s, my - s * mx];
});
const points = pairs.map(([z, o]) => ({ at: z.map((v, k) => fit[k][0] * v + fit[k][1]), to: o })).map(p => ({ at: p.at, d: p.to.map((v, k) => v - p.at[k]) }));
function warp(x, y, z, skip) {
  const p = [fit[0][0] * x + fit[0][1], fit[1][0] * y + fit[1][1], fit[2][0] * z + fit[2][1]], d = [0, 0, 0];
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    if (i === skip) continue;
    const q = points[i], r = (p[0] - q.at[0]) ** 2 + (p[1] - q.at[1]) ** 2 + (p[2] - q.at[2]) ** 2, w = 1 / (r * r + 1e-7);
    sum += w; for (let k = 0; k < 3; k++) d[k] += w * q.d[k];
  }
  return p.map((v, k) => v + d[k] / sum);
}

/* ποια κομμάτια: περιφερικά νεύρα, πλέγματα, συμπαθητικό, νωτιαίος μυελός (ο εγκέφαλος και τα μάτια υπάρχουν ήδη) */
const WANT = /nerve|plexus|sympathetic|spinal ganglion|root of spinal|cauda equina|white matter of spinal cord|branch of|branches of/i;
const SKIP = /nucleus|optic|oculomotor|trochlear|ophthalmic|septal nuclei|choroid/i;
const found = (await meshes(f => /nerves/.test(f))).filter(m => WANT.test(m.name) && !SKIP.test(m.name));

/* ό,τι είχε προστεθεί πριν βγαίνει */
let chunk = atlas.chunks.findIndex(c => c[0] === CHUNK);
if (chunk >= 0) atlas.parts = atlas.parts.filter(p => p[3] !== chunk);
else chunk = atlas.chunks.length;

const bytes = [], seen = new Set(), missing = [];
let offset = 0;
const push = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), at = offset; bytes.push(b); offset += b.length; const pad = (4 - offset % 4) % 4; if (pad) { bytes.push(Buffer.alloc(pad)); offset += pad; } return at; };
const round = v => Math.round(v * 1e4) / 1e4;
function add(en, el, pos, idx) {
  const nrm = new Float64Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), v = [0, 1, 2].map(k => pos[c + k] - pos[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const p of [a, b, c]) for (let k = 0; k < 3; k++) nrm[p + k] += n[k];
  }
  const packed = new Int16Array(pos.length);
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; for (let k = 0; k < 3; k++) packed[i + k] = Math.round(nrm[i + k] / l * 32767); }
  const { lo, hi } = box(pos);
  atlas.parts.push([en, el, 'nervous', chunk, push(pos), push(packed), push(idx), pos.length / 3, idx.length, ...lo.map(round), ...hi.map(round)]);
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
const raw = Buffer.concat(bytes), gz = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(OUT, gz);
atlas.chunks[chunk] = [CHUNK, raw.length, gz.length];
const json = JSON.stringify(atlas).replace(/</g, '\\u003c');
page = page.replace(rx, (m, a, b, c) => a + json + c);
fs.writeFileSync(PAGE, page);

/* πόσο κοντά έπεσε η ευθυγράμμιση: κάθε σημείο ελέγχου υπολογίζεται χωρίς τον εαυτό του */
const err = pairs.map(([z, o], i) => Math.hypot(...warp(...z, i).map((v, k) => v - o[k])) * 100).sort((a, b) => a - b);
console.log(seen.size, 'κομμάτια ·', (raw.length / 1e6).toFixed(1), 'MB,', (gz.length / 1e6).toFixed(1), 'MB συμπιεσμένα');
console.log('ευθυγράμμιση (εκ.): διάμεση', err[err.length >> 1].toFixed(2), '· 95%', err[Math.floor(err.length * .95)].toFixed(2), '· μέγιστη', err.at(-1).toFixed(2));
