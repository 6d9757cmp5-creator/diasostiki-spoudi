// One tab, one successful login, two fixed destinations. No URL or user data in storage.
const key = 'ekab.cert.login.v1';

export function rememberCertificate(provider) {
 try { sessionStorage.setItem(key,provider + ':' + Date.now()); } catch { /* The home page stays available. */ }
}

export function afterLogin(provider) {
 try {
  const marker = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  const [kind,stamp] = (marker || '').split(':');
  const elapsed = Date.now() - Number(stamp);
  if (kind === provider && elapsed >= 0 && elapsed < 600000) return './certificate.html?login=success';
 } catch { /* Use the standard destination. */ }
 return './index.html?login=success';
}
