/* Λεμφαδένες, υμένες και μήνιγγες για τον άτλαντα. One-off authoring tool, not run by CI.
   Από το Z-Anatomy (CC BY-SA 4.0): λεμφαδένες (ενωμένοι ανά περιοχή), δρέπανο, σκηνίδιο, σκληρή μήνιγγα νωτιαίου, υπεζωκότας, επίπλοα.
   Η πηγή δεν έχει θωρακικό πόρο, περικάρδιο, περιτόναιο και μήνιγγες εγκεφάλου: σχεδιάζονται ΣΧΗΜΑΤΙΚΑ πάνω στα δικά μας
   κομμάτια και το όνομά τους το γράφει.
   EKAB_HERE = αυτός ο φάκελος, MEM_SRC = φάκελος με membranes.glb, ATLAS_BIN = φάκελος με τα αποσυμπιεσμένα body-N.bin. */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const HERE = process.env.EKAB_HERE ? pathToFileURL(path.resolve(process.env.EKAB_HERE) + path.sep) : new URL('./', import.meta.url);
const { meshes, referencePairs, fitWarp, partWriter, loadPage, chunkSlot, saveChunk, faceOut } = await import(new URL('gltf-source.mjs', HERE));
const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', HERE));
const OUT = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/membranes.bin.gz', HERE));
const CHUNK = 'local:membranes.bin.gz?v=2';

/* περιοχές λεμφαδένων: η πρώτη που ταιριάζει */
const NODES = [
  ['diaphragmatic inferior', /inferior diaphragmatic|inferior epigastric/, 'abdominal'],
  ['thoracic', /parasternal|intercostal|diaphragmatic|pericardial|tracheobronchial|intrapulmonary|juxta-oesophageal|brachiocephalic|azygos|ligamentum arteriosum|paratracheal thoracic/],
  ['axillary', /axillary|brachial|cubital|supratrochlear|interpectoral|infraclavicular/],
  ['lower limb', /inguinal|popliteal|tibial|fibular|lacunar/],
  ['pelvic', /iliac|sacral|vesical|rectal|gluteal|obturator|subaortic/],
  ['abdominal', /lumbar|aortic|caval|coeliac|pylori|gastr|hepatic|cystic|splenic|pancrea|mesenteric|colic|caecal|append|sigmoid|foramen/],
  ['neck', /cervical|jugular|jugulodigastric|supraclavicular|retropharyngeal|pretracheal|thyroid|prevertebral/],
  ['head', /occipital|mastoid|auricular|parotid|bucinator|nasolabial|mandib|submental/]
];
const NODE_EL = { thoracic: 'του θώρακα', axillary: 'της μασχάλης και του άνω άκρου', 'lower limb': 'της βουβωνικής χώρας και του κάτω άκρου', pelvic: 'της πυέλου', abdominal: 'της κοιλιάς', neck: 'του τραχήλου', head: 'της κεφαλής' };
const OTHER = {
  'falx cerebri': ['Falx cerebri', () => 'Δρέπανο του εγκεφάλου'],
  'tentorium cerebelli': ['tentorium cerebelli', s => `Σκηνίδιο της παρεγκεφαλίδας, ${s ? 'δεξί' : 'αριστερό'} ήμισυ`],
  'spinal dura': ['Spinal dura mater', () => 'Σκληρή μήνιγγα του νωτιαίου μυελού'],
  pleura: ['Pleura', () => 'Υπεζωκότας'],
  'greater omentum': ['Greater omentum', () => 'Μείζον επίπλουν'],
  'lesser omentum': ['Lesser omentum', () => 'Έλασσον επίπλουν']
};

