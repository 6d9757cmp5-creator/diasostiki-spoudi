/* Ταιριάζει στον σκελετό του BodyParts3D τα όργανα HuBMAP που η ενιαία ευθυγράμμιση αφήνει σε λάθος θέση:
   πνεύμονες, καρδιά, ήπαρ, νωτιαίος μυελός, νεφροί, πάγκρεας, έντερα, βρόγχοι, φωτογραφικός εγκέφαλος. Αλλάζει μόνο θέσεις κορυφών, σε όλες τις εκδοχές
   (ελαφριά, πλήρης, φωτογραφική, κομμάτια). One-off authoring tool, not run by CI; no dependencies.
   Τρέχει ΜΙΑ φορά μετά τα build-geometry / build-lobes / build-photo: node fit-thorax.mjs */
import fs from 'node:fs';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';

const EX = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/', import.meta.url));
const PAGE = EX + 'index.html';
let page = fs.readFileSync(PAGE, 'utf8');
const block = id => JSON.parse(page.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`))[1]);
const atlas = block('atlas'), geo = block('geo'), lobes = block('lobes');
const full = JSON.parse(fs.readFileSync(EX + 'geo-full.json'));
const photo = JSON.parse(fs.readFileSync(EX + 'photo/photo.json'));
if (geo.fit) throw Error('έχει ήδη εφαρμοστεί: ξαναχτίστε πρώτα τη γεωμετρία');
const bin = {
  geo: zlib.gunzipSync(Buffer.from(geo.data, 'base64')), lobes: zlib.gunzipSync(Buffer.from(lobes.data, 'base64')),
  full: zlib.gunzipSync(fs.readFileSync(EX + 'geo-full.bin.gz')), photo: zlib.gunzipSync(fs.readFileSync(EX + 'photo/photo.bin.gz'))
};

const read = (buf, p) => Array.from({ length: p.v }, (_, i) => [0, 1, 2].map(k => p.lo[k] + buf.readUInt16LE(p.po + (i * 3 + k) * 2) / 65535 * (p.hi[k] - p.lo[k])));
const bounds = vs => [[0, 1, 2].map(k => vs.reduce((m, v) => Math.min(m, v[k]), 1e9)), [0, 1, 2].map(k => vs.reduce((m, v) => Math.max(m, v[k]), -1e9))];
const verts = id => read(bin.full, full.parts.find(p => p.id === id));
/* γραμμική τοποθέτηση ενός κουτιού μέσα σε άλλο */
const box = ([a, b], [c, d]) => p => p.map((v, k) => c[k] + (v - a[k]) / (b[k] - a[k]) * (d[k] - c[k]));
const atlasBox = test => { const ps = atlas.parts.filter(test); if (!ps.length) throw Error('κανένα κομμάτι στον άτλαντα'); return [[0, 1, 2].map(k => Math.min(...ps.map(p => p[9 + k]))), [0, 1, 2].map(k => Math.max(...ps.map(p => p[12 + k])))]; };

/* καρδιά και ήπαρ: στα όρια των ίδιων οργάνων του άτλαντα */
const heartBox = atlasBox(p => p[2] === 'cardiac' && p[10] < 1.5); // χωρίς τις κοιλίες του εγκεφάλου
const heart = box(bounds(verts('heart')), heartBox);

/* νωτιαίος μυελός: στο κέντρο του σπονδυλικού σωλήνα (μέση τομή της στήλης), από τον προμήκη ως τον Ο1 */
const CANAL = [[1.095, -.033], [1.14, -.036], [1.18, -.051], [1.22, -.063], [1.26, -.069], [1.30, -.072], [1.34, -.068], [1.38, -.057], [1.42, -.046], [1.46, -.035], [1.50, -.035], [1.548, -.038]];
const lerp = (table, y) => { let i = 1; while (i < table.length - 1 && y > table[i][0]) i++; const [a, b] = [table[i - 1], table[i]], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t); };
const cordVerts = verts('cord'), [clo, chi] = bounds(cordVerts);
const STEP = .006, slices = new Map();
for (const v of cordVerts) { const i = Math.round((v[1] - clo[1]) / STEP), s = slices.get(i) || [0, 0, 0]; s[0] += v[0]; s[1] += v[2]; s[2]++; slices.set(i, s); }
const centres = [...slices].sort((a, b) => a[0] - b[0]).map(([i, s]) => [clo[1] + i * STEP, s[0] / s[2], s[1] / s[2]]);
const cord = p => {
  const y = CANAL[0][0] + (p[1] - clo[1]) / (chi[1] - clo[1]) * (CANAL.at(-1)[0] - CANAL[0][0]);
  const [cx, cz] = lerp(centres, p[1]), [z] = lerp(CANAL, y);
  return [p[0] - cx, y, z + (p[2] - cz) * .6];
};

/* πνεύμονες: κορυφή λίγο πάνω από την κλείδα, βάση πάνω στο διάφραγμα, μέσα από τις πλευρές */
const APEX = 1.446, LOW = 1.185;
const cageVerts = ['ribsR', 'ribsL', 'sternum'].flatMap(verts);
const AXIS = [[1.15, 0], [1.25, -.008], [1.35, -.015], [1.45, -.02]];
const YS = .01, BINS = 40, cage = new Map();
const polar = v => { const [z] = lerp(AXIS, v[1]), dz = v[2] - z; return [Math.hypot(v[0], dz), Math.atan2(dz, v[0]), z]; };
for (const v of cageVerts) {
  const [r, a] = polar(v); if (r < .025) continue;
  const key = Math.round(v[1] / YS) + ':' + Math.floor((a / (2 * Math.PI) + .5) * BINS) % BINS;
  cage.set(key, Math.min(cage.get(key) ?? 1, r));
}
/* πλέγμα ύψος × γωνία: γεμίζει τα κενά ανάμεσα στις πλευρές και εξομαλύνεται, ώστε να μη σκίζεται η επιφάνεια */
const Y0 = Math.round(1.05 / YS), ROWS = Math.round(.50 / YS);
let grid = Array.from({ length: ROWS }, (_, i) => Array.from({ length: BINS }, (_, a) => cage.get(Y0 + i + ':' + a)));
grid = grid.map((row, i) => row.map((_, a) => {
  for (let reach = 2; reach < ROWS; reach++) {
    const found = [];
    for (let dy = -reach; dy <= reach; dy++) for (let da = -2; da <= 2; da++) { const r = grid[i + dy]?.[(a + da + BINS) % BINS]; if (r !== undefined) found.push(r); }
    if (found.length > 3) return found.sort((x, z) => x - z)[found.length >> 1];
  }
}));
for (let pass = 0; pass < 6; pass++) grid = grid.map((row, i) => row.map((v, a) => (v * 2 + (grid[i - 1]?.[a] ?? v) + (grid[i + 1]?.[a] ?? v) + row[(a + 1) % BINS] + row[(a + BINS - 1) % BINS]) / 6));
const inner = (y, ang) => {
  const i = Math.min(ROWS - 1.001, Math.max(0, y / YS - Y0)), a = (ang / (2 * Math.PI) + .5) * BINS - .5, i0 = Math.floor(i), a0 = Math.floor(a), fi = i - i0, fa = a - a0;
  const at = (r, c) => grid[r][(c + BINS * 2) % BINS];
  return (at(i0, a0) * (1 - fa) + at(i0, a0 + 1) * fa) * (1 - fi) + (at(i0 + 1, a0) * (1 - fa) + at(i0 + 1, a0 + 1) * fa) * fi;
};
/* μαλακό όριο: κρατά τη σειρά των σημείων αντί να τα στοιβάζει πάνω στο τοίχωμα */
const soft = (v, max, d = .012) => v <= max - d ? v : max - d * Math.exp(-(v - max + d) / d);
const within = (q, gap) => { const [r, ang, z] = polar(q), k = r > 0 ? soft(r, inner(q[1], ang) - gap) / r : 1; q[0] *= k; q[2] = z + (q[2] - z) * k; return q; };
const CELL = .012, cell = (x, z) => Math.round(x / CELL) + ':' + Math.round(z / CELL);
const dome = new Map();
for (const v of verts('diaphragm')) { const k = cell(v[0], v[2]); dome.set(k, Math.max(dome.get(k) ?? 0, v[1])); }
/* διγραμμική ανάγνωση ενός εξομαλυμένου χάρτη ύψους */
function smooth(map) {
  let m = new Map(map);
  for (let pass = 0; pass < 8; pass++) {
    const next = new Map(), keys = new Set();
    for (const k of m.keys()) { const [i, j] = k.split(':').map(Number); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) keys.add(i + a + ':' + (j + b)); }
    for (const k of keys) { const [i, j] = k.split(':').map(Number); const found = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => m.get(i + a + ':' + (j + b))).filter(v => v !== undefined); next.set(k, found.reduce((s, v) => s + v, 0) / found.length); }
    m = next;
  }
  return (x, z) => {
    const i = x / CELL, j = z / CELL, i0 = Math.floor(i), j0 = Math.floor(j), fi = i - i0, fj = j - j0;
    let sum = 0, w = 0;
    for (const [a, wa] of [[0, 1 - fi], [1, fi]]) for (const [b, wb] of [[0, 1 - fj], [1, fj]]) { const v = m.get(i0 + a + ':' + (j0 + b)); if (v !== undefined) { sum += v * wa * wb; w += wa * wb; } }
    return w > 1e-6 ? sum / w : undefined;
  };
}
const domeAt = smooth(dome);
const HC = [0, 1, 2].map(k => (heartBox[0][k] + heartBox[1][k]) / 2), HR = [0, 1, 2].map(k => (heartBox[1][k] - heartBox[0][k]) / 2);
function lung(id) {
  const vs = verts(id), [a, b] = bounds(vs), zc = (a[2] + b[2]) / 2;
  const affine = p => [p[0] * 1.12, LOW + (p[1] - a[1]) / (b[1] - a[1]) * (APEX - LOW), zc + (p[2] - zc) * 1.05];
  const floor = new Map();
  for (const v of vs.map(affine)) { const k = cell(v[0], v[2]); floor.set(k, Math.min(floor.get(k) ?? 9, v[1])); }
  const floorAt = smooth(floor);
  return p => {
    const q = affine(p);
    const low = floorAt(q[0], q[2]) ?? q[1], under = domeAt(q[0], q[2]);
    if (under !== undefined && under < APEX - .05) {
      const lift = Math.max(0, under + .002 - low);
      q[1] += lift * Math.min(1, Math.max(0, (APEX - q[1]) / (APEX - low)));
    }
    within(q, .003);
    const d = Math.hypot(...[0, 1, 2].map(k => (q[k] - HC[k]) / HR[k]));
    if (d < 1.25) q[0] += (id === 'lungR' ? -1 : 1) * HR[0] * .7 * (1 - d / 1.25) ** 1.5; // χώρος για την καρδιά
    return q;
  };
}
const lungR = lung('lungR'), lungL = lung('lungL');

/* ήπαρ: γύρω από τους κλάδους των ηπατικών αγγείων και χοληφόρων του άτλαντα, με περιθώριο παρεγχύματος */
const [va, vb] = atlasBox(p => /biliary tree|portal vein|hepatic artery|hepatic vein/i.test(p[0]) && /segment|lobe|lateral|medial|anterior|posterior|hepatic vein/i.test(p[0]));
const liverBox = box(bounds(verts('liver')), [[va[0] - .012, va[1] - .032, va[2] - .012], [vb[0] + .012, vb[1] + .01, vb[2] + .005]]);
const liver = p => within(liverBox(p), .002);
/* νεφροί και πάγκρεας: στα όρια των ίδιων οργάνων του άτλαντα */
const organ = (id, rx) => box(bounds(verts(id)), atlasBox(p => rx.test(p[0])));
const kidneyR = organ('kidneyR', /^Right kidney$/), kidneyL = organ('kidneyL', /^Left kidney$/), pancreas = organ('pancreas', /^Pancreas$/);
/* έντερα: κάθονταν περίπου 3 εκ. ψηλά και σκέπαζαν ήπαρ και στομάχι */
const smallgut = organ('smallgut', /jejunum|ileum|duodenum/i), largegut = organ('largegut', /colon$|^cecum$|^rectum$|appendix$/i);
/* βρόγχοι: οι άκρες τους έβγαιναν έξω από τους πνεύμονες· μαζεύονται προς την πύλη κάθε πνεύμονα */
const airway = p => {
  const hilum = [p[0] < 0 ? -.022 : .022, 1.332, -.008], d = p.map((v, k) => v - hilum[k]), r = Math.hypot(...d);
  if (r <= .03 || Math.abs(p[0]) < .012) return p;
  const k = (.03 + (r - .03) * .72) / r, blend = Math.min(1, (Math.abs(p[0]) - .012) / .015);
  return p.map((v, i) => v + (hilum[i] + d[i] * k - v) * blend);
};
const whole = { heart, liver, cord, lungR, lungL, kidneyR, kidneyL, pancreas, smallgut, largegut, airway };

/* φωτογραφική καρδιά: το κουτί-προς-κουτί την έκανε μπάλα. Πρώτα ξαναπαίρνει τις αναλογίες του αρχικού μοντέλου
   (αντίστροφο του τεντώματος του build-photo), μετά γέρνει η κορυφή αριστερά και μπροστά, με ενιαία κλίμακα */
const photoHeart = (() => {
  const vs = read(bin.photo, photo.parts.find(p => p.id === 'heart')), [a, b] = bounds(vs), [c, d] = bounds(vs.map(heart));
  const mid = (lo, hi) => [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), size = (lo, hi) => [0, 1, 2].map(k => hi[k] - lo[k]);
  const from = mid(a, b), to = mid(c, d), az = 40 * Math.PI / 180, ax = -20 * Math.PI / 180;
  const turn = p => {
    const [x, y, z] = [(p[0] - from[0]) / 1.19, (p[1] - from[1]) / .80, (p[2] - from[2]) / 1.20];
    const [u, v] = [x * Math.cos(az) - y * Math.sin(az), x * Math.sin(az) + y * Math.cos(az)];
    return [u, v * Math.cos(ax) - z * Math.sin(ax), v * Math.sin(ax) + z * Math.cos(ax)];
  };
  const [e, f] = bounds(vs.map(turn)), m = mid(e, f), k = Math.cbrt(size(c, d).reduce((s, v) => s * v, 1) / size(e, f).reduce((s, v) => s * v, 1));
  return p => turn(p).map((v, i) => to[i] + (v - m[i]) * k);
})();

/* φωτογραφικός εγκέφαλος: έβγαινε από την κορυφή του κρανίου και το στέλεχος από πίσω */
const photoBrain = (() => {
  const vs = read(bin.photo, photo.parts.find(p => p.id === 'brain')), [a] = bounds(vs), stem = vs.filter(v => v[1] < a[1] + .012);
  const dz = -.035 - stem.reduce((s, v) => s + v[2], 0) / stem.length, mid = [0, 1.625, -.02], top = 1.615;
  return p => {
    const q = p.map((v, k) => mid[k] + (v - mid[k]) * .94), t = Math.min(1, Math.max(0, (top - q[1]) / (top - a[1])));
    q[2] += dz * t * t * (3 - 2 * t);
    return q;
  };
})();

/* εφαρμογή: νέα όρια και νέα κβάντιση στην ίδια θέση του αρχείου */
function apply(buf, p, f) {
  const old = read(buf, p), now = old.map(v => f(v)), [lo, hi] = bounds(now);
  if (p.no !== undefined) old.forEach((v, i) => {
    const n = [0, 1, 2].map(k => buf.readInt8(p.no + i * 3 + k) / 127);
    const J = [0, 1, 2].map(k => { const w = v.slice(); w[k] += 5e-4; const g = f(w); return g.map((x, j) => (x - now[i][j]) / 5e-4); }); // στήλες
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const C = [cross(J[1], J[2]), cross(J[2], J[0]), cross(J[0], J[1])], det = J[0].reduce((s, x, k) => s + x * C[0][k], 0);
    const m = [0, 1, 2].map(k => (C[0][k] * n[0] + C[1][k] * n[1] + C[2][k] * n[2]) * Math.sign(det || 1)), l = Math.hypot(...m);
    if (l > 1e-6) m.forEach((x, k) => buf.writeInt8(Math.round(x / l * 127), p.no + i * 3 + k));
  });
  now.forEach((v, i) => v.forEach((x, k) => buf.writeUInt16LE(Math.round((x - lo[k]) / (hi[k] - lo[k] || 1) * 65535), p.po + (i * 3 + k) * 2)));
  p.lo = lo.map(x => +x.toFixed(5)); p.hi = hi.map(x => +x.toFixed(5));
}
for (const [set, parts] of [['geo', geo.parts], ['full', full.parts], ['photo', photo.parts]])
  for (const p of parts) if (whole[p.id]) apply(bin[set], p, set === 'photo' && p.id === 'heart' ? photoHeart : whole[p.id]);
for (const p of photo.parts) if (p.id === 'brain') apply(bin.photo, p, photoBrain);
for (const p of lobes.parts) apply(bin.lobes, p, p.set === 'liver' ? liver : p.en.startsWith('right') ? lungR : lungL);

const pack = b => zlib.gzipSync(b, { level: 9 });
geo.data = pack(bin.geo).toString('base64'); geo.fit = 1; lobes.data = pack(bin.lobes).toString('base64');
for (const [id, value] of [['geo', geo], ['lobes', lobes]])
  page = page.replace(new RegExp(`(<script type="application/json" id="${id}">)[\\s\\S]*?(</script>)`), (m, a, b) => a + JSON.stringify(value) + b);
fs.writeFileSync(PAGE, page);
const gz = pack(bin.full);
full.bytes = gz.length;
fs.writeFileSync(EX + 'geo-full.bin.gz', gz);
fs.writeFileSync(EX + 'geo-full.json', JSON.stringify(full));
fs.writeFileSync(EX + 'photo/photo.bin.gz', pack(bin.photo));
fs.writeFileSync(EX + 'photo/photo.json', JSON.stringify(photo));
const cm = v => v.map(x => +(x * 100).toFixed(1));
for (const id of Object.keys(whole)) { const p = geo.parts.find(x => x.id === id); console.log(id.padEnd(6), 'από', cm(p.lo), 'έως', cm(p.hi)); }
