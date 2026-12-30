import { isAlgorithmPoint } from './urgent-points.mjs';

// S1 uses the original bank order, never the shuffled question number.
// M = multiple choice, W = written, C = oral case, P = practical step.
export function* seminarPoints(){
 for(const [course,M,P] of [['bls',21,8],['pbls',21,7],['ils',21,7],['phtls',21,8],['als',22,8]]){
  for(const [kind,count] of Object.entries({M,W:48,C:12,P})){
   for(let n=1;n<=count;n++)yield 'S1-'+course+'-'+kind+String(n).padStart(2,'0');
  }
 }
}

const known = new Set(seminarPoints());
export function seminarTarget(id, page = 'seminar-prep.html') {
  if (!known.has(id)) return;
  const [,course,code] = id.split('-');
  const kind = code[0];
  const index = Number(code.slice(1)) - 1;
  const writtenUnit = Math.floor(index / 4) + 1;
  if (page === 'algorithms.html' && isAlgorithmPoint(id)) {
    return {course, kind, index, unit:writtenUnit, href:'algorithms.html?step=' + writtenUnit + '&review=' + id + '#' + course};
  }
  if (page !== 'seminar-prep.html') return;
  // Additional exam questions and scenario steps are not individual theory units.
  const paired = kind === 'C' || (kind === 'M' && index < 12);
  const unit = kind === 'W' ? writtenUnit : paired ? index + 1 : null;
  return {course, kind, index, unit, href:'seminar-prep.html?section=study&review=' + id + '#' + course};
}
