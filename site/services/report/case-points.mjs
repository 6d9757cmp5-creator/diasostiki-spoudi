// Published reading points only. Never put a decision path or score in a URL.
const page = 'cases.html';
const points = new Map();
const steps = new Map();
function add(number, label, step) {
  const id = 'L-park-' + String(number).padStart(2, '0');
  if (step) steps.set(step, id);
  points.set(id, Object.freeze({id, page, label, href:page + '#' + id, exercise:step}));
}

// IDs 01–06 also address the original reports from earlier releases.
['scene','response','breathing','compressions','aed','shock'].forEach((step, i) => {
  add(i + 1, 'Βήμα ' + (i + 1), step);
});
add(7, 'Εισαγωγή περιστατικού');
for (let n = 1; n <= 6; n++) add(n + 7, 'Απολογισμός · σημείο ' + n);
// These IDs travel with the published explanations in cases.json, independent of order.
for (let n = 1; n <= 12; n++) add(n + 13, 'Εξήγηση ' + n);

// Each course reserves 01–04 for the four decisions and 05–12 for the
// published explanations. The latter IDs stay on their choices in the data.
for (const course of Array.from({length:20},(_,i)=>String(i+1).padStart(2,'0'))) {
  const caseId = 'S-' + course;
  for (let n = 1; n <= 12; n++) {
    const id = 'L-cs-' + course + '-' + String(n).padStart(2, '0');
    const exercise = n <= 4 ? 'decision-' + n : undefined;
    if (exercise) steps.set(caseId + '/' + exercise, id);
    const label = 'ΣΑΕΚ ' + course + (exercise ? ' · Βήμα ' + n : ' · Εξήγηση ' + (n-4));
    points.set(id, Object.freeze({id, page, label, href:page + '#' + id, exercise, caseId}));
  }
}
// Levels reserve 01–08 for decisions and 09–24 for their explanations.
for (const [index,key] of ['1','2','3','4','5','specialist'].entries()) {
  const caseId = 'LV-' + key;
  const level = key === 'specialist' ? 'Εξειδίκευση' : 'Επίπεδο ' + key;
  for (let n = 1; n <= 24; n++) {
    const id = 'L-lv-0' + (index+1) + '-' + String(n).padStart(2, '0');
    const exercise = n <= 8 ? 'decision-' + n : undefined;
    if (exercise) steps.set(caseId + '/' + exercise, id);
    const label = level + (exercise ? ' · Βήμα ' + n : ' · Εξήγηση ' + (n-8));
    points.set(id, Object.freeze({id, page, label, href:page + '#' + id, exercise, caseId}));
  }
}
// International course numbers are permanent, independent of display order.
const international = [
  'L1-01','L1-02','L1-03','L1-04','L1-05','L1-06',
  'L2-01','L2-02','L2-03','L2-04','L2-05','L2-06','L2-07','L2-08','L2-09',
  'L3-01','L3-02','L3-03','L3-04',
  'L4-01','L4-02','L4-03','L4-04',
  'L5-01','L5-02','L5-03','L5-04','L5-05','L5-06','L5-07','L5-08','L5-09',
  'SP-01','SP-02','SP-03','SP-04','SP-05'
];
// Append only. The order fixes the IDs of existing notes and reports.
export const caseSkills = Object.freeze(["airway-anatomy","airway-assessment","airway-bvm","airway-oxygen","airway-adjuncts","auscultation-lung","auscultation-heart","auscultation-sites","auscultation-technical","equipment-devices","equipment-stretchers","equipment-shift","equipment-hygiene","equipment-faults","vitals","ecg","handover"]);
export const caseSeminars = Object.freeze(['bls','pbls','ils','phtls','als']);
const seminars = caseSeminars.flatMap(track => Array.from({length:12}, (_,i) => track + '-' + String(i+1).padStart(2,'0')));
function registerCourse(caseId,index,prefix) {
  for (let n = 1; n <= 12; n++) {
    const id = prefix + String(index+1).padStart(2, '0') + '-' + String(n).padStart(2, '0');
    const exercise = n <= 4 ? 'decision-' + n : undefined;
    if (exercise) steps.set(caseId + '/' + exercise, id);
    const label = caseId + (exercise ? ' · Βήμα ' + n : ' · Εξήγηση ' + (n-4));
    points.set(id, Object.freeze({id, page, label, href:page + '#' + id, exercise, caseId}));
  }
}
international.forEach((id,i)=>registerCourse(id,i,'L-in-'));
seminars.forEach((id,i)=>registerCourse(id,i,'L-sm-'));
caseSkills.forEach((id,i)=>registerCourse(id,i,'L-ds-'));
for (let i=0;i<31;i++) registerCourse('EP-'+String(i+1).padStart(2,'0'),i,'L-ep-');
export const casePoint = (id, step) => id === 'adult-collapse-park' ? steps.get(step)
  : typeof id === 'string' && typeof step === 'string' ? steps.get(id + '/' + step) : undefined;
export const caseLocation = id => points.get(id);
// The stored note title contains a public code, never a trusted URL.
export function caseNoteLocation(title) {
  const code = typeof title === 'string' && /Περιστατικά · (L-(?:park|cs|lv|in|sm|ds|ep)-[0-9-]+) · /.exec(title)?.[1];
  return caseLocation(code);
}
export const casePoints = () => [...points.keys()];
