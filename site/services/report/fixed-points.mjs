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

export const fixedPoints = () => [...locations.keys()];
export const fixedLocation = id => locations.get(id);
export const isFixedPoint = (id, page) => locations.has(id) && locations.get(id).page === page;
