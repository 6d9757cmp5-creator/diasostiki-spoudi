/* Γράφει στο <script id="does"> του ui-tools/anatomy-3d/exploded/index.html: μία πρόταση «τι κάνει» ανά διαφορετικό μέρος, που
   φαίνεται γραπτά στην κάρτα του μέρους (χωρίς αφήγηση/ηχογράφηση, γι' αυτό δεν περνά από το TEXTS/VOICE).
   Πηγή: texts/*.txt, γραμμές «διεθνές όνομα χωρίς δεξί/αριστερό|πρόταση». Γραμμή «~regex|πρόταση» πιάνει ομάδα·
   το ακριβές όνομα υπερισχύει και στα regex μετράει το πρώτο.  node site/tools/anatomy-3d/exploded/build-texts.mjs [σύστημα,…] */
import fs from 'node:fs';
const at = p => new URL(p, import.meta.url);
const PAGE = at('../../../ui-tools/anatomy-3d/exploded/index.html');
const html = fs.readFileSync(PAGE, 'utf8');
const rx = /(<script type="application\/json" id="does">)([\s\S]*?)(<\/script>)/;
const A = JSON.parse(html.match(/<script type="application\/json" id="atlas">([\s\S]*?)<\/script>/)[1]);
const bare = e => e.toLowerCase().replace(/\b(left|right) /g, '');
const names = new Map([...A.parts, ...(A.female || [])].map(p => [bare(p[0]), p[2]]));
const exact = new Map(), rules = [];
for (const f of fs.readdirSync(at('texts/')).sort()) {
  for (const line of fs.readFileSync(at('texts/' + f), 'utf8').split(/\r?\n/)) {
    if (!line || line[0] === '#') continue;
    const cut = line.lastIndexOf('|'), key = line.slice(0, cut), text = line.slice(cut + 1);
    if (cut < 0 || !text) throw Error(f + ': ' + line);
    if (key[0] === '~') rules.push([new RegExp(key.slice(1)), text, f]);
    else if (exact.has(key)) throw Error('δύο φορές: ' + key);
    else if (!names.has(key)) throw Error(f + ': άγνωστο όνομα ' + key);
    else exact.set(key, text);
  }
}
const out = {}, missing = [];
for (const [n, system] of [...names].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) {
  const text = exact.get(n) || rules.find(r => r[0].test(n))?.[1];
  if (text) out[n] = text; else missing.push([n, system]);
}
const json = JSON.stringify(out).replace(/</g, '\\u003c');
fs.writeFileSync(PAGE, html.replace(rx, (m, a, b, c) => a + json + c));
console.log(Object.keys(out).length, 'από', names.size);
const want = process.argv[2]?.split(',');
if (want) console.log(missing.filter(m => want.includes(m[1])).map(m => m[0]).join('\n') || 'δεν λείπει τίποτα');
