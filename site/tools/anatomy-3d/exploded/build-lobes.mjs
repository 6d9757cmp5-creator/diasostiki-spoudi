/* Embeds the lung segments and liver segments (HuBMAP HRA v1.2, CC BY 4.0) into
   ui-tools/anatomy-3d/exploded/index.html, in the same frame as the BodyParts3D atlas.
   One-off authoring tool; same dependencies and EKAB_HERE as build-geometry.mjs. */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';

const HERE = process.env.EKAB_HERE ? pathToFileURL(path.resolve(process.env.EKAB_HERE) + path.sep) : new URL('./', import.meta.url);
const HRA = fileURLToPath(new URL('../resources/hra-v1.2/', HERE));
const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', HERE));
// HuBMAP frame -> atlas frame, the alignment measured by build-geometry.mjs
const S = 0.796, T = [0.002, 0.867, 0.002];

const RUL = ['του δεξιού άνω λοβού', 'Δεξ. άνω', 0xd99a96], RML = ['του δεξιού μέσου λοβού', 'Δεξ. μέσος', 0xd8bd74], RLL = ['του δεξιού κάτω λοβού', 'Δεξ. κάτω', 0x7fa8c9];
const LUL = ['του αριστερού άνω λοβού', 'Αρ. άνω', 0xb094cc], LLL = ['του αριστερού κάτω λοβού', 'Αρ. κάτω', 0x8fbf9a];
const lung = (node, segment, lobe) => ['lungs', node, `${segment} τμήμα ${lobe[0]}`, `${lobe[1]}: ${segment.toLowerCase()}`, lobe[2]];
const liver = (node, name, short, color) => ['liver', node, name, short, color];
const PARTS = [
  lung('right_apical_bronchopulmonary', 'Κορυφαίο', RUL), lung('right_posterior_bronchopulmonary', 'Οπίσθιο', RUL), lung('right_anterior_bronchopulmonary', 'Πρόσθιο', RUL),
  lung('right_lateral_bronchopulmonary', 'Έξω', RML), lung('right_medial_bronchopulmonary', 'Έσω', RML),
  lung('right_superior_bronchopulmonary', 'Άνω', RLL), lung('right_anterior_basal_bronchopulmonary', 'Πρόσθιο βασικό', RLL), lung('right_lateral_basal_bronchopulmonary', 'Έξω βασικό', RLL),
  lung('right_medial_basal_bronchopulmonary', 'Έσω βασικό', RLL), lung('right_posterior_basal_bronchopulmonary', 'Οπίσθιο βασικό', RLL),
  lung('left_apical_bronchopulmonary', 'Κορυφαίο', LUL), lung('left_posterior_bronchopulmonary', 'Οπίσθιο', LUL), lung('left_anterior_bronchopulmonary', 'Πρόσθιο', LUL),
  lung('left_lingula_superior_bronchopulmonary', 'Άνω γλωσσιδικό', LUL), lung('left_lingula_inferior_bronchopulmonary', 'Κάτω γλωσσιδικό', LUL),
  lung('left_superior_bronchopulmonary', 'Άνω', LLL), lung('left_anterior_basal_bronchopulmonary', 'Πρόσθιο βασικό', LLL), lung('left_lateral_basal_bronchopulmonary', 'Έξω βασικό', LLL),
  lung('left_medial_basal_bronchopulmonary', 'Έσω βασικό', LLL), lung('left_posetrior_basal_bronchopulmonary', 'Οπίσθιο βασικό', LLL), // sic: the source spells it so
  liver('caudate_lobe', 'Τμήμα I, κερκοφόρος λοβός', 'I κερκοφόρος', 0xd8bd74),
  liver('left_posterolateral', 'Τμήμα II, αριστερό οπίσθιο πλάγιο', 'II', 0xb094cc),
  liver('left_anterolateral', 'Τμήμα III, αριστερό πρόσθιο πλάγιο', 'III', 0x8f7ac0),
  liver('left_superiomedial', 'Τμήμα IVa, αριστερό άνω έσω', 'IVa', 0x7fa8c9),
  liver('left_inferomedial', 'Τμήμα IVb, αριστερό κάτω έσω', 'IVb', 0x5f8db5),
  liver('right_anteroinferior', 'Τμήμα V, δεξιό πρόσθιο κάτω', 'V', 0x8fbf9a),
  liver('right_posteroinferior', 'Τμήμα VI, δεξιό οπίσθιο κάτω', 'VI', 0xd99a96),
  liver('right_posterosuperior', 'Τμήμα VII, δεξιό οπίσθιο άνω', 'VII', 0xc0746f),
  liver('right_anterosuperior', 'Τμήμα VIII, δεξιό πρόσθιο άνω', 'VIII', 0x6fa57c),
  liver('quadrate_lobe', 'Τετράγωνος λοβός', 'Τετράγωνος', 0xe0a458)
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
const files = { lungs: 'thorax/VH_M_Lung', liver: 'abdomen/VH_M_Liver' }, docs = {};
for (const k in files) docs[k] = await io.read(HRA + files[k] + '.glb');

// merge the node's primitives, move to the atlas frame and weld seams so the shading is smooth
function mesh(set, key) {
  const nodes = docs[set].getRoot().listNodes().filter(n => n.getMesh() && n.getName().startsWith('VH_M_' + key));
  if (nodes.length !== 1) throw Error(`${key}: ${nodes.length} nodes`);
  const M = nodes[0].getWorldMatrix(), map = new Map(), P = [], I = [];
  for (const prim of nodes[0].getMesh().listPrimitives()) {
    const a = prim.getAttribute('POSITION'), v = [], remap = new Uint32Array(a.getCount());
    for (let i = 0; i < a.getCount(); i++) {
      a.getElement(i, v);
      const p = [0, 1, 2].map(k => (M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]) * S + T[k]);
      const id = p.map(c => Math.round(c * 5000)).join();
      if (!map.has(id)) { map.set(id, P.length / 3); P.push(...p); }
      remap[i] = map.get(id);
    }
    const idx = prim.getIndices().getArray();
    for (let i = 0; i < idx.length; i += 3) {
      const [x, y, z] = [remap[idx[i]], remap[idx[i + 1]], remap[idx[i + 2]]];
      if (x !== y && y !== z && x !== z) I.push(x, y, z);
    }
  }
  return { P, I };
}

