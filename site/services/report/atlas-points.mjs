// Pinned atlas entries. Preserve existing codes when a model changes.
// Numeric codes keep the correct structure out of the report dialog before the answer.
export const atlasPage = 'ui-tools/anatomy-3d/index.html';
const codes = new Map([
  ['male/FJ1781', 'A-m-01'],
  ['male/FJ1830', 'A-m-02'],
  ['male/FJ1895', 'A-m-03'],
  ['male/FJ2541', 'A-m-04'],
  ['male/FJ2563', 'A-m-05'],
  ['male/FJ2564', 'A-m-06'],
  ['male/FJ3138', 'A-m-07'],
  ['male/FJ3139', 'A-m-08'],
  ['male/FJ3142', 'A-m-09'],
  ['male/FJ3145', 'A-m-10'],
  ['male/FJ3147', 'A-m-11'],
  ['male/FJ3149', 'A-m-12'],
  ['male/FJ3237', 'A-m-13'],
  ['male/FJ3259', 'A-m-14'],
  ['male/FJ3260', 'A-m-15'],
  ['male/FJ3262', 'A-m-16'],
  ['male/FJ3269', 'A-m-17'],
  ['male/FJ3275', 'A-m-18'],
  ['male/FJ3277', 'A-m-19'],
  ['male/FJ3279', 'A-m-20'],
  ['male/FJ3282', 'A-m-21'],
  ['male/FJ3286', 'A-m-22'],
  ['male/FJ3289', 'A-m-23'],
  ['male/FJ3349', 'A-m-24'],
  ['male/FJ3362', 'A-m-25'],
  ['male/FJ3365', 'A-m-26'],
  ['male/FJ3366', 'A-m-27'],
  ['male/FJ3368', 'A-m-28'],
  ['male/FJ3375', 'A-m-29'],
  ['male/FJ3381', 'A-m-30'],
  ['male/FJ3384', 'A-m-31'],
  ['male/FJ3387', 'A-m-32'],
  ['male/FJ3391', 'A-m-33'],
  ['male/FJ3393', 'A-m-34'],
  ['female/VH_F_left_ovary', 'A-f-01'],
  ['female/VH_F_right_ovary', 'A-f-02'],
  ['female/VH_F_trachea', 'A-f-03'],
  ['female/BP3D_FJ1781', 'A-f-04'],
  ['female/BP3D_FJ1830', 'A-f-05'],
  ['female/BP3D_FJ1895', 'A-f-06'],
  ['female/BP3D_FJ2563', 'A-f-07'],
  ['female/BP3D_FJ2564', 'A-f-08'],
  ['female/BP3D_FJ3145', 'A-f-09'],
  ['female/BP3D_FJ3147', 'A-f-10'],
  ['female/BP3D_FJ3149', 'A-f-11'],
  ['female/BP3D_FJ3237', 'A-f-12'],
  ['female/BP3D_FJ3259', 'A-f-13'],
  ['female/BP3D_FJ3260', 'A-f-14'],
  ['female/BP3D_FJ3262', 'A-f-15'],
  ['female/BP3D_FJ3269', 'A-f-16'],
  ['female/BP3D_FJ3275', 'A-f-17'],
  ['female/BP3D_FJ3277', 'A-f-18'],
  ['female/BP3D_FJ3279', 'A-f-19'],
  ['female/BP3D_FJ3282', 'A-f-20'],
  ['female/BP3D_FJ3286', 'A-f-21'],
  ['female/BP3D_FJ3289', 'A-f-22'],
  ['female/BP3D_FJ3349', 'A-f-23'],
  ['female/BP3D_FJ3362', 'A-f-24'],
  ['female/BP3D_FJ3365', 'A-f-25'],
  ['female/BP3D_FJ3366', 'A-f-26'],
  ['female/BP3D_FJ3368', 'A-f-27'],
  ['female/BP3D_FJ3375', 'A-f-28'],
  ['female/BP3D_FJ3381', 'A-f-29'],
  ['female/BP3D_FJ3384', 'A-f-30'],
  ['female/BP3D_FJ3387', 'A-f-31'],
  ['female/BP3D_FJ3391', 'A-f-32'],
  ['female/BP3D_FJ3393', 'A-f-33'],
  ['female/BP3D_FJ3148', 'A-f-34'],
]);
const points = new Set(codes.values());
export const atlasPoint = (model, part) => codes.get(model + '/' + part);

