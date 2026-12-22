import { verifyTelegramIdentity } from './telegram-identity.mjs';

const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const OIDC = 'https://oauth.telegram.org';
const redirect = 'https://6d9757cmp5-creator.github.io/diasostiki-spoudi/contact-verification.html';
const validVerifier = s => typeof s === 'string' && /^[A-Za-z0-9._~-]{43,128}$/.test(s);
async function key(secret) {
  if (typeof secret !== 'string' || secret.length < 24) throw Error('unconfigured');
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function challenge(verifier) {
  if (!validVerifier(verifier)) throw Error('invalid_verifier');
  return b64(await crypto.subtle.digest('SHA-256', enc.encode(verifier)));
}
function bind(userId, exp, nonce, pkce) { return enc.encode(JSON.stringify(['ds-phone-oidc-v1', userId, exp, nonce, pkce])); }
export async function beginTelegramVerification({ userId, verifier, clientId, secret, now = Date.now() / 1000 }) {
  if (!userId || !clientId) throw Error('unconfigured');
  const pkce = await challenge(verifier), nonce = random(), exp = Math.floor(now) + 300;
  const mac = b64(await crypto.subtle.sign('HMAC', await key(secret), bind(userId, exp, nonce, pkce)));
  const state = `${exp}.${nonce}.${mac}`;
  const url = new URL(OIDC + '/auth');
  url.search = new URLSearchParams({ client_id: String(clientId), redirect_uri: redirect, response_type: 'code', scope: 'openid profile phone', state, nonce, code_challenge: pkce, code_challenge_method: 'S256' });
  return { url: url.href };
}
export async function finishTelegramVerification({ userId, verifier, state, code, clientId, clientSecret, secret, now = Date.now() / 1000, request = fetch }) {
  if (typeof state !== 'string' || !/^\d{10}\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/.test(state) || typeof code !== 'string' || !code || code.length > 2048 || !clientSecret) throw Error('invalid_callback');
  const [stamp, nonce, mac] = state.split('.'), exp = Number(stamp);
  const pkce = await challenge(verifier);
  if (exp < now || exp > now + 300 || !await crypto.subtle.verify('HMAC', await key(secret), unb64(mac), bind(userId, exp, nonce, pkce))) throw Error('invalid_state');
  const tokenRes = await request(OIDC + '/token', { method: 'POST', headers: { Authorization: 'Basic ' + btoa(`${clientId}:${clientSecret}`), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirect, client_id: String(clientId), code_verifier: verifier }), redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!tokenRes.ok) throw Error('token_exchange_failed');
  const { id_token } = await tokenRes.json();
  const jwks = await request(OIDC + '/.well-known/jwks.json', { redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!jwks.ok) throw Error('keys_unavailable');
  const { keys } = await jwks.json();
  if (!Array.isArray(keys)) throw Error('keys_unavailable');
  const proof = await verifyTelegramIdentity(id_token, { clientId, nonce, keys, now });
  // An existing Telegram account may only use its own Telegram identity.
  if (/^tg\d+$/.test(userId) && userId !== `tg${proof.telegramId}`) throw Error('wrong_telegram_account');
  return proof;
}

// For existing accounts, never create a new account or merge identities on a phone/email match.
// A number already attached to another user must be rejected by the account store.
export function registrationSteps(user) {
  return { email: Boolean(user?.email && user.emailVerification === true), phone: Boolean(user?.phone && user.phoneVerification === true) };
}
