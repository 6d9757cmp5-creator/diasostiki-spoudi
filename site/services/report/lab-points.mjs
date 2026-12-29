import { isFixedPoint } from './fixed-points.mjs?v=10';
// Public exercise identifiers only. Never infer the exercise from a URL or student input.
import { isAtlasPoint } from './atlas-points.mjs';
import { isGlobalPoint } from './global-points.mjs';
import { lawLocation } from './law-points.mjs';
import { isTopicPoint } from './urgent-points.mjs';
const routes = new Map();
function register(page, names) {
  for (const name of names.split(' ')) routes.set('L-' + name, page + '.html');
}
register('mentor-airway', 'anatomy-label air-path child-adult a-or-b assessment-traps choking-order bvm-parts bvm-practice o2-devices o2-concentration o2-safety adjunct-id adjunct-rules suction-order');
register('mentor-auscultation', 'lung-listen lung-terms heart-count-1 heart-count-2 heart-extra heart-terms heart-sites lung-sites technique assessable noise-causes limits');
register('mentor-equipment', 'device-id cylinder-colours device-rules stretcher-id before-moving moving-rules shift-findings shift-rules ppe-don ppe-doff hygiene-rules fault-order fault-rules');
register('mentor-handover', 'fall-capture fall-dispatch fall-prealert fall-structure fall-record fall-transfer breath-capture breath-dispatch breath-prealert breath-structure breath-record breath-transfer');
register('mentor-vitals', 'bp-cuff bp-position spo2-artefact spo2-data temp-method temp-unit avpu-a avpu-v trend-time trend-artefact pulse-calc resp-calc');
register('mentor-ecg', 'strip-1 strip-2 strip-3 strip-4 strip-5');
register('farmaka', 'ph-01 ph-02 ph-03 ph-04 ph-05 ph-06 ph-07 ph-08 ph-09 ph-10 ph-11 ph-12');

// The public step is independent of attempts, choices and the outcome.
const park = new Map([
  ['scene','L-park-01'], ['response','L-park-02'], ['breathing','L-park-03'],
  ['compressions','L-park-04'], ['aed','L-park-05'], ['shock','L-park-06']
]);
export const casePoint = (id, step) => id === 'adult-collapse-park' ? park.get(step) : undefined;
const parkPoints = new Set(park.values());
export const casePoints = () => [...parkPoints];

// The filtered list of missed actions must refer to the original published step.
const practice = new Set();
export const practicalCounts = Object.freeze([6, 7, 6, 6, 6, 6]);
export function practicalStep(n, index) {
  if (!Number.isInteger(n) || n < 1 || n > practicalCounts.length) return;
  if (!Number.isInteger(index) || index < 1 || index > practicalCounts[n - 1]) return;
  return 'L-practice-' + n + '-' + index;
}
for (const [offset, count] of practicalCounts.entries()) {
  for (let step = 1; step <= count; step++) practice.add(practicalStep(offset + 1, step));
}
export const practicalSteps = () => [...practice];
export const practicalPage = page => page === 'practical_exam.html' || page === 'exam-sim.html';

// The adaptive quiz reorders cases. Only the original case ID determines the report.
const pharma = new Set();
for (let i=1;i<=76;i++) pharma.add('P-single-' + String(i).padStart(2,'0'));
const pairs = [
  'asthma-dual','asthma-steroid','asthma-oxygen','asthma-refractory',
  'anaphylaxis-oxygen','anaphylaxis-bronchospasm','als-amiodarone','als-lidocaine',
  'acs-clopidogrel','acs-ticagrelor','acs-anticoag','status-midaz-lev',
  'status-diaz-lev','status-lora-phen','status-lora-val','eclampsia','pph',
  'organophosphate','hyperkalaemia'
];
for (const pair of pairs) for (let variant=1;variant<=4;variant++) pharma.add('P-combo-' + pair + '-' + variant);
export const pharmaPoints = () => [...pharma];
export const isPharmaPoint = id => pharma.has(id);
export const labPoints = () => [...routes.keys()];
export const isExercisePoint = (id, page) => isFixedPoint(id, page) || (page === 'profession-law.html' && !!lawLocation(id)) || (page === 'protocols.html' && isTopicPoint(id)) || (practicalPage(page) && practice.has(id)) || (page === 'cases.html' && parkPoints.has(id)) || isAtlasPoint(id, page) || (page === 'farmaka.html' && isPharmaPoint(id)) || isGlobalPoint(id, page) || (routes.has(id) && routes.get(id) === page);
export const isLabPoint = isExercisePoint;
