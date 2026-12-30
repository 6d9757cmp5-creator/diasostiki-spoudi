// Keys identify public passages. Never derive them from search results or visible text.
const acts = [
  'vitals','airway','oxygen','bvm','wounds','bleeding','immobilization','iv','warming',
  'cpr','aed','infusion','safety','hygiene','equipment','transport','call','center',
  'ecg','intubation','drugs','advanced','mass','handover','driving','birth','other'
];
const points = new Map();
const references = new Map();
function register(id, reference, part) {
  points.set(id, Object.freeze({id, reference, part, href:'profession-law.html#' + id}));
  references.set(reference + '/' + part, id);
}
// Keep these public codes stable if the presentation order changes.
acts.forEach((slug, index) => {
  const ref = 'act-reference-' + slug;
  register('L-law-' + (index + 1) + '-s', ref, 'summary');
  register('L-law-' + (index + 1) + '-l', ref, 'limits');
});
for (let i=1; i<=12; i++) register('L-law-' + i + '-t', 'law-reference-' + i, 'topic');

export const lawPoints = () => [...points.keys()];
export const lawLocation = id => points.get(id);
export const lawPoint = (reference, part) => references.get(reference + '/' + part);
