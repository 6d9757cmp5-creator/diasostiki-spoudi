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

export const casePoint = (id, step) => id === 'adult-collapse-park' ? steps.get(step) : undefined;
export const caseLocation = id => points.get(id);
export const casePoints = () => [...points.keys()];
