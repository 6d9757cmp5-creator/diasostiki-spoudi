// Keep both repository names usable during the rename; never retry an uncertain write.
export const REPORT_REPO = '6d9757cmp5-creator/diasostiki-spoudi-reports';
const LEGACY_REPO = '6d9757cmp5-creator/ekab-spoudi-reports';
const REPORT_REPO_ID = 1482271400;
const redirects = new Set([301, 302, 307, 308]);

export async function postToReports(repo, path, token, body) {
 const root = 'https://api.github.com/repos/';
 const headers = {Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'ekab-spoudi-report','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
 const post = name => fetch(root+name+path,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),headers,body:JSON.stringify(body)});
 let response = await post(repo);
 if (repo === REPORT_REPO && response.status === 404) {
  // Before the new name exists, verify the old name is the same private repository before sending data.
  const metadata = await fetch(root+LEGACY_REPO,{method:'GET',signal:AbortSignal.timeout(8000),headers});
  if (metadata.ok) {
   const target = await metadata.json();
   if (target.id === REPORT_REPO_ID && target.private === true && [LEGACY_REPO,REPORT_REPO].includes(target.full_name)) {
    response = await post(target.full_name);
    if (target.full_name === LEGACY_REPO && redirects.has(response.status)) response = await post(REPORT_REPO);
   }
  }
 } else if (repo === LEGACY_REPO && redirects.has(response.status)) {
  response = await post(REPORT_REPO);
 }
 return response;
}
