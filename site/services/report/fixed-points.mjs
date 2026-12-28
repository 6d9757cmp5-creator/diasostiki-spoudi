// Public IDs stay on their original elements when the page is reordered.
// Generated quizzes, drug scenarios and fixed paragraphs have separate registries.
const locations = new Map();
function add(page, id, label) {
  locations.set(id, Object.freeze({id, page, label, href:page + '#' + id}));
}
const parts = [
  ['q','Εκφώνηση'], ['a','Επιλογή Α'], ['b','Επιλογή Β'],
  ['r','Σωστή απάντηση'], ['why','Εξήγηση']
];
for (let n=1; n<=9; n++) {
  for (const [part, label] of parts) {
    add('protocols.html', 'L-cq-' + n + '-' + part, 'Ερώτηση ' + n + ' · ' + label);
  }
}
for (const n of [1,2,4,5,6,7,8]) {
  add('farmaka.html', 'L-ph-' + n, n<=4 ? 'Βασικές αρχές' : 'Ασφάλεια');
}
for (let n=1; n<=3; n++) {
  add('farmaka.html', 'L-ph-3-' + n, 'Έλεγχος ' + n);
}


for (let n=1; n<=24; n++) add('practical_exam.html', 'L-pe-' + n, 'Εξοπλισμός ' + n);
for (let n=1; n<=12; n++) add('practical_exam.html', 'L-ps-' + n, 'Δεξιότητα ' + n);
for (const wave of ['P','QRS','T']) add('mentor-ecg.html', 'L-ecg-' + wave.toLowerCase(), wave);

// Preserve each published field number. Search results and headings may be reordered.
const fields = [
  'mechanism','indication','caution','monitor','notes',
  'adultDose','paediatricDose','route','contraindications','interactions','pregnancy',
  'renalLiver','storage','governance','evidenceLevel','clinicalApproval','extraNote'
];
const validMedicine = n => Number.isInteger(n) && n >= 1 && n <= 76;
export function medicinePoint(medicine, field) {
  const part = fields.indexOf(field) + 1;
  return validMedicine(medicine) && part ? 'L-ph-m' + medicine + '-' + part : '';
}
export function medicineLocation(id) {
  if (typeof id !== 'string') return;
  const match = /^L-ph-m([1-9]\d?)-([1-9]\d?)$/.exec(id);
  if (!match) return;
  const medicine = Number(match[1]);
  const field = fields[Number(match[2]) - 1];
  if (!field || medicinePoint(medicine, field) !== id) return;
  return {id, medicine, field, page:'farmaka.html', href:'farmaka.html#' + id};
}
export function medicinePoints() {
  const ids = [];
  for (let n=1; n<=76; n++) for (const field of fields) ids.push(medicinePoint(n,field));
  return ids;
}

export const fixedPoints = () => [...locations.keys()];
export const fixedLocation = id => locations.get(id) || medicineLocation(id);
export const isFixedPoint = (id, page) => typeof page === 'string' && fixedLocation(id)?.page === page;