// Edition 1 is pinned to the order AND geometry in the published viewer.
// The integrity test rejects a reorder. Preserve these keys across editions.
// Six duplicate meshes are filtered out before the viewer builds its sets.
const omitted = new Set([810,811,1112,1113,1467,1842]);
const male = [699,749,771,1244,1264,1265,1779,1780,1783,1786,1788,1790,1878,1899,1900,1902,1909,1915,1917,1919,1922,1926,1929,1989,2002,2004,2005,2007,2014,2020,2023,2026,2030,2032];
const female = new Map([['A-f-01',100050],['A-f-02',100051],['A-f-11',100150],['A-f-34',100149]]);
const organs = 'sternum ribsR ribsL girdleR girdleL skull brain cord lungR lungL heart vessels airway esophagus diaphragm liver gallbladder stomach spleen pancreas smallgut largegut kidneyR kidneyL ureterR ureterL bladder spine pelvis armR armL legR legL'.split(' ');
const range = (size, start) => Array.from({length:size}, (_,i) => start+i);
const direct = new Map(female);
male.forEach((key,i) => direct.set('A-m-'+String(i+1).padStart(2,'0'),key));
const original = new Map([...direct].map(([id,key]) => [key,id]));
const embedded = [...organs, ...range(20,0).map(i => 'lungs'+i), ...range(10,0).map(i => 'liver'+i)];
// Keep this independent of the order in which the user opens a lesson or an exercise.
function number(key) {
  if (typeof key === 'string') {
    const index = embedded.indexOf(key);
    return index < 0 ? 0 : 2756 + index;
  }
  if (!Number.isInteger(key)) return 0;
  if (key >= 0 && key < 2604 && !omitted.has(key)) return key + 1;
  return key >= 100000 && key < 100151 ? 2605 + key - 100000 : 0;
}

export function atlasCode(key) {
  const slot = number(key);
  return slot ? original.get(key) || 'A-v1-' + String(slot).padStart(4,'0') : '';
}

function versionKey(id) {
  if (typeof id !== 'string' || !/^A-v1-[0-9]{4}$/.test(id)) return;
  const n = Number(id.slice(5)) - 1;
  let key = n;
  if (n >= 2755) key = embedded[n-2755];
  else if (n >= 2604) key = 100000+n-2604;
  if (atlasCode(key) === id) return key;
}

export const atlasPoints = () => [...points, ...[...range(2604,0),...range(151,100000),...embedded]
  .filter(key => !omitted.has(key) && !original.has(key)).map(atlasCode)];
export const isAtlasPoint = (id, page) => page === atlasPage && (points.has(id) || versionKey(id) !== undefined);

// Legacy female receipts have no model revision. Two codes were reused
// after duplicate kidneys were removed. Never guess which part was shown.
const ambiguous = new Map([['A-f-09',[1786,100149]],['A-f-10',[1788,100150]]]);
const equivalent = new Map([['A-f-03',1244]]);
for (const [part,id] of codes) {
  if (!part.startsWith('female/BP3D_') || direct.has(id) || ambiguous.has(id)) continue;
  const related = atlasPoint('male',part.slice('female/BP3D_'.length));
  if (direct.has(related)) equivalent.set(id,direct.get(related));
}

export function atlasReview(id) {
  if (ambiguous.has(id)) return {choices:[...ambiguous.get(id)]};
  if (equivalent.has(id)) return {key:equivalent.get(id), equivalent:true};
  const key = direct.get(id) ?? versionKey(id);
  if (key !== undefined) return {key};
}

export function exercisePage(path) {
  if (typeof path !== 'string') return '';
  if (/(?:^|\/)ui-tools\/anatomy-3d\/(?:index\.html)?$/.test(path)) return atlasPage;
  if (/^(?:\/diasostiki-spoudi)?\/tools\/ecg-lab\/monitor\.html$/.test(path)) return 'mentor-ecg.html';
  return path.split('/').pop();
}
