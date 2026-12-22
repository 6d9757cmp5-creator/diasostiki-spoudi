import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registrationService } from './registration-service.mjs';
const env={APPWRITE_API_KEY:'test_key', APPWRITE_PROJECT_ID:'test_project',APPWRITE_ENDPOINT:'https://appwrite.example.invalid/v1',REGISTRATION_PROOF_SECRET:'test_proof_secret_not_real_long',TELEGRAM_LOGIN_CLIENT_SECRET:'test_client_secret',TELEGRAM_LOGIN_CLIENT_ID:'123'};
const now=1800000000, verifier='v'.repeat(43);
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const key={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'sample',alg:'RS256'};
function fixture(id, email='', verified=false, overrides={}) {
  const user={$id:id,email,emailVerification:verified,phone:'',phoneVerification:false,labels:['subscriber'],status:true};
  const calls=[]; let nonce='', duplicate=false;
  const request=async (target,options)=>{
    const url=new URL(target),path=url.pathname, body=options.body;
    calls.push({path,method:options.method});
    if(url.hostname==='oauth.telegram.org') {
      if(path.endsWith('/jwks.json'))return Response.json({keys:[key]});
      const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
      const signed=b64({alg:'RS256',kid:'sample'})+'.'+b64({iss:url.origin,aud:'123',sub:'test-sub',id:123456,nonce,iat:now,exp:now+300,phone_number:'12025550123',phone_number_verified:true});
      const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(signed));
      return Response.json({id_token:signed+'.'+Buffer.from(sig).toString('base64url')});
    }
    if(path==='/v1/account')return options.headers['X-Appwrite-JWT']==='test-jwt'?Response.json(user):Response.json({}, {status:401});
    assert.notEqual(options.method,'GET','Server key must not require users.read');
    assert.ok(path.startsWith('/v1/users/'+id)); assert.equal(options.headers['X-Appwrite-Key'],'test_key');
    if(options.method==='PATCH'&&path.endsWith('/email')){user.email=JSON.parse(body).email;user.emailVerification=false;}
    if(options.method==='PATCH'&&path.endsWith('/phone')&&!path.includes('/verification/')){if(duplicate)return Response.json({}, {status:409});user.phone=JSON.parse(body).number;user.phoneVerification=false;}
    if(path.endsWith('/verification/phone'))user.phoneVerification=JSON.parse(body).phoneVerification;
    if(path.endsWith('/labels'))user.labels=JSON.parse(body).labels;
    return Response.json(user);
  };
  const service=registrationService({...env,...overrides},request,()=>now);
  const call=(action,body)=>service.handle(action,'test-jwt',body);
  const finish=async()=>{const {url}=await call('start',{verifier});const params=new URL(url).searchParams;nonce=params.get('nonce');return call('finish',{verifier,state:params.get('state'),code:'test-code'});};
  return {user,call,finish,calls,duplicate:()=>duplicate=true,service};
}
test('Google complete: existing verified email, Telegram verified phone on same user',async()=>{const f=fixture('google123','student@test.invalid',true);assert.equal((await f.call('status')).complete,false);assert.equal((await f.finish()).complete,true);assert.equal(f.user.$id,'google123');assert.equal(f.user.phone,'+12025550123');assert.ok(f.user.labels.includes('subscriber'));assert.ok(f.user.labels.some(x=>x.startsWith('ds-tgphone-')));});
test('Telegram complete: attach email, native email verification must finish',async()=>{const f=fixture('tg123456');assert.equal((await f.finish()).complete,false);assert.equal((await f.call('email',{email:'student@test.invalid'})).complete,false);f.user.emailVerification=true;assert.equal((await f.call('status')).complete,true);});
test('Phone reassigned outside approved flow invalidates proof',async()=>{const f=fixture('google123','student@test.invalid',true);await f.finish();f.user.phone='+12025550124';assert.equal((await f.call('status')).complete,false);});
test('Duplicate phone is not merged and verification remains incomplete',async()=>{const f=fixture('google123','student@test.invalid',true);f.duplicate();await assert.rejects(f.finish(),/contact_in_use/);assert.equal((await f.call('status')).complete,false);assert.equal(f.user.phone,'');});
test('Unauthenticated session cannot write',async()=>{const f=fixture('tg123456');await assert.rejects(f.service.handle('email','wrong',{email:'student@test.invalid'}),/session_required/);assert.equal(f.user.email,'');});
test('Existing verified email cannot be changed through registration',async()=>{const f=fixture('tg123456','student@test.invalid',true);await assert.rejects(f.call('email',{email:'alternative@test.invalid'}),/invalid_email/);});
test('Existing verified phone cannot be replaced',async()=>{const f=fixture('google123','student@test.invalid',true);f.user.phone='+12025550124';f.user.phoneVerification=true;await assert.rejects(f.finish(),/verified_phone_exists/);assert.equal(f.user.phone,'+12025550124');});

test('Pilot denies users not explicitly allowlisted before any contact writes',async()=>{const f=fixture('other123','student@test.invalid',true,{REGISTRATION_ENABLED:'pilot',REGISTRATION_PILOT_USER_IDS:'pilot123'});await assert.rejects(f.call('status'),/registration_disabled/);await assert.rejects(f.call('start',{verifier}),/registration_disabled/);assert.ok(f.calls.every(c=>c.path==='/v1/account'));});
test('Pilot permits only the explicitly allowlisted account',async()=>{const f=fixture('pilot123','student@test.invalid',true,{REGISTRATION_ENABLED:'pilot',REGISTRATION_PILOT_USER_IDS:'pilot123'});assert.equal((await f.finish()).complete,true);});
test('Pilot fails closed when there is no allowlist',async()=>{const f=fixture('pilot123','student@test.invalid',true,{REGISTRATION_ENABLED:'pilot'});await assert.rejects(f.call('status'),/registration_disabled/);});
