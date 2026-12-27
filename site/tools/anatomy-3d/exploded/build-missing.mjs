/* Προσθέτει στον άτλαντα του ui-tools/anatomy-3d/exploded τους μύες και τα όργανα που έλειπαν (πρόσωπο, μάσηση, κοιλιακοί,
   πλατύς ραχιαίος κ.λπ.). One-off authoring tool, not run by CI. Πηγή: Z-Anatomy (CC BY-SA 4.0), εξαγωγή από το .blend σε
   ένα muscles.glb με τα ζητούμενα αντικείμενα και τα οστά (τα οστά χρησιμεύουν μόνο για την ευθυγράμμιση).
   npm i @gltf-transform/core @gltf-transform/extensions draco3dgltf σε φάκελο εκτός αποθετηρίου,
   EKAB_HERE = αυτός ο φάκελος, MUS_SRC = φάκελος με το muscles.glb.  Μπορεί να ξανατρέξει. */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const HERE = process.env.EKAB_HERE ? pathToFileURL(path.resolve(process.env.EKAB_HERE) + path.sep) : new URL('./', import.meta.url);
const { meshes, referencePairs, fitWarp, partWriter, loadPage } = await import(new URL('gltf-source.mjs', HERE));
const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', HERE));
const OUT = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/muscles-extra.bin.gz', HERE));
const CHUNK = 'local:muscles-extra.bin.gz?v=1';

/* γένος για το «δεξιός/αριστερός»: m, f, n· g = γενική μέσα σε φράση («… δεξιού μασητήρα») */
const SIDE = { m: ['Αριστερός', 'Δεξιός'], f: ['Αριστερή', 'Δεξιά'], g: ['αριστερού', 'δεξιού'] };
const M = (en, el) => [en, 'muscular', s => `${SIDE.m[s]} ${el}`];
const G = (en, a, b) => [en, 'muscular', s => `${a} ${SIDE.g[s]} ${b}`];
const WANT = {
  'bucinator': M('buccinator', 'βυκανητής μυς'), 'corrugator supercilii': M('corrugator supercilii', 'επισκύνιος μυς'),
  'deep part of masseter': G('deep part of masseter', 'Εν τω βάθει μοίρα', 'μασητήρα'), 'superficial part of masseter': G('superficial part of masseter', 'Επιπολής μοίρα', 'μασητήρα'),
  'depressor anguli oris': M('depressor anguli oris', 'καθελκτήρας της γωνίας του στόματος'), 'depressor labii inferioris': M('depressor labii inferioris', 'καθελκτήρας του κάτω χείλους'),
  'depressor septi nasi': M('depressor septi nasi', 'καθελκτήρας του ρινικού διαφράγματος'),
  'dorsal interossei muscles of foot': ['set of dorsal interossei of foot', 'muscular', s => `Σύνολο ραχιαίων μεσόστεων μυών ${SIDE.g[s]} ποδιού`],
  'frontalis muscle': M('frontalis', 'μετωπιαίος μυς'), 'occipitalis muscle': M('occipitalis', 'ινιακός μυς'), 'temporoparietalis muscle': M('temporoparietalis', 'κροταφοβρεγματικός μυς'),
  'temporalis muscle': M('temporalis', 'κροταφίτης μυς'),
  'inferior head of lateral pterygoid muscle': G('inferior head of lateral pterygoid', 'Κάτω κεφαλή', 'έξω πτερυγοειδούς μυός'),
  'superior head of lateral pterygoid muscle': G('superior head of lateral pterygoid', 'Άνω κεφαλή', 'έξω πτερυγοειδούς μυός'),
  'medial pterygoid muscle': M('medial pterygoid', 'έσω πτερυγοειδής μυς'),
  'internal abdominal oblique muscle': M('internal oblique', 'έσω λοξός κοιλιακός μυς'), 'transversus abdominis muscle': M('transversus abdominis', 'εγκάρσιος κοιλιακός μυς'),
  'rectus abdominis muscle': M('rectus abdominis', 'ορθός κοιλιακός μυς'), 'pyramidalis muscle': M('pyramidalis', 'πυραμοειδής μυς της κοιλιάς'),
  'latissimus dorsi muscle': M('latissimus dorsi', 'πλατύς ραχιαίος μυς'),
  'levator anguli oris': M('levator anguli oris', 'ανελκτήρας της γωνίας του στόματος'), 'levator labii superioris': M('levator labii superioris', 'ανελκτήρας του άνω χείλους'),
  'levator nasolabialis': M('levator labii superioris alaeque nasi', 'ανελκτήρας του άνω χείλους και του πτερυγίου της μύτης'),
  'mentalis muscle': M('mentalis', 'γενειακός μυς'),
  'multifidus colli muscle': M('multifidus cervicis', 'πολυσχιδής μυς του αυχένα'), 'multifidus lumborum muscle': M('multifidus lumborum', 'πολυσχιδής μυς της οσφύος'),
  'multifidus thoracis muscle': M('multifidus thoracis', 'πολυσχιδής μυς του θώρακα'),
  'nasalis muscle': M('nasalis', 'ρινικός μυς'), 'orbicularis oris muscle': G('orbicularis oris', 'Σφιγκτήρας του στόματος, μισό', 'ημιμορίου'),
  'orbital part of orbicularis oculi': G('orbital part of orbicularis oculi', 'Κογχική μοίρα', 'σφιγκτήρα των βλεφάρων'),
  'palpebral part of orbicularis oculi': G('palpebral part of orbicularis oculi', 'Βλεφαρική μοίρα', 'σφιγκτήρα των βλεφάρων'),
  'procerus muscle': M('procerus', 'πυραμοειδής μυς της μύτης'), 'quadratus lumborum muscle': M('quadratus lumborum', 'τετράγωνος οσφυϊκός μυς'),
  'risorius muscle': M('risorius', 'γελαστήριος μυς'), 'zygomaticus major muscle': M('zygomaticus major', 'μείζων ζυγωματικός μυς'),
  'zygomaticus minor muscle': M('zygomaticus minor', 'ελάσσων ζυγωματικός μυς'),
  'parotid gland': ['parotid gland', 'digestive', s => `${SIDE.f[s]} παρωτίδα`],
  'palatine tonsil': ['palatine tonsil', 'lymphatic', s => `${SIDE.f[s]} υπερώια αμυγδαλή`],
  'tympanic membrane': ['tympanic membrane', 'sensory', s => `${SIDE.m[s]} τυμπανικός υμένας`],
  'thyroid gland': ['thyroid gland', 'endocrine', () => 'Θυρεοειδής αδένας']
};
WANT['orbicularis oris muscle'] = ['orbicularis oris', 'muscular', s => `${['Αριστερό', 'Δεξί'][s]} μισό του σφιγκτήρα του στόματος`];

