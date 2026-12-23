// Public bank IDs only. Never accept arbitrary labels or the order of a shuffled test.
const points = new Set();
function series(prefix, first, last, digits, excluded = []) {
 for (let n = first; n <= last; n++) {
  if (!excluded.includes(n)) points.add(prefix + '-' + String(n).padStart(digits, '0'));
 }
}
series('ekab25', 1, 44, 3);
series('erc25', 1, 8, 2);
series('gcs-edu', 1, 10, 2);
series('officialpilot', 1, 12, 3, [7, 9]);
series('study', 29, 77, 3);
export const supplementaryPoints = () => [...points];
export const isSupplementary = id => points.has(id);