const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const all = await meshes(io, process.env.MEM_SRC, f => f === 'membranes.glb');
const { page, rx, atlas } = loadPage(PAGE);
const chunk = chunkSlot(atlas, CHUNK);
const isNode = n => /\bnodes?\b/.test(n);
const pairs = referencePairs(atlas, all.filter(m => !isNode(m.name.toLowerCase()) && !OTHER[m.name.toLowerCase()]));
if (pairs.length < 60) throw Error('λίγα κοινά οστά: ' + pairs.length / 3);
const warp = fitWarp(pairs);
const w = partWriter(), groups = new Map();
const cap = s => s[0].toUpperCase() + s.slice(1);
function put(key, en, el, system, pos, idx) {
  if (!groups.has(key)) groups.set(key, { en, el, system, pos: [], idx: [] });
  const g = groups.get(key), base = g.pos.length / 3;
  for (const v of pos) g.pos.push(v);
  for (const i of idx) g.idx.push(base + i);
}
const unplaced = [];
for (const m of all) {
  const name = m.name.toLowerCase().replace(/[()]/g, ''), side = m.side === 'l' ? 'left' : m.side === 'r' ? 'right' : '';
  if (!isNode(name) && !OTHER[name]) continue;
  const pos = [];
  for (let i = 0; i < m.pos.length; i += 3) pos.push(...warp(m.pos[i], m.pos[i + 1], m.pos[i + 2]));
  if (isNode(name)) {
    const hit = NODES.find(r => r[1].test(name)); if (!hit) { unplaced.push(name); continue; }
    const region = hit[2] || hit[0];
    /* κόμβοι χωρίς .l/.r αλλά μακριά από τη μέση γραμμή μένουν μαζί ως «μέσης γραμμής» */
    const en = `${side ? cap(side) + ' ' + region : cap(region)} lymph nodes`;
    const el = `${side ? (m.side === 'l' ? 'Αριστεροί' : 'Δεξιοί') + ' λ' : 'Λ'}εμφαδένες ${NODE_EL[region]}${side ? '' : ' (μέσης γραμμής)'}`;
    put(en, en, el, 'lymphatic', pos, m.idx);
  } else {
    const [base, el] = OTHER[name], en = side ? `${cap(side)} ${base}` : base;
    put(en, en, el(m.side === 'r' ? 1 : 0), 'membranes', pos, m.idx);
  }
}

/* ---------- σχηματικά ---------- */
const bins = new Map();
const vertices = p => {
  const [, , , c, po, , , vc] = p;
  if (!bins.has(c)) { const f = path.join(process.env.ATLAS_BIN, atlas.chunks[c][0].replace(/\.gz.*$/, '')); bins.set(c, fs.existsSync(f) ? fs.readFileSync(f) : null); }
  const b = bins.get(c); if (!b) return [];
  return [...new Float32Array(b.buffer.slice(b.byteOffset + po, b.byteOffset + po + vc * 12))];
};
const cloud = pick => { const out = []; let used = 0; for (const p of atlas.parts) if (p[3] !== chunk && pick(p)) { const v = vertices(p); if (v.length) used++; for (const x of v) out.push(x); } if (!used) throw Error('χωρίς γεωμετρία'); return out; };
/* κέλυφος γύρω από σύννεφο σημείων: σε κάθε κατεύθυνση η πιο μακρινή απόσταση σε στενό κώνο, εξομαλυμένη */
function shell(points, pad) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  points.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), LAT = 40, LON = 56;
  const dirs = []; for (let a = 0; a <= LAT; a++) for (let o = 0; o < LON; o++) { const t = Math.PI * a / LAT, f = 2 * Math.PI * o / LON; dirs.push([Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)]); }
  let r = new Array(dirs.length).fill(0);
  const step = Math.max(3, Math.floor(points.length / 3 / 9000) * 3);
  for (let i = 0; i < points.length; i += step) {
    const v = [points[i] - c[0], points[i + 1] - c[1], points[i + 2] - c[2]], l = Math.hypot(...v);
    for (let d = 0; d < dirs.length; d++) { const cos = (v[0] * dirs[d][0] + v[1] * dirs[d][1] + v[2] * dirs[d][2]) / l; if (cos > .975 && l > r[d]) r[d] = l; }
  }
  const at = (a, o) => a * LON + (o + LON) % LON;
  const smooth = fill => {
    r = r.map((v, d) => {
      const a = Math.floor(d / LON), o = d % LON;
      const near = [at(a, o - 1), at(a, o + 1), at(Math.max(0, a - 1), o), at(Math.min(LAT, a + 1), o)].map(k => r[k]).filter(Boolean);
      if (!near.length) return v;
      const mean = near.reduce((s, x) => s + x, 0) / near.length;
      return fill ? v || mean : (v + mean) / 2;
    });
  };
  for (let i = 0; i < 12; i++) smooth(true);
  for (let i = 0; i < 4; i++) smooth(false);
  const pos = [], idx = [];
  dirs.forEach((d, i) => pos.push(...[0, 1, 2].map(k => c[k] + d[k] * (r[i] + pad))));
  for (let a = 0; a < LAT; a++) for (let o = 0; o < LON; o++) idx.push(at(a, o), at(a, o + 1), at(a + 1, o), at(a, o + 1), at(a + 1, o + 1), at(a + 1, o));
  faceOut(pos, idx);
  return { pos, idx };
}
const brain = cloud(p => p[2] === 'nervous' && /gyrus|lobule|cerebell|medulla oblongata|^pons$|midbrain|insula|cuneus/i.test(p[0]));
for (const [en, el, pad] of [['Cerebral dura mater', 'Σκληρή μήνιγγα του εγκεφάλου (σχηματικό)', .005], ['Cerebral arachnoid mater', 'Αραχνοειδής μήνιγγα (σχηματικό)', .0032], ['Cerebral pia mater', 'Χοριοειδής μήνιγγα (σχηματικό)', .0014]]) {
  const s = shell(brain, pad); put(en, en, el, 'membranes', s.pos, s.idx);
}
const heart = shell(cloud(p => p[2] === 'cardiac'), .006);
put('Pericardium', 'Pericardium', 'Περικάρδιο (σχηματικό)', 'membranes', heart.pos, heart.idx);
const belly = shell(cloud(p => (p[2] === 'digestive' && p[13] < 1.35 && !/esophagus|tooth|gingiva|tongue|gland/i.test(p[0])) || /^spleen$/i.test(p[0])), .007);
put('Peritoneum', 'Peritoneum', 'Περιτόναιο (σχηματικό)', 'membranes', belly.pos, belly.idx);

