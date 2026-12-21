// Verify the stable repository identity and private visibility before every report write.
export const REPORT_REPO = '6d9757cmp5-creator/diasostiki-spoudi-reports';
const LEGACY_REPO = '6d9757cmp5-creator/ekab-spoudi-reports';
const REPORT_REPO_ID = 1482271400;

export async function postToReports(repo, path, token, body) {
 const headers = {Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'ekab-spoudi-report','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
 // Do not accept an arbitrary repository, host, or API path. Only issue creation and
 // comments on a positive integer issue number can send report data.
 if (repo !== REPORT_REPO && repo !== LEGACY_REPO) throw new Error('Invalid reports repository');
 const match = /^\/issues\/([1-9]\d*)\/comments$/.exec(path);
 if (path !== '/issues' && !match) throw new Error('Invalid report endpoint');
 const number = match ? Number(match[1]) : 0;
 if (match && (!Number.isSafeInteger(number) || number < 1)) throw new Error('Invalid issue number');
 const post = name => {
  const endpoint = name === REPORT_REPO
   ? 'https://api.github.com/repos/6d9757cmp5-creator/diasostiki-spoudi-reports/issues'
   : 'https://api.github.com/repos/6d9757cmp5-creator/ekab-spoudi-reports/issues';
  const url = match ? endpoint+'/'+encodeURIComponent(String(number))+'/comments' : endpoint;
  return fetch(url,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),headers,body:JSON.stringify(body)});
 };
 const metadata = await fetch('https://api.github.com/repos/6d9757cmp5-creator/diasostiki-spoudi-reports',{method:'GET',redirect:'error',signal:AbortSignal.timeout(8000),headers});
 if(!metadata.ok)throw new Error('Reports repository could not be verified');
 const target = await metadata.json();
 if(target.id!==REPORT_REPO_ID||target.private!==true||target.full_name!==REPORT_REPO)throw new Error('Invalid reports destination');
 return post(REPORT_REPO);
}
