// One tab, one successful login, fixed destinations. No URL or user data in storage.
const key = 'ekab.cert.login.v1';

export function forgetStudyLogin() {
 try { sessionStorage.removeItem(key); } catch { /* Optional tab storage. */ }
}

export function rememberStudyLogin(provider,page='certificate') {
 try { sessionStorage.setItem(key,provider + ':' + Date.now() + ':' + page); } catch { /* The home page stays available. */ }
}

// Accept only a published course/chapter pair, never a URL or arbitrary hash.
const chapters = [14,13,10,10,14,10,11,11,11,17,11,12,11,14,13,13,13,13,13,13];
function lessonReturn(page) {
 const match = /^saek-(0[1-9]|1\d|20)-([1-9]\d?)$/.exec(page);
 if (!match || Number(match[2]) > chapters[Number(match[1])-1]) return;
 return './saek-course-' + match[1] + '.html?login=success#lesson-' + match[2];
}

export function afterLogin(provider) {
 try {
  const marker = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  const parts = (marker || '').split(':');
  if (parts.length !== 3) return './index.html?login=success';
  const [kind,stamp,page] = parts;
  const elapsed = Date.now() - Number(stamp);
  if (kind === provider && elapsed >= 0 && elapsed < 600000) {
    if (page === 'saek') return './saek.html?login=success';
    const lesson = lessonReturn(page);
    if (lesson) return lesson;
    if (page === 'assignment') return './ergasia.html?login=success';
    if (page === 'certificate') return './certificate.html?login=success';
  }
 } catch { /* Use the standard destination. */ }
 return './index.html?login=success';
}
