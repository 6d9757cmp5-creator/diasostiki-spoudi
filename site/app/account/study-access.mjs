import { rememberStudyLogin } from './certificate-return.mjs?v=3';

export async function checkSession() {
  let timer;
  try {
    const load = async () => {
      const {client} = await import('../../appwrite-client.js');
      const {Account} = await import('../../vendor/appwrite-29.1.0/account.js');
      const user = await new Account(client).get();
      return Boolean(user?.$id) && user.status !== false;
    };
    return await Promise.race([load(), new Promise((_,reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), 9000);
    })]);
  } catch (error) {
    if (error?.code === 401) return false;
    throw error;
  } finally { clearTimeout(timer); }
}

export function accountButton(login,status) {
  login.dataset.accountOpen = '';
  login.addEventListener('click',async event => {
    if (document.getElementById('accountDialog')) return;
    event.stopPropagation();
    login.disabled = true;
    try {
      const account = await (window.EkabUpdates?.loadAccount?.() ?? import('../../account-ui.js?app=20261230-2'));
      account.initAccountUI();
      if (!document.getElementById('accountDialog')) throw new Error('dialog');
      // A cached module may be ready before this button's click has ended.
      await new Promise(resolve => setTimeout(resolve, 0));
      login.disabled = false;
      if (login.isConnected && !document.getElementById('accountDialog')?.open) login.click();
    } catch {
      status.textContent = 'Δεν άνοιξε η σύνδεση. Έλεγξε το δίκτυο και δοκίμασε ξανά.';
    } finally { login.disabled = false; }
  });
}

export function rememberStudyPage(page) {
  document.addEventListener('click', event => {
    const button = event.target.closest?.('#accountDialog [data-google-login], #accountDialog [data-telegram-login]');
    if (button && !button.disabled) rememberStudyLogin(button.hasAttribute('data-google-login') ? 'google' : 'telegram',page);
  },true);
}