const bins = [], parts = [];
let off = 0;
const push = typed => { const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), at = off; bins.push(b, Buffer.alloc((4 - b.length % 4) % 4)); off += b.length + (4 - b.length % 4) % 4; return at; };
for (const [set, node, name, short, color] of PARTS) {
  const { P, I } = mesh(set, node);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  P.forEach((c, i) => { lo[i % 3] = Math.min(lo[i % 3], c); hi[i % 3] = Math.max(hi[i % 3], c); });
  const q = Uint16Array.from(P, (c, i) => Math.round((c - lo[i % 3]) / (hi[i % 3] - lo[i % 3] || 1) * 65535));
  const wide = P.length / 3 > 65535;
  parts.push({ set, en: node.replace(/_/g, ' '), name, short, color, v: P.length / 3, n: I.length, w: wide ? 1 : 0, po: push(q), io: push(wide ? Uint32Array.from(I) : Uint16Array.from(I)), lo, hi });
}
const json = JSON.stringify({ parts, data: zlib.gzipSync(Buffer.concat(bins), { level: 9 }).toString('base64') });
fs.writeFileSync(PAGE, fs.readFileSync(PAGE, 'utf8').replace(/(<script type="application\/json" id="lobes">)[\s\S]*?(<\/script>)/, (m, a, b) => a + json + b));
console.log(parts.length, 'segments,', parts.reduce((s, p) => s + p.n / 3, 0), 'triangles,', Math.round(json.length / 1024), 'KB');
