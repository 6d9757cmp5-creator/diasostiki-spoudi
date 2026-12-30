import { afterLogin, forgetStudyLogin } from './app/account/certificate-return.mjs?v=4';
import { client } from './appwrite-client.js?app=27.1.65';
import { Account } from './vendor/appwrite-29.1.0/account.js';
import { finishOAuthReturn } from './app/account/oauth-return.js';

const account = new Account(client);
finishOAuthReturn({
  href: location.href,
  clearAddress: href => history.replaceState(null, '', href),
  createSession: data => account.createSession(data),
  getUser: () => account.get()
}).then(() => {
  location.replace(new URL(afterLogin('google'), import.meta.url).href);
}).catch(() => {
  forgetStudyLogin();
  document.getElementById('authStatus').textContent = 'Η σύνδεση δεν ολοκληρώθηκε. Επέστρεψε στην εφαρμογή και δοκίμασε ξανά. Η τοπική πρόοδός σου δεν επηρεάστηκε.';
});
