// One tab, one successful login, fixed destinations. No URL or user data in storage.
const key = 'ekab.cert.login.v1';

export function forgetStudyLogin() {
 try { sessionStorage.removeItem(key); } catch { /* Optional tab storage. */ }
}

export function rememberStudyLogin(provider,page='certificate') {
 try { sessionStorage.setItem(key,provider + ':' + Date.now() + ':' + page); } catch { /* The home page stays available. */ }
}

export function afterLogin(provider) {
 try {
  const marker = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  const [kind,stamp,page] = (marker || '').split(':');
  const elapsed = Date.now() - Number(stamp);
  if (kind === provider && elapsed >= 0 && elapsed < 600000) {
    if (page === 'assignment') return './ergasia.html?login=success';
    if (page === 'certificate') return './certificate.html?login=success';
  }
 } catch { /* Use the standard destination. */ }
 return './index.html?login=success';
}
