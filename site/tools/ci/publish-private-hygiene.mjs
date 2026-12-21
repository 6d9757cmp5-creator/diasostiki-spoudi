import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const TARGET='https://api.github.com/repos/6d9757cmp5-creator/diasostiki-spoudi-reports';
const TARGET_ID=1482271400;
const LABEL='τεχνικός έλεγχος';
export function project(raw){
  if(!raw||typeof raw.generatedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(raw.generatedAt)||!Number.isFinite(Date.parse(raw.generatedAt)))throw Error('Invalid report date');
  for(const field of ['findings','duplicateFiles','duplicateBlocks'])if(!Array.isArray(raw[field]))throw Error('Invalid report');
  const out={generatedAt:raw.generatedAt,scannedFiles:raw.scannedFiles,findings:raw.findings.length,critical:raw.findings.filter(x=>x.severity==='critical').length,duplicateFiles:raw.duplicateFiles.length,duplicateBlocks:raw.duplicateBlocks.length,fixableJson:raw.fixableJson};
  for(const [k,v] of Object.entries(out))if(k!=='generatedAt'&&(!Number.isSafeInteger(v)||v<0))throw Error('Invalid report count');
  return out;
}
export async function publish(raw,token,fetcher=fetch){
  if(!token)throw Error('Missing private reports token');
  const data=project(raw);
  const call=async(path,method='GET',body)=>{
    const r=await fetcher(TARGET+path,{method,redirect:'error',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'Diasostiki-Hygiene','X-GitHub-Api-Version':'2022-11-28'},body:body===undefined?undefined:JSON.stringify(body)});
    if(!r.ok)throw Object.assign(Error('GitHub request failed'),{status:r.status});
    return r.json();
  };
  const repo=await call('');
  if(repo.id!==TARGET_ID||repo.private!==true||repo.full_name!=='6d9757cmp5-creator/diasostiki-spoudi-reports')throw Error('Unexpected reports repository');
  try{await call('/labels/'+encodeURIComponent(LABEL));}catch(e){if(e.status!==404)throw e;await call('/labels','POST',{name:LABEL,color:'527a61',description:'Συγκεντρωτικός τεχνικός έλεγχος'});}
  const title='Τεχνικός έλεγχος '+data.generatedAt.slice(0,10);
  const body=['Συγκεντρωτικός έλεγχος repository. Οι ενδείξεις δεν αποδεικνύουν διαρροή. Δεν περιλαμβάνονται διαδρομές, γραμμές, τιμές ή προσωπικά στοιχεία.','','```json',JSON.stringify(data,null,2),'```'].join('\n');
  const issues=await call('/issues?state=all&per_page=100&labels='+encodeURIComponent(LABEL));
  if(!Array.isArray(issues))throw Error('Invalid issues response');
  const same=issues.find(x=>!x.pull_request&&x.title===title&&Number.isSafeInteger(x.number)&&x.number>0);
  if(same)await call('/issues/'+same.number,'PATCH',{body});
  else await call('/issues','POST',{title,body,labels:[LABEL]});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{await publish(JSON.parse(readFileSync('automation-reports/latest.json','utf8')),process.env.REPORT_TOKEN);console.log('Private aggregate report updated.');}
  catch(e){console.error('Private report not published'+(Number.isInteger(e.status)?' (HTTP '+e.status+')':'')+'.');process.exitCode=1;}
}