/* θωρακικός πόρος: μπροστά από τη σπονδυλική στήλη από τον Ο2, περνά αριστερά στο ύψος του Θ5, καταλήγει στη φλεβική γωνία */
const part = re => { const p = atlas.parts.find(q => re.test(q[0])); if (!p) throw Error('λείπει ' + re); return p; };
const mid = p => [0, 1, 2].map(k => (p[9 + k] + p[12 + k]) / 2);
const ORDER = [['second', 'lumbar', -.008], ['first', 'lumbar', -.008], ['twelfth', 'thoracic', -.008], ['eleventh', 'thoracic', -.008], ['tenth', 'thoracic', -.008], ['ninth', 'thoracic', -.008], ['eighth', 'thoracic', -.008], ['seventh', 'thoracic', -.007], ['sixth', 'thoracic', -.005], ['fifth', 'thoracic', .001], ['fourth', 'thoracic', .008], ['third', 'thoracic', .012], ['second', 'thoracic', .014], ['first', 'thoracic', .016]];
const way = ORDER.map(([n, region, x]) => { const p = part(new RegExp(`^${n} ${region} vertebra$`, 'i')); return [x, mid(p)[1], p[14] + .004]; });
const jug = part(/^left internal jugular vein$/i), sub = part(/^left subclavian vein$/i);
const angle = [jug[9] + .006, jug[10] + .004, (sub[11] + sub[14]) / 2];
const top = way.at(-1);
way.push([(top[0] + angle[0]) / 2, Math.max(top[1], angle[1]) + .028, (top[2] + angle[2]) / 2], angle);
function tube(points, radius) {
  const spline = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let s = 0; s < 6; s++) { const t = s / 6; spline.push([0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
  }
  spline.push(points.at(-1));
  const pos = [], idx = [], N = 10;
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  spline.forEach((p, i) => {
    const t = unit([0, 1, 2].map(k => spline[Math.min(spline.length - 1, i + 1)][k] - spline[Math.max(0, i - 1)][k]));
    const u = unit(cross(t, [0, 0, 1])), v = cross(t, u), r = radius(i);
    for (let j = 0; j < N; j++) { const f = 2 * Math.PI * j / N; pos.push(...[0, 1, 2].map(k => p[k] + (u[k] * Math.cos(f) + v[k] * Math.sin(f)) * r)); }
    if (i) for (let j = 0; j < N; j++) { const a = (i - 1) * N + j, b = (i - 1) * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  });
  faceOut(pos, idx);
  return { pos, idx };
}
const duct = tube(way, i => i < 9 ? .0048 - i * .0003 : .0021);
put('Thoracic duct', 'Thoracic duct', 'Θωρακικός πόρος (σχηματικό)', 'lymphatic', duct.pos, duct.idx);

for (const g of groups.values()) {
  const pos = new Float32Array(g.pos), idx = new Uint32Array(g.idx), { posAt, nrmAt, idxAt, lo, hi } = w.add(pos, idx);
  atlas.parts.push([g.en, g.el, g.system, chunk, posAt, nrmAt, idxAt, pos.length / 3, idx.length, ...lo, ...hi]);
}
const size = saveChunk({ pagePath: PAGE, outPath: OUT, chunkName: CHUNK, chunk, atlas, page, rx, writer: w });
console.log(groups.size, 'κομμάτια ·', pairs.length / 3, 'κοινά οστά ·', (size / 1e6).toFixed(2), 'MB');
for (const g of groups.values()) console.log('  ', g.en, g.idx.length / 3);
if (unplaced.length) console.log('χωρίς περιοχή:', [...new Set(unplaced)].join(', '));
