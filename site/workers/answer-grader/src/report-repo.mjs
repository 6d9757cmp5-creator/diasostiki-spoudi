// Resolve the approved private destination before every write. Never follow redirects or retry a write.
export const REPORT_REPO = '6d9757cmp5-creator/diasostiki-spoudi-reports';
const REPORT_REPO_ID = 1482271400;

export async function postToReports(repo, path, token, body, fetcher=fetch) {
 if (repo !== REPORT_REPO || !token) throw new Error('Invalid reports configuration');
 const match = /^\/issues\/([1-9]\d*)\/comments$/.exec(path);
 if (path !== '/issues' && !match) throw new Error('Invalid report endpoint');
 const number = match ? Number(match[1]) : 0;
 if (match && (!Number.isSafeInteger(number) || number < 1)) throw new Error('Invalid issue number');
 const base = 'https://api.github.com/repos/'+REPORT_REPO;
 const headers = {Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'Diasostiki-report','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
 // Manual mode works on earlier Workers compatibility dates as well. Never follow Location.
 let metadata;
 try { metadata = await fetcher(base,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(8000),headers}); }
 catch { console.warn('reports: metadata transport failure'); throw new Error('Reports repository unavailable'); }
 if (!metadata.ok) { console.warn('reports: metadata HTTP',metadata.status); throw new Error('Reports repository unavailable'); }
 let target;
 try { target = await metadata.json(); } catch { console.warn('reports: metadata invalid JSON'); throw new Error('Invalid reports destination'); }
 if(!target || target.id!==REPORT_REPO_ID || target.private!==true || target.full_name!==REPORT_REPO) { console.warn('reports: destination mismatch'); throw new Error('Invalid reports destination'); }
 let result;
 try { result = await fetcher(base+(match?'/issues/'+number+'/comments':'/issues'),{method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),headers,body:JSON.stringify(body)}); }
 catch { console.warn('reports: write transport failure'); throw new Error('Report write unavailable'); }
 if (!result.ok) console.warn('reports: write HTTP',result.status);
 return result;
}
