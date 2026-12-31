import { internationalLocation } from './international-parts.mjs';
import { caseLocation } from './case-points.mjs';
import { examLocation, reasonLocation, wordingLocation } from './reason-points.mjs?v=10';
import { explanationLocation } from './explanation-points.mjs';
import { catalogLocation } from './catalog-points.mjs';
import { methodLocation } from './method-points.mjs';
import { trainingLocation } from './training-points.mjs';
import { skillLocation } from './skill-points.mjs';
// Public IDs stay on their original elements when the page is reordered.
// Generated quizzes, drug scenarios and fixed paragraphs have separate registries.
const locations = new Map();
function add(page, id, label) {
  locations.set(id, Object.freeze({id, page, label, href:page + '#' + id}));
}
// A shared notice has one ID across all copies in the directory.
add('contacts.html','L-tel-1','Εφημερίες Ηρακλείου');
add('contacts.html','L-tel-2','Κατάλογος 1ης ΥΠΕ');
add('contacts.html','L-tel-3','Κατάλογος 3ης ΥΠΕ');
add('contacts.html','L-tel-4','Τηλέφωνα και εφημερίες');
// Page-level notices must not bind to a chapter selected by the reader.
function safety(page, suffix, label, query = '', fragment) {
  const id = 'L-safe-' + suffix;
  // A bare theory URL redirects to the catalogue and drops the fragment.
  const route = page === 'theory.html' ? page + '?view=catalog' : page;
  locations.set(id, Object.freeze({id, page, label, href:route + query + '#' + (fragment || id), safety:true}));
}
for (let i=1;i<=20;i++) {
  const n = String(i).padStart(2,'0');
  safety('saek-course-' + n + '.html', n, 'ΣΑΕΚ · Μάθημα ' + i);
}
safety('contacts.html','aed','Νεότερες οδηγίες για τον απινιδωτή');
safety('algorithms.html','alg','Εκπαιδευτικός χαρακτήρας των αλγορίθμων');
safety('profession-law.html','law','Περιλήψεις και πρωτότυπο κείμενο');
safety('profession-law.html','act','Όρια επαγγελματικών πράξεων');
safety('farmaka.html','colors','Τι σημαίνουν τα χρώματα των φαρμάκων');
safety('farmaka.html','cards','Όρια των αναλυτικών καρτελών');
safety('farmaka.html','clinical','Εκπαιδευτικά περιστατικά φαρμάκων');
safety('global-standard.html','scope','Εκπαίδευση και αρμοδιότητες στην Ελλάδα');
safety('theory.html','theory','Εκπαιδευτικές απαντήσεις ΕΟΠΠΕΠ');
safety('practical_exam.html','video','Ασφάλεια στα βίντεο πρακτικής');
safety('saek-exams.html','results','Εκπαιδευτικό αποτέλεσμα εξετάσεων ΣΑΕΚ');
safety('profession-law.html','guide','Ενημερωτικός χαρακτήρας του οδηγού');
safety('profession-law.html','legal','Όρια νομικής τεκμηρίωσης');
safety('mentor-airway.html','airway','Εκπαίδευση στον αεραγωγό');
safety('mentor-auscultation.html','sounds','Εκπαιδευτικές ηχογραφήσεις');
safety('mentor-equipment.html','devices','Ενδεικτικά μοντέλα εξοπλισμού');
safety('mentor-handover.html','handover','Εκπαιδευτικά περιστατικά παράδοσης');
safety('mentor-vitals.html','vitals','Συνθετικές μετρήσεις ζωτικών σημείων');
safety('mentor-vitals.html','record','Εκπαιδευτική καταγραφή για παράδοση');
safety('protocols.html','topics','Εκπαιδευτικά θέματα επειγόντων');
safety('contacts.html','emergency','Επείγοντα τηλέφωνα');
safety('contacts.html','admin','Διοικητική επικοινωνία');
safety('global-standard.html','roles','Διεθνής ρόλος και όρια αρμοδιοτήτων');
safety('practical_exam.html','scenarios','Επανεκτίμηση στα έξι σενάρια');
safety('exam-sim.html','sim','Κανόνες γραπτής προσομοίωσης ΕΟΠΠΕΠ','?type=eoppep');
safety('exam-sim.html','simsaek','Κανόνες προσομοίωσης ΣΑΕΚ','?type=saek');
safety('exam-sim.html','simpractice','Πρακτική προσομοίωση και αυτοαξιολόγηση','?type=practical');
safety('mentor-vitals.html','good','Σήμα κατάλληλο για σύγκριση','?topic=spo2');
safety('mentor-vitals.html','weak','Αμφίβολη ένδειξη οξυμετρίας','?topic=spo2');
safety('mentor-vitals.html','wave','Αμφίβολο σήμα κυματομορφής','?topic=spo2');
// Seminar navigation reserves the URL fragment for the programme.
for (const course of ['bls','pbls','ils','phtls','als']) {
  for (const [kind, title] of [['ratio','Αναλογία ερωτήσεων'],['mixed','Αποτελέσματα μεικτού τεστ'],['oral','Αξιολόγηση σεναρίων']]) {
    safety('seminar-prep.html',kind + course,course.toUpperCase() + ' · ' + title,'?section=study&notice=' + kind,course);
  }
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

// Append new keys without renumbering existing links. Only public, synthetic
// examples and explanations belong here. Never derive an ID from an import.
const monitorById = new Map();
const monitorByKey = new Map();
function registerMonitor(prefix, keys) {
  const rhythm = prefix === 'r';
  keys.forEach((key,i) => {
    const id = 'L-ecg-' + prefix + (i+1);
    const page = 'mentor-ecg.html';
    const label = (rhythm ? 'Ρυθμός ' : 'Παράδειγμα 12 απαγωγών ') + (i+1);
    const point = Object.freeze({id, key, rhythm, page, label, href:page + '#' + id});
    monitorById.set(id,point);
    monitorByKey.set(key,point);
  });
}
registerMonitor('r', [
  'sinus','brady','tachy','af','flutter','svt','pvc','vt','vf','asystole','artifact',
  'av1','wenckebach','mobitz2','complete-block','junctional','paced','polymorphic-vt'
]);
registerMonitor('d', [
  'sinus72','brady46','tachy122','af-irregular','paced64','stemi-anterior','stemi-inferior','stemi-lateral'
]);
export const monitorPoint = key => monitorByKey.get(key);
export const monitorLocation = id => monitorById.get(id);
export const monitorPoints = () => [...monitorById.keys()];

export const fixedPoints = () => [...locations.keys()];
export const fixedLocation = id => locations.get(id) || internationalLocation(id) || caseLocation(id) || wordingLocation(id) || examLocation(id) || reasonLocation(id) || explanationLocation(id) || catalogLocation(id) || methodLocation(id) || trainingLocation(id) || skillLocation(id) || monitorLocation(id) || medicineLocation(id);
export const isFixedPoint = (id, page) => typeof page === 'string' && fixedLocation(id)?.page === page;
