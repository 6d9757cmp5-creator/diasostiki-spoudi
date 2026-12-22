import { beginTelegramVerification, finishTelegramVerification } from './oidc-flow.mjs';

const enc = new TextEncoder();
const PREFIX = 'ds-tgphone-';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
async function phoneLabel(secret, id, phone) {
  if (!secret || !phone) return '';
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name:'HMAC', hash:'SHA-256' }, false, ['sign']);
  const hash = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(JSON.stringify(['ds-verified-phone-v1',id,phone]))));
  return PREFIX + [...hash.slice(0,12)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
const problem = (code,status=400) => Object.assign(Error(code),{status});

export async function verifiedRegistrationStatus(user, secret) {
  const signed=await phoneLabel(secret,user.$id,user.phone);
  const phone=Boolean(user.phone && user.phoneVerification===true && signed && user.labels?.includes(signed));
  const email=Boolean(user.email && user.emailVerification===true);
  return {email,phone,complete:email&&phone,hasEmail:Boolean(user.email)};
}

// Appwrite remains the sole contact-data store. Phone proof is signed for the exact current number;
// a change to the phone invalidates the proof even if the native verification flag has not updated.
export function registrationService(env, request = fetch, clock = () => Date.now()/1000) {
  const { APPWRITE_API_KEY: apiKey, APPWRITE_PROJECT_ID: project, APPWRITE_ENDPOINT: endpoint, REGISTRATION_PROOF_SECRET: secret, TELEGRAM_LOGIN_CLIENT_SECRET: clientSecret } = env;
  const clientId = env.TELEGRAM_LOGIN_CLIENT_ID;
  async function aw(path, { jwt, method='GET', body }={}) {
    const headers={'X-Appwrite-Project':project,Accept:'application/json','Content-Type':'application/json'};
    if(jwt)headers['X-Appwrite-JWT']=jwt;else headers['X-Appwrite-Key']=apiKey;
    const r=await request(endpoint+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw problem(r.status===409?'contact_in_use':r.status===401?'session_required':'account_service_error',r.status===409?409:r.status===401?401:502);
    return r.json();
  }
  const status=user=>verifiedRegistrationStatus(user,secret);
  async function handle(action,jwt,body={}) {
    if(!project||!endpoint||!apiKey||!secret)throw problem('unconfigured',503);
    if(typeof jwt!=='string'||!jwt||jwt.length>4096)throw problem('session_required',401);
    const user=await aw('/account',{jwt});
    if(!user?.$id||user.status===false)throw problem('session_required',401);
    if(env.REGISTRATION_ENABLED==='pilot') {
      const permitted=new Set(String(env.REGISTRATION_PILOT_USER_IDS||'').split(',').map(id=>id.trim()).filter(Boolean));
      if(!permitted.has(user.$id))throw problem('registration_disabled',403);
    }
    const path='/users/'+encodeURIComponent(user.$id);
    if(action==='status')return status(user);
    if(action==='email') {
      // Only fill a missing email on the existing Telegram account. Never replace a verified email.
      const email=typeof body.email==='string'?body.email.trim():'';
      if(!/^tg\d+$/.test(user.$id)||user.emailVerification===true||email.length>254||!EMAIL.test(email))throw problem('invalid_email');
      await aw(path+'/email',{method:'PATCH',body:{email}});
      return status(await aw('/account',{jwt}));
    }
    if(!clientId||!clientSecret)throw problem('telegram_not_configured',503);
    if(action==='start')return beginTelegramVerification({userId:user.$id,verifier:body.verifier,clientId,secret,now:clock()});
    if(action!=='finish')throw problem('not_found',404);
    const proof=await finishTelegramVerification({userId:user.$id,verifier:body.verifier,state:body.state,code:body.code,clientId,clientSecret,secret,request,now:clock()});
    // Reads are scoped to the current account JWT; the server key needs only users.write.
    const current=await aw('/account',{jwt});
    if(current.phone && current.phoneVerification===true && current.phone!==proof.phone)throw problem('verified_phone_exists',409);
    // Appwrite enforces uniqueness. No automatic merging, reassignment, or second user creation.
    if(current.phone!==proof.phone)await aw(path+'/phone',{method:'PATCH',body:{number:proof.phone}});
    const after=await aw('/account',{jwt});
    if(after.phone!==proof.phone)throw problem('phone_changed',409);
    await aw(path+'/verification/phone',{method:'PATCH',body:{phoneVerification:true}});
    const checked=await aw('/account',{jwt});
    if(checked.phone!==proof.phone||checked.phoneVerification!==true)throw problem('phone_changed',409);
    const label=await phoneLabel(secret,user.$id,proof.phone);
    const labels=[...(checked.labels||[]).filter(l=>!l.startsWith(PREFIX)),label];
    await aw(path+'/labels',{method:'PUT',body:{labels}});
    const result=await status(await aw('/account',{jwt}));
    if(!result.phone)throw problem('phone_changed',409);
    return result;
  }
  return {handle};
}