const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const all = await meshes(io, process.env.MUS_SRC, f => /^muscles\.glb$/.test(f));
let { page, rx, atlas } = loadPage(PAGE);
let chunk = atlas.chunks.findIndex(c => c[0] === CHUNK);
if (chunk >= 0) atlas.parts = atlas.parts.filter(p => p[3] !== chunk);
else chunk = atlas.chunks.length;

const pairs = referencePairs(atlas, all.filter(m => !WANT[m.name.toLowerCase()]));
if (pairs.length < 60) throw Error('λίγα κοινά οστά: ' + pairs.length / 3);
const warp = fitWarp(pairs);
const w = partWriter(), seen = new Set();
for (const m of all) {
  const want = WANT[m.name.toLowerCase()]; if (!want) continue;
  const [base, system, el] = want;
  let en = base[0].toUpperCase() + base.slice(1);
  if (m.side) {
    const side = m.side === 'l' ? 'left' : 'right';
    en = base.startsWith('set of ') ? base.replace(/of foot$/, `of ${side} foot`).replace(/^set/, 'Set') : side[0].toUpperCase() + side.slice(1) + ' ' + base;
  }
  if (seen.has(en)) continue; seen.add(en);
  const pos = new Float32Array(m.pos.length);
  for (let i = 0; i < m.pos.length; i += 3) pos.set(warp(m.pos[i], m.pos[i + 1], m.pos[i + 2]), i);
  const idx = new Uint32Array(m.idx), { posAt, nrmAt, idxAt, lo, hi } = w.add(pos, idx);
  atlas.parts.push([en, el(m.side === 'r' ? 1 : 0), system, chunk, posAt, nrmAt, idxAt, pos.length / 3, idx.length, ...lo, ...hi]);
}
const missing = Object.values(WANT).filter(v => ![...seen].some(n => n.toLowerCase().replace(/\b(left|right) /, '') === v[0]));
if (missing.length) throw Error('δεν βρέθηκαν: ' + missing.map(v => v[0]).join(', '));
const raw = w.buffer, gz = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(OUT, gz);
atlas.chunks[chunk] = [CHUNK, raw.length, gz.length];
const json = JSON.stringify(atlas).replace(/</g, '\\u003c');
page = page.replace(rx, (m, a, b, c) => a + json + c);
fs.writeFileSync(PAGE, page);
console.log(seen.size, 'κομμάτια ·', pairs.length / 3, 'κοινά οστά ·', (gz.length / 1e6).toFixed(2), 'MB συμπιεσμένα');
