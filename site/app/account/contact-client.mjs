// Only the PKCE verifier is kept briefly in sessionStorage. No phone, email, token or proof is persisted there.
export const CONTACT_VERIFIER_KEY='ds.contact-verifier.v1';
export const CONTACT_WORKER='https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev';
const b64 = b => btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
export async function contactRequest(account,action,body={}) {
  const {jwt}=await account.createJWT();
  const r=await fetch(CONTACT_WORKER+'/account/registration/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Appwrite-JWT':jwt},body:JSON.stringify(body),cache:'no-store'});
  if(!r.ok){let code='unavailable';try{code=(await r.json()).error||code;}catch{}throw Error(code);}
  return r.json();
}
export async function startContactPhone(account) {
  const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));
  const {url}=await contactRequest(account,'start',{verifier});
  const target=new URL(url);
  if(target.origin!=='https://oauth.telegram.org'||target.pathname!=='/auth')throw Error('invalid_url');
  sessionStorage.setItem(CONTACT_VERIFIER_KEY,verifier);
  location.assign(target.href);
}
export async function finishContactPhone(account,code,state) {
  const verifier=sessionStorage.getItem(CONTACT_VERIFIER_KEY);
  sessionStorage.removeItem(CONTACT_VERIFIER_KEY);
  if(!verifier||!code||!state)throw Error('invalid_callback');
  return contactRequest(account,'finish',{verifier,code,state});
}
export async function sendContactEmail(account,email,hasEmail) {
  if(!hasEmail||email)await contactRequest(account,'email',{email});
  await account.createEmailVerification({url:new URL('../../contact-verification.html',import.meta.url).href});
}
