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
export const casePoint = (id, step) => id === 'adult-collapse-park' ? steps.get(step)
  : typeof id === 'string' && typeof step === 'string' ? steps.get(id + '/' + step) : undefined;
export const caseLocation = id => points.get(id);
// The stored note title contains a public code, never a trusted URL.
export function caseNoteLocation(title) {
  const code = typeof title === 'string' && /Περιστατικά · (L-(?:park|cs)-[0-9-]+) · /.exec(title)?.[1];
  return caseLocation(code);
}
export const casePoints = () => [...points.keys()];
