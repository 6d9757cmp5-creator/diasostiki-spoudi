/* Αυτόματος έλεγχος του άτλαντα και των προτάσεων «τι κάνει».  node site/tools/anatomy-3d/exploded/check-atlas.mjs
   Πιάνει: (1) ανάποδο δεξί/αριστερό, (2) μέρος χωρίς πρόταση, (3) πρόταση άλλου είδους σε μέρος (π.χ. οστού σε αγγείο),
   (4) βασική δομή που λείπει. Δεν κρίνει αν μια πρόταση είναι ιατρικά σωστή. */
import fs from 'node:fs';
const at = p => new URL(p, import.meta.url);
const html = fs.readFileSync(at('../../../ui-tools/anatomy-3d/exploded/index.html'), 'utf8');
const json = id => JSON.parse(html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`))[1]);
const A = json('atlas'), does = json('does'), bad = [];
const bare = e => e.toLowerCase().replace(/\b(left|right) /g, '');

/* 1. Το «right/left» του ονόματος πρέπει να συμφωνεί με τη θέση (x < 0 = δεξιά του ασθενούς). Εξαιρούνται δομές που
   ονομάζονται από όργανο και όχι από την πλευρά του σώματος (καρδιά, ήπαρ, στομάχι) ή βρίσκονται πάνω στη μέση γραμμή. */
const ORGAN_SIDE = /coronary|ventricle|aortic valve|pulmonary valve|marginal vein|conus artery|interventricular|hepatic|liver|portal|gastr|vagus/i;
for (const p of A.parts) {
  const side = p[0].match(/\b(left|right)\b/i)?.[1].toLowerCase(), x = (p[9] + p[12]) / 2;
  if (!side || ORGAN_SIDE.test(p[0]) || Math.abs(x) < .002) continue;
  if ((side === 'left') !== (x > 0)) bad.push(`ανάποδη πλευρά: ${p[0]} (x=${x.toFixed(3)})`);
}
/* 2. */
for (const p of [...A.parts, ...(A.female || [])]) if (!does[bare(p[0])]) bad.push('χωρίς πρόταση: ' + p[0]);
/* 3. κάθε αρχείο κειμένων μιλά μόνο για τα δικά του συστήματα */
const OWN = { '1': ['skeletal', 'respiratory', 'sensory'], '3': ['arterial', 'cardiac'], '4': ['venous', 'cardiac', 'arterial', 'muscular'], '5': ['nervous', 'cardiac'] };
const system = new Map([...A.parts, ...(A.female || [])].map(p => [bare(p[0]), p[2]]));
const lines = fs.readdirSync(at('texts/')).sort().flatMap(f => fs.readFileSync(at('texts/' + f), 'utf8').split(/\r?\n/)
  .filter(l => l && l[0] !== '#').map(l => [f[0], l.slice(0, l.lastIndexOf('|')), l.slice(l.lastIndexOf('|') + 1)]));
const exact = new Set(lines.filter(l => l[1][0] !== '~').map(l => l[1])), rules = lines.filter(l => l[1][0] === '~').map(([f, k]) => [f, new RegExp(k.slice(1))]);
for (const [n, s] of system) {
  if (exact.has(n)) continue;
  const rule = rules.find(r => r[1].test(n));
  if (rule && OWN[rule[0]] && !OWN[rule[0]].includes(s)) bad.push(`πρόταση άλλου είδους: ${n} (${s}) από το αρχείο ${rule[0]}`);
  if (/intervertebral disk/.test(n) && !/δίσκ|δύο σπονδύλους|Απορροφά/.test(does[n])) bad.push('δίσκος με άλλη πρόταση: ' + n);
}
/* 4. */
const NEED = ['rectus abdominis', 'internal oblique', 'transversus abdominis', 'latissimus dorsi', 'quadratus lumborum', 'temporalis', 'masseter', 'medial pterygoid', 'lateral pterygoid',
  'orbicularis oculi', 'orbicularis oris', 'buccinator', 'zygomaticus major', 'frontalis', 'diaphragm', 'deltoid', 'pectoralis major', 'biceps brachii', 'triceps', 'gluteus maximus', 'gastrocnemius',
  'thyroid gland', 'parotid gland', 'pancreas', 'spleen', 'kidney', 'urinary bladder', 'trachea', 'malleus', 'incus', 'stapes', 'spinal cord', 'sciatic nerve', 'lymph nodes', 'thoracic duct', 'pericardium', 'pleura', 'peritoneum', 'dura mater', 'arachnoid mater', 'pia mater', 'omentum', 'phrenic nerve', 'vagus nerve', 'aorta', 'superior vena cava'];
for (const n of NEED) if (![...system.keys()].some(k => k.includes(n))) bad.push('λείπει: ' + n);

console.log(bad.length ? bad.join('\n') : `Εντάξει: ${A.parts.length} μέρη, ${Object.keys(does).length} προτάσεις.`);
process.exitCode = bad.length ? 1 : 0;
