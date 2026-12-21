const KEYS=['activeUsers','newUsers','sessions','screenPageViews'];
export const usageMetrics=KEYS.map(name=>({name}));
// Only aggregate totals, never dimension values or user identifiers.
export function aggregateUsage(response){
  const v=response?.rows?.[0]?.metricValues;
  if(!Array.isArray(v)||v.length!==KEYS.length||response?.metadata?.subjectToThresholding===true)return null;
  const nums=v.map(x=>typeof x?.value==='string'&&/^\d+$/.test(x.value)?Number(x.value):NaN);
  if(!nums.every(n=>Number.isSafeInteger(n)&&n>=0))return null;
  if(nums[0]>0&&nums[0]<5)return Object.fromEntries(KEYS.map(k=>[k,null]));
  return Object.fromEntries(KEYS.map((k,i)=>[k,nums[i]>0&&nums[i]<5?null:nums[i]]));
}
export function usageMarkdown(usage){
  const output=['## Χρήση εφαρμογής (GA4, με συγκατάθεση)',''];
  if(!usage)return output.concat('Δεν υπάρχουν διαθέσιμα συγκεντρωτικά στοιχεία.','');
  for(const [key,label] of [['activeUsers','Ενεργοί χρήστες'],['newUsers','Νέοι επισκέπτες'],['sessions','Συνεδρίες'],['screenPageViews','Προβολές']])
    output.push('- '+label+': '+(usage[key]===null?'— (μικρό δείγμα)':usage[key]));
  output.push('','<!-- DS_USAGE_V1 -->','```json',JSON.stringify(usage),'```','');
  return output;
}
