// S1 uses the original bank order, never the shuffled question number.
// M = multiple choice, W = written, C = oral case, P = practical step.
export function* seminarPoints(){
 for(const [course,M,P] of [['bls',21,8],['pbls',21,7],['ils',21,7],['phtls',21,8],['als',22,8]]){
  for(const [kind,count] of Object.entries({M,W:48,C:12,P})){
   for(let n=1;n<=count;n++)yield 'S1-'+course+'-'+kind+String(n).padStart(2,'0');
  }
 }
}
