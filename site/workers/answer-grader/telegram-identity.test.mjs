import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyTelegramIdentity, isRegistrationComplete } from './telegram-identity.mjs';

const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'test-key', alg: 'RS256', use: 'sig' };
const now = 1_800_000_000;
const base = { iss: 'https://oauth.telegram.org', aud: '123', sub: 'synthetic-subject', nonce: 'synthetic-nonce', id: 123456, iat: now - 1, exp: now + 600, phone_number: '12025550123', phone_number_verified: true };
const proofOptions = { clientId: '123', nonce: base.nonce, keys: [jwk], now };
async function sign(changes = {}) {
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const body = encode({ alg: 'RS256', kid: 'test-key' }) + '.' + encode({ ...base, ...changes });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(body));
  return body + '.' + Buffer.from(sig).toString('base64url');
}
test('Telegram signed proof supplies the verified phone', async () => assert.deepEqual(await verifyTelegramIdentity(await sign(), proofOptions), { telegramId: '123456', phone: '+12025550123' }));
for (const [label, change] of Object.entries({ audience: { aud: 'wrong' }, issuer: { iss: 'wrong' }, nonce: { nonce: 'wrong' }, expiry: { exp: now - 1 }, stale: { iat: now - 9999 }, denied: { phone_number_verified: false }, missing: { phone_number: '' }, badIdentity: { id: -1 } })) {
  test('Rejects ' + label, async () => assert.rejects(verifyTelegramIdentity(await sign(change), proofOptions)));
}
test('Rejects modified payload', async () => { const p = (await sign()).split('.'); p[1] = Buffer.from(JSON.stringify({ ...base, phone_number: '12025550124' })).toString('base64url'); await assert.rejects(verifyTelegramIdentity(p.join('.'), proofOptions)); });
test('Google entry: verified email alone is incomplete', () => assert.equal(isRegistrationComplete({ email: 'test@test.invalid', emailVerification: true }), false));
test('Telegram entry: verified phone alone is incomplete', () => assert.equal(isRegistrationComplete({ phone: '+12025550123', phoneVerification: true }), false));
test('Both entry flows complete only after both verified contact fields exist', () => { const complete = { email: 'test@test.invalid', emailVerification: true, phone: '+12025550123', phoneVerification: true }; assert.equal(isRegistrationComplete(complete), true); assert.equal(isRegistrationComplete({ ...complete, phoneVerification: false }), false); assert.equal(isRegistrationComplete({ ...complete, emailVerification: false }), false); });
