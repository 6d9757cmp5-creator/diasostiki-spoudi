/* Ανταλλάσσει τα ονόματα σε ζευγάρια που στην πηγή είχαν ανάποδο δεξί/αριστερό. Τρέχει μία φορά· σε δεύτερη δεν αλλάζει τίποτα. */
import fs from 'node:fs';
const PAGE = new URL('../../../ui-tools/anatomy-3d/exploded/index.html', import.meta.url);
const html = fs.readFileSync(PAGE, 'utf8'), rx = /(<script type="application\/json" id="atlas">)([\s\S]*?)(<\/script>)/;
const A = JSON.parse(html.match(rx)[2]);
let n = 0;
for (const tail of ['flexor pollicis brevis', 'brachium of # superior colliculus', 'middle pharyngeal constrictor', 'ascending lumbar vein']) {
  const name = side => tail.includes('#') ? tail.replace('brachium', 'Brachium').replace('#', side) : `${side[0].toUpperCase()}${side.slice(1)} ${tail}`;
  const left = A.parts.filter(p => p[0] === name('left')), right = A.parts.filter(p => p[0] === name('right'));
  if (!left.length || !right.length) throw Error('δεν βρέθηκε ζευγάρι: ' + tail);
  if (left[0][9] + left[0][12] > 0) continue;
  const L = [left[0][0], left[0][1]], R = [right[0][0], right[0][1]];
  for (const p of left) [p[0], p[1]] = R;
  for (const p of right) [p[0], p[1]] = L;
  n++;
}
fs.writeFileSync(PAGE, html.replace(rx, (m, a, b, c) => a + JSON.stringify(A).replace(/</g, '\\u003c') + c));
console.log('ανταλλάχθηκαν ζευγάρια:', n);
