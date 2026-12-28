/* Κοινά βοηθητικά για one-off εργαλεία που διαβάζουν glTF πηγές (musi27/live-anatomy-atlas, Z-Anatomy
   CC BY-SA 4.0): build-nerves.mjs, build-ear-ossicles.mjs,
   build-missing.mjs, build-membranes.mjs. Not run by CI. */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';

/* κάθε συνεχόμενο κομμάτι πρέπει να «κοιτάζει» προς τα έξω, αλλιώς φωτίζεται από μέσα (καθρεφτισμένα ή ανάποδα στην πηγή).
   Σε σωλήνα, κάθε κορυφή εξέχει από τον μέσο όρο των γειτόνων της προς τα έξω: αν η κάθετος δείχνει αντίθετα, γυρίζει η φορά. */
export function faceOut(pos, idx) {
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

/* όλα τα κομμάτια των αρχείων ενός φακέλου πηγής, σε συντεταγμένες κόσμου */
export async function meshes(io, src, filter) {
  const out = [];
  for (const file of fs.readdirSync(src).filter(filter).sort()) {
    const doc = await io.read(path.join(src, file));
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

export const box = pos => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); } return { lo, hi }; };

/* διαβάζει το <script id="atlas"> από το index.html της σελίδας */
export function loadPage(pagePath) {
  const page = fs.readFileSync(pagePath, 'utf8');
  const rx = /(<script type="application\/json" id="atlas">)([\s\S]*?)(<\/script>)/;
  const atlas = JSON.parse(page.match(rx)[2]);
  return { page, rx, atlas };
}

/* σημεία αναφοράς: κοινά οστά (ίδιο όνομα) ανάμεσα στην πηγή και τον δικό μας άτλαντα, για ευθυγράμμιση με fit/warp */
const ORD = { c: 'cervical', t: 'thoracic', l: 'lumbar' };
const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
export const boneName = ({ name, side }) => {
  const v = name.toLowerCase().match(/^vertebra ([ctl])(\d+)$/); if (v) return `${NTH[+v[2]]} ${ORD[v[1]]} vertebra`;
  return (side === 'l' ? 'left ' : side === 'r' ? 'right ' : '') + name.toLowerCase();
};
/* κοινά οστά (ίδιο όνομα) στον δικό μας άτλαντα και στην πηγή (κέντρο, κάτω άκρη, πάνω άκρη ανά οστό) */
export function referencePairs(atlas, meshList) {
  const ours = new Map(atlas.parts.filter(p => p[2] === 'skeletal').map(p => [p[0].toLowerCase(), { lo: p.slice(9, 12), hi: p.slice(12, 15) }]));
  const pairs = [];
  for (const b of meshList) {
    const o = ours.get(boneName(b)); if (!o) continue;
    const z = box(b.pos);
    for (const t of [.5, 0, 1]) pairs.push([z, o].map(q => [(q.lo[0] + q.hi[0]) / 2, q.lo[1] + (q.hi[1] - q.lo[1]) * t, (q.lo[2] + q.hi[2]) / 2]));
  }
  return pairs;
}
/* fit: κοινή κλίμακα+μετατόπιση ανά άξονα (ελάχιστα τετράγωνα)· warp: τοπική διόρθωση από τα κοντινότερα σημεία αναφοράς */
export function fitWarp(pairs) {
  const fit = [0, 1, 2].map(k => {
    const x = pairs.map(p => p[0][k]), y = pairs.map(p => p[1][k]), mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length;
    const s = x.reduce((t, v, i) => t + (v - mx) * (y[i] - my), 0) / x.reduce((t, v) => t + (v - mx) ** 2, 0);
    return [s, my - s * mx];
  });
  const points = pairs.map(([z, o]) => ({ at: z.map((v, k) => fit[k][0] * v + fit[k][1]), to: o })).map(p => ({ at: p.at, d: p.to.map((v, k) => v - p.at[k]) }));
  return function warp(x, y, z, skip) {
    const p = [fit[0][0] * x + fit[0][1], fit[1][0] * y + fit[1][1], fit[2][0] * z + fit[2][1]], d = [0, 0, 0];
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      if (i === skip) continue;
      const q = points[i], r = (p[0] - q.at[0]) ** 2 + (p[1] - q.at[1]) ** 2 + (p[2] - q.at[2]) ** 2, w = 1 / (r * r + 1e-7);
      sum += w; for (let k = 0; k < 3; k++) d[k] += w * q.d[k];
    }
    return p.map((v, k) => v + d[k] / sum);
  };
}

/* συσκευαστής κομματιών σε ένα δυαδικό μπλοκ: θέσεις, κανονικά (συμπιεσμένα Int16), δείκτες */
export function partWriter() {
  const bytes = []; let offset = 0;
  const push = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), at = offset; bytes.push(b); offset += b.length; const pad = (4 - offset % 4) % 4; if (pad) { bytes.push(Buffer.alloc(pad)); offset += pad; } return at; };
  const round = v => Math.round(v * 1e4) / 1e4;
  function add(pos, idx) {
    const nrm = new Float64Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      const u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), v = [0, 1, 2].map(k => pos[c + k] - pos[a + k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const p of [a, b, c]) for (let k = 0; k < 3; k++) nrm[p + k] += n[k];
    }
    const packed = new Int16Array(pos.length);
    for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; for (let k = 0; k < 3; k++) packed[i + k] = Math.round(nrm[i + k] / l * 127) * 258; }
    const { lo, hi } = box(pos);
    /* βήμα 1/16384 m (0,06 mm): δεν φαίνεται, αλλά το αρχείο συμπιέζεται πολύ καλύτερα (όριο μεγέθους του GitHub Pages) */
    return { posAt: push(Float32Array.from(pos, v => Math.round(v * 16384) / 16384)), nrmAt: push(packed), idxAt: push(idx), lo: lo.map(round), hi: hi.map(round) };
  }
  return { bytes, add, get buffer() { return Buffer.concat(bytes); } };
}

/* γράφει το δυαδικό μπλοκ των νέων κομματιών και τα καταχωρεί στη σελίδα */
export function saveChunk({ pagePath, outPath, chunkName, chunk, atlas, page, rx, writer }) {
  const raw = writer.buffer, gz = zlib.gzipSync(raw, { level: 9 });
  fs.writeFileSync(outPath, gz);
  atlas.chunks[chunk] = [chunkName, raw.length, gz.length];
  const json = JSON.stringify(atlas).replace(/</g, '\\u003c');
  fs.writeFileSync(pagePath, page.replace(rx, (m, a, b, c) => a + json + c));
  return gz.length;
}
/* η θέση του μπλοκ στον κατάλογο· αν υπάρχει ήδη, τα παλιά του κομμάτια αφαιρούνται ώστε να ξαναγραφτούν */
export function chunkSlot(atlas, chunkName) {
  const at = atlas.chunks.findIndex(c => c[0] === chunkName);
  if (at < 0) return atlas.chunks.length;
  atlas.parts = atlas.parts.filter(p => p[3] !== at);
  return at;
}
