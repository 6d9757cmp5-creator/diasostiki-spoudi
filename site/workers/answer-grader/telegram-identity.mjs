// Telegram OIDC proof validation. No raw identifiers or tokens are logged or stored here.
const ISSUER = 'https://oauth.telegram.org';
const decoder = new TextDecoder('utf-8', { fatal: true });
const encoder = new TextEncoder();
function fromB64url(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]+$/.test(s) || s.length % 4 === 1) throw Error('invalid_token');
  return Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
}
function json(s) { return JSON.parse(decoder.decode(fromB64url(s))); }
export function normalizeVerifiedPhone(v) {
  if (typeof v !== 'string' || !/^\+?[1-9]\d{6,14}$/.test(v)) throw Error('invalid_phone');
  return v.startsWith('+') ? v : '+' + v;
}
export function isRegistrationComplete(user) {
  return Boolean(user?.email && user.emailVerification === true && user?.phone && user.phoneVerification === true);
}
export async function verifyTelegramIdentity(token, { clientId, nonce, keys, now = Date.now() / 1000 }) {
  if (typeof token !== 'string' || token.length > 16000 || !clientId || !nonce) throw Error('invalid_token');
  const parts = token.split('.');
  if (parts.length !== 3) throw Error('invalid_token');
  const header = json(parts[0]);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw Error('invalid_token');
  const matching = keys.filter(k => k.kid === header.kid && k.kty === 'RSA' && (!k.use || k.use === 'sig') && (!k.alg || k.alg === 'RS256'));
  if (matching.length !== 1) throw Error('invalid_token');
  const key = await crypto.subtle.importKey('jwk', matching[0], { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, fromB64url(parts[2]), encoder.encode(parts.slice(0, 2).join('.')))) throw Error('invalid_token');
  const claims = json(parts[1]);
  if (claims.iss !== ISSUER || claims.aud !== String(clientId) || claims.nonce !== nonce || typeof claims.sub !== 'string' || !claims.sub || !Number.isFinite(claims.exp) || !Number.isFinite(claims.iat) || claims.exp <= now || claims.iat > now + 60 || claims.iat < now - 600 || claims.exp <= claims.iat) throw Error('invalid_claims');
  if (claims.phone_number_verified !== true) throw Error('phone_not_verified');
  if (!Number.isSafeInteger(claims.id) || claims.id <= 0) throw Error('invalid_identity');
  return { telegramId: String(claims.id), phone: normalizeVerifiedPhone(claims.phone_number) };
}
