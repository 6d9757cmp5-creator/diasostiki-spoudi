import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beginTelegramVerification, finishTelegramVerification, registrationSteps } from './oidc-flow.mjs';
const secret = 'synthetic-only-challenge-secret-long';
const verifier = 'x'.repeat(43), now = 1800000000, clientId = '123';
const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const publicKey = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), alg: 'RS256', kid: 'sample' };
async function simulate(userId, telegramId = 123456, verified = true) {
  const start = await beginTelegramVerification({ userId, verifier, clientId, secret, now });
  const url = new URL(start.url), state = url.searchParams.get('state'), nonce = url.searchParams.get('nonce');
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const signed = enc({ alg:'RS256', kid:'sample' }) + '.' + enc({ iss:'https://oauth.telegram.org', aud:clientId, sub:'synthetic', nonce, id:telegramId, iat:now, exp:now+300, phone_number:'12025550123', phone_number_verified:verified });
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(signed));
  let exchanges = 0;
  const request = async (target, options) => {
    if (target.endsWith('/token')) { exchanges++; assert.equal(options.body.get('code_verifier'), verifier); return Response.json({ id_token:signed+'.'+Buffer.from(signature).toString('base64url') }); }
    assert.ok(target.endsWith('/jwks.json')); return Response.json({ keys:[publicKey] });
  };
  return { url, finish: overrides => finishTelegramVerification({ userId, verifier, state, code:'synthetic-code', clientId, clientSecret:'test_client_secret', secret, now, request, ...overrides }), exchanges:()=>exchanges };
}
test('Google entry: same-account OIDC proof, verified email and phone', async () => {
  const x = await simulate('google-user');
  assert.equal(x.url.searchParams.get('scope'), 'openid profile phone');
  assert.equal(x.url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(x.url.href.includes('google-user'), false);
  const proof = await x.finish();
  assert.deepEqual(registrationSteps({ email:'test@test.invalid',emailVerification:true,phone:proof.phone,phoneVerification:true }), {email:true,phone:true});
});
test('Telegram entry: same Telegram ID, email still requires verification', async () => {
  const proof = await (await simulate('tg123456')).finish();
  assert.deepEqual(registrationSteps({ phone:proof.phone,phoneVerification:true }), {email:false,phone:true});
  assert.deepEqual(registrationSteps({ email:'test@test.invalid',emailVerification:true,phone:proof.phone,phoneVerification:true }), {email:true,phone:true});
});
test('Telegram different identity refused', async () => assert.rejects((await simulate('tg123456',987654)).finish(), /wrong_telegram_account/));
test('Missing phone permission refused', async () => assert.rejects((await simulate('google-user',123456,false)).finish(), /phone_not_verified/));
test('Cross-account state denied before contacting Telegram', async () => { const x=await simulate('google-user'); await assert.rejects(x.finish({userId:'other-user'}),/invalid_state/); assert.equal(x.exchanges(),0); });
test('Wrong PKCE verifier denied before contacting Telegram', async () => { const x=await simulate('google-user'); await assert.rejects(x.finish({verifier:'y'.repeat(43)}),/invalid_state/); assert.equal(x.exchanges(),0); });
test('Expired state denied before contacting Telegram', async () => { const x=await simulate('google-user'); await assert.rejects(x.finish({now:now+301}),/invalid_state/); assert.equal(x.exchanges(),0); });
