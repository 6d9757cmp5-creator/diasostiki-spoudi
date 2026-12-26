/* Διορθώνει λάθη ταξινόμησης και ονομάτων του άτλαντα μέσα στο ui-tools/anatomy-3d/exploded/index.html.
   Δεν αλλάζει σχήματα. One-off authoring tool, not run by CI: τρέχει μετά το build-catalog.mjs
   (μπορεί να ξανατρέξει χωρίς πρόβλημα, εκτός από την εναλλαγή δεξί/αριστερό που γίνεται μόνο αν χρειάζεται). */
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const PAGE = fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html', import.meta.url));
let page = fs.readFileSync(PAGE, 'utf8');
const rx = /(<script type="application\/json" id="atlas">)([\s\S]*?)(<\/script>)/;
const atlas = JSON.parse(page.match(rx)[2]);
const count = {};
const note = k => count[k] = (count[k] || 0) + 1;

/* σύστημα ανά όνομα */
const SYSTEM = [
  [/tensor fasciae latae|tibialis|fibularis (brevis|longus|tertius)|subscapularis|levator scapulae|pharyngeal constrictor|(palato|salpingo|stylo)pharyngeus/i, 'muscular'],
  [/iliotibial tract|flexor retinaculum/i, 'connective'],
  [/(lateral|third|fourth) ventricle$|interventricular foramen|choroid plexus/i, 'nervous'],
  [/lacrimal bone|nasal concha/i, 'skeletal'],
  [/^gingiva/i, 'digestive'],
  /* τμήματα του ήπατος (όγκοι παρεγχύματος), όχι φλέβες */
  [/^hepatovenous segment/i, 'digestive']
];
for (const p of atlas.parts) {
  const hit = SYSTEM.find(([r]) => r.test(p[0]));
  if (hit && p[2] !== hit[1]) { p[2] = hit[1]; note('σύστημα'); }
}

/* δεξί/αριστερό ανάποδα: ο αρνητικός άξονας x είναι η δεξιά του ασθενή */
const flex = atlas.parts.filter(p => /flexor pollicis brevis$/i.test(p[0]));
const wrong = flex.filter(p => /^left/i.test(p[0]) === (p[9] + p[12] < 0));
if (wrong.length === 2) { const [a, b] = wrong; [a[0], a[1], b[0], b[1]] = [b[0], b[1], a[0], a[1]]; note('πλευρά'); }

/* φλέβα στον μηρό με όνομα περονιαίας: είναι η αντίστοιχη των διατιτραινουσών της άλλης πλευράς */
const perforating = atlas.parts.find(p => p[0] === 'Set of perforating veins' && p[10] > .5);
for (const p of atlas.parts) if (p[0] === 'Right fibular vein' && p[10] > .5) { p[0] = perforating[0]; p[1] = perforating[1]; note('όνομα'); }

/* γυναικείοι στρογγυλοί σύνδεσμοι της μήτρας: τα ονόματα δεξιού και αριστερού ήταν ανάποδα */
const round = (atlas.female.parts || atlas.female).filter(p => /round ligament of uterus$/i.test(p[0]));
const swapped = round.filter(p => /^left/i.test(p[0]) === (p[9] + p[12] < 0));
if (swapped.length === 2) { const [a, b] = swapped; [a[0], a[1], b[0], b[1]] = [b[0], b[1], a[0], a[1]]; note('πλευρά'); }

/* γυναικεία όργανα της λεκάνης και του ουροποιητικού: η πηγή τα έχει χαμηλότερα και πιο πίσω από το σώμα
   του άτλαντα (η μήτρα έβγαινε έξω από τους γλουτούς)· μετακινούνται ώστε η κύστη και οι νεφροί να
   συμπέσουν με του άνδρα */
if (!atlas.femaleShift) {
  const shift = [0, .065, .05];
  for (const p of atlas.female.parts || atlas.female) {
    if (p[2] === 'pregnancy' || /mammary|breast|nipple|areola|lactiferous/i.test(p[0])) continue;
    for (let k = 0; k < 3; k++) for (const i of [9 + k, 12 + k]) p[i] = Math.round((p[i] + shift[k]) * 1e5) / 1e5;
    note('γυναικεία θέση');
  }
  atlas.femaleShift = shift;
}

/* γυναικείοι νεφροί: η πηγή έχει και απλό νεφρό και αναλυτικό (κάψουλα, φλοιός, κάλυκες) ο ένας πάνω στον άλλον */
if (!atlas.female.parts && atlas.female.some(p => p[0] === 'kidney capsule')) {
  const keep = atlas.female.filter(p => !/^(left|right) kidney$/i.test(p[0]));
  if (keep.length < atlas.female.length) { count['διπλοί νεφροί'] = atlas.female.length - keep.length; atlas.female = keep; }
}

page = page.replace(rx, (m, a, b, c) => a + JSON.stringify(atlas) + c);
fs.writeFileSync(PAGE, page);
console.log(count);
