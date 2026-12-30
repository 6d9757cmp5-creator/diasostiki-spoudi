import { forgetStudyLogin } from './app/account/certificate-return.mjs?v=3';
import {changeStudyContext} from './app/study/standard-attempt.mjs';
import { client, cloudFeatures } from './appwrite-client.js?app=27.1.68';
import { Account } from './vendor/appwrite-29.1.0/account.js';
import { contactRequest, startContactPhone, sendContactEmail } from './app/account/contact-client.mjs';
import {STUDY_KEY,nextSchedule,localDayKey} from './services/recall/selector.mjs';
const EKAB_ACCOUNT_BASE=new URL('./',document.currentScript?.src||location.href);

const account = new Account(client);
let user = null;
let initialized = false;
// 'none' once the server said there is no session (401), so guests do not ask again on every page.
// A Google login (?login=…) always asks again; a network error never changes the hint.
const SESSION_HINT = 'ekab.account.session-hint';
function sessionHint(value) {
  try {
    const old=localStorage.getItem(SESSION_HINT);
    if(value){
      localStorage.setItem(SESSION_HINT,value);
      if((old==='yes')!==(value==='yes'))changeStudyContext();
    }
    return value||old;
  } catch { return null; }
}

// Keep return URLs on this installation, including the GitHub Pages subdirectory.
export function loginWithGoogle() {
  if (!cloudFeatures.googleLogin) throw new Error('google-not-configured');
  const success = new URL('./oauth-callback.html', import.meta.url).href;
  const failure = new URL('./index.html?login=failed', import.meta.url).href;
  return account.createOAuth2Token({ provider: 'google', success, failure });
}

// Telegram login. Telegram signs the user's data on its own page, then sends them back to our callback page
// with that signature in the address fragment. The callback page asks our Worker to check it with the bot token.
// A redirect, not the popup widget: the popup comes back to the domain root, which is not this app's folder.
const TELEGRAM_BOT_ID = '9189611721';

/** The Telegram page that asks the user to allow this site, and comes back to our callback page. */
export function telegramAuthUrl(origin = location.origin, base = import.meta.url) {
  const returnTo = new URL('./telegram-callback.html', base).href;
  const query = new URLSearchParams({ bot_id: TELEGRAM_BOT_ID, origin, return_to: returnTo, embed: '0' });
  return 'https://oauth.telegram.org/auth?' + query;
}

export function loginWithTelegram() {
  if (!cloudFeatures.telegramLogin) throw new Error('telegram-not-configured');
  location.assign(telegramAuthUrl());
}

export function initAccountUI() {
  if (initialized) return;
  initialized = true;
  // The provider callbacks consume the marker themselves. A fresh visit to
  // the app after cancellation must not inherit a previous destination.
  if (window === window.top && !/\/(oauth|telegram)-callback\.html$/.test(location.pathname)) forgetStudyLogin();
  let triggers = [...document.querySelectorAll('[data-account-open]')];
  if (!triggers.length) {
    const host = document.querySelector('.header-row .utility, .top .utility');
    if (host) {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'account-button';
    trigger.setAttribute('data-account-open', '');
    trigger.textContent = 'Σύνδεση';
    host.prepend(trigger);
    triggers = [trigger];
    }
  }
  for (const trigger of triggers) {
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'accountDialog');
    trigger.disabled = false;
  }
  const dialog = document.createElement('dialog');
  let syncLifetime = null;
  function detachSync() {
    syncLifetime?.abort();
    syncLifetime = null;
    dialog.querySelector('[data-cloud-controls]').hidden = true;
  }
  dialog.id = 'accountDialog';
  dialog.setAttribute('aria-labelledby', 'accountTitle');
  dialog.innerHTML = `<div class="dialog-inner account-dialog">
    <div class="account-dialog-heading"><h2 id="accountTitle">Ο λογαριασμός σου</h2><button class="dialog-close" type="button" aria-label="Κλείσιμο λογαριασμού">×</button></div>
    <p data-account-message></p>
    <section class="cloud-controls" data-contact-controls hidden><h3>Επαλήθευση λογαριασμού</h3>
      <p class="small muted">Για την ολοκλήρωση της εγγραφής απαιτείται επιβεβαιωμένο email και κινητό. Το κινητό επιβεβαιώνεται με Telegram, χωρίς SMS. Τα στοιχεία του λογαριασμού σου αποθηκεύονται ιδιωτικά. <a href="legal.html">Πολιτική απορρήτου</a></p>
      <p data-contact-status role="status" aria-live="polite">Έλεγχος στοιχείων…</p>
      <label data-contact-email-label hidden>Email <input data-contact-email type="email" autocomplete="email" maxlength="254"></label>
      <div class="actions"><button class="btn compact" data-contact-send-email type="button" hidden>Αποστολή email επιβεβαίωσης</button><button class="btn compact" data-contact-phone type="button" hidden>Επιβεβαίωση κινητού με Telegram</button><button class="btn compact secondary" data-contact-refresh type="button">Επανέλεγχος</button></div>
    </section>
    <button class="btn google-signin full" type="button" data-google-login><span class="google-mark" aria-hidden="true">G</span>Συνέχεια με Google</button>
    <button class="btn telegram-signin full" type="button" data-telegram-login><span class="telegram-mark" aria-hidden="true">✈</span>Συνέχεια με Telegram</button>
    <button class="btn secondary full apple-signin" type="button" disabled aria-describedby="appleSoon">Συνέχεια με Apple <span id="appleSoon" class="soon-tag">Σύντομα</span></button>
    <a class="btn secondary full" href="pages/you/subscription.html">Συνδρομή</a>
    <button class="btn secondary full" type="button" data-account-logout hidden>Αποσύνδεση</button>
    <button class="btn secondary full account-delete" type="button" data-account-delete hidden>Διαγραφή λογαριασμού</button>
    <section class="cloud-controls" data-cloud-controls hidden><h3>Συγχρονισμός συσκευών</h3>
      <p data-cloud-status role="status" aria-live="polite">Έλεγχος συγχρονισμού…</p>
      <div class="actions"><button class="btn compact" data-sync-enable type="button">Ενεργοποίηση σε αυτή τη συσκευή</button><button class="btn compact" data-sync-now type="button" hidden>Συγχρονισμός τώρα</button><button class="btn compact secondary" data-sync-pause type="button" hidden>Παύση</button></div>
      <p class="small muted">Πρόοδος ΕΟΠΠΕΠ/ΣΑΕΚ/σεμιναρίων, σημειώσεις, PDF και ρυθμίσεις. Ιδιωτικά στον λογαριασμό σου. Δωρεάν όριο: 50 MB ανά PDF.</p>
      <button class="btn compact ghost" data-sync-recover type="button">Ανάκτηση τοπικού αντιγράφου</button>
    </section>
    <details class="fold storage-panel"><summary>Αποθήκευση, αντίγραφα &amp; ενημερώσεις <span class="storage-summary-note">Στη συσκευή σου</span></summary><div class="body">
<p class="sync-summary" data-sync-summary role="status" aria-live="polite">Τα τοπικά αντίγραφα είναι διαθέσιμα χωρίς σύνδεση Google.</p><div class="storage-intro"><p>Η πρόοδός σου αποθηκεύεται αυτόματα σε αυτή τη συσκευή.</p><p class="save-state" data-save-status role="status" aria-live="polite">Έλεγχος αποθήκευσης…</p></div>
<div class="backup-grid">
<section class="backup-card"><h3>Κράτησε ένα αντίγραφο</h3><p>Κατέβασε την πρόοδο ΕΟΠΠΕΠ και ΣΑΕΚ για να τη μεταφέρεις ή να την επαναφέρεις.</p><button class="btn compact" data-export-all type="button">Λήψη αντιγράφου προόδου</button><p class="small muted backup-hint">Τα προσωπικά PDF εξάγονται ξεχωριστά από τη βιβλιοθήκη «Τα PDF μου».</p></section>
<section class="backup-card"><h3>Επαναφορά από αντίγραφο</h3><p>Επίλεξε το αρχείο αντιγράφου που είχες αποθηκεύσει. Θα ζητηθεί επιβεβαίωση πριν αντικατασταθεί η πρόοδος.</p><div class="file-select"><input id="importEverything" data-restore-all type="file" accept=".json,application/json" aria-label="Επιλογή αρχείου αντιγράφου προόδου"><label class="btn compact secondary" for="importEverything">Επιλογή αρχείου</label><span data-file-label>Δεν έχει επιλεγεί αρχείο</span></div></section>
</div>
<div class="app-version-row"><div><strong>Ενημερώσεις εφαρμογής</strong><p id="updateCheckStatus" role="status" aria-live="polite">Έλεγχος για ενημερώσεις…</p></div><button class="btn compact secondary" id="checkAppUpdates" type="button">Έλεγχος ενημέρωσης</button><button class="btn compact" id="applyAccountUpdate" type="button" hidden>Ενημέρωση τώρα</button></div>
<details class="storage-advanced"><summary>Προχωρημένες επιλογές</summary><div class="advanced-content"><h3>Παλαιό αντίγραφο ΕΟΠΠΕΠ</h3><p class="small muted">Μόνο για παλιό αντίγραφο από την ενότητα ΕΟΠΠΕΠ. Για να κρατήσεις και τη σημερινή πρόοδο, πάτησε πρώτα «Λήψη αντιγράφου προόδου».</p><div class="file-select"><input id="restore" type="file" accept=".json,application/json" aria-label="Επιλογή παλαιού αντιγράφου ΕΟΠΠΕΠ"><label class="btn compact secondary" for="restore">Επιλογή παλαιού αντιγράφου</label><span data-file-label>Δεν έχει επιλεγεί αρχείο</span></div><p class="small muted" id="restoreNotice" role="status" aria-live="polite"></p><div class="reset-progress"><h3>Επαναφορά προόδου ανά ενότητα</h3><p>Διάλεξε τι θέλεις να μηδενίσεις. Τα προσωπικά PDF, ο λογαριασμός και οι ρυθμίσεις σύνδεσης δεν διαγράφονται.</p>
<div class="actions"><button class="btn compact danger-button" data-reset-scope="all" type="button">Μηδενισμός όλων</button><button class="btn compact danger-button" data-reset-scope="eoppep" type="button">Μηδενισμός ΕΟΠΠΕΠ</button><button class="btn compact danger-button" data-reset-scope="saek" type="button">Μηδενισμός ΣΑΕΚ</button><button class="btn compact danger-button" data-reset-scope="seminar:bls" type="button">Μηδενισμός BLS/AED</button><button class="btn compact danger-button" data-reset-scope="seminar:pbls" type="button">Μηδενισμός PBLS</button><button class="btn compact danger-button" data-reset-scope="seminar:ils" type="button">Μηδενισμός ILS</button><button class="btn compact danger-button" data-reset-scope="seminar:phtls" type="button">Μηδενισμός PHTLS</button><button class="btn compact danger-button" data-reset-scope="seminar:als" type="button">Μηδενισμός ALS</button></div><p class="small muted" data-reset-notice role="status" aria-live="polite"></p></div></div></details>
</div></details>
    <details class="fold atlas-recall-settings"><summary>Υπενθυμίσεις επανάληψης</summary><div class="body">
      <p class="small muted" data-atlas-recall-status role="status" aria-live="polite"></p>
      <button class="btn compact secondary" type="button" data-atlas-recall-toggle>Παύση υπενθυμίσεων</button>
      <p class="small muted">Αυτόματες ερωτήσεις μόνο από διαβασμένη ύλη, χωρίς μόνιμο κουμπί στις σελίδες.</p>
    </div></details>
    <p class="account-local-note">Η πρόοδος μένει πάντα και στη συσκευή σου.</p>
    <p class="small muted" data-appwrite-status role="status" aria-live="polite"></p>
  </div>`;
  document.body.append(dialog);
  const message = dialog.querySelector('[data-account-message]');
  const login = dialog.querySelector('[data-google-login]');
  const telegramLogin = dialog.querySelector('[data-telegram-login]');
  const logout = dialog.querySelector('[data-account-logout]');
  const remove = dialog.querySelector('[data-account-delete]');
  const recallToggle=dialog.querySelector('[data-atlas-recall-toggle]');
  const recallStatus=dialog.querySelector('[data-atlas-recall-status]');
  function recallSettings(){
    try {
      const item=localStorage.getItem(STUDY_KEY);
      if(!item)return null;
      const parsed=JSON.parse(item);
      return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null;
    }catch{return null}
  }
  function paintRecallSettings(){
    const paused=recallSettings()?.enabled===false;
    recallToggle.textContent=paused?'Επανενεργοποίηση υπενθυμίσεων':'Παύση υπενθυμίσεων';
    recallStatus.textContent=paused?'Οι αυτόματες ερωτήσεις είναι σε παύση στη συσκευή.':
      'Οι αυτόματες ερωτήσεις είναι ενεργές, εφόσον έχεις ήδη διαβάσει κεφάλαια ΣΑΕΚ.';
  }
  recallToggle.addEventListener('click',()=>{
    const current=recallSettings()||{day:localDayKey(Date.now()),shownToday:0,nextAt:0};
    const shouldEnable=current.enabled===false;
    current.enabled=shouldEnable;
    if(shouldEnable){
      // Resume on a randomized future deadline, not an immediate pop-up.
      current.nextAt=nextSchedule(Date.now());
      if(current.day!==localDayKey(Date.now())){current.day=localDayKey(Date.now());current.shownToday=0}
    }
    try{
      localStorage.setItem(STUDY_KEY,JSON.stringify(current));
      window.dispatchEvent(new Event('ekab:recall-settings-changed'));
      paintRecallSettings();
    }catch{
      recallStatus.textContent='Η ρύθμιση δεν αποθηκεύτηκε στη συσκευή. Έλεγξε την αποθήκευση του προγράμματος περιήγησης.';
    }
  });

  const contactPanel=dialog.querySelector('[data-contact-controls]');
  const contactStatus=contactPanel.querySelector('[data-contact-status]');
  const contactEmail=contactPanel.querySelector('[data-contact-email]');
  const emailLabel=contactPanel.querySelector('[data-contact-email-label]');
  const contactSend=contactPanel.querySelector('[data-contact-send-email]');
  const contactPhone=contactPanel.querySelector('[data-contact-phone]');
  const contactRefresh=contactPanel.querySelector('[data-contact-refresh]');
  // A local opt-in shows the pilot UI; only the Worker can authorize a pilot account.
  let registrationPilot=false;
  try{
    const parameter=new URLSearchParams(location.search).get('contact-pilot');
    if(parameter==='1')sessionStorage.setItem('ds-contact-pilot','1');
    else if(parameter==='0')sessionStorage.removeItem('ds-contact-pilot');
    registrationPilot=sessionStorage.getItem('ds-contact-pilot')==='1';
  }catch{/* Normal account flow remains available. */}
  let registrationEnabled=cloudFeatures.registration===true||registrationPilot;
  let contactState=null;
  function paintContact(){
    contactPanel.hidden=!user||!registrationEnabled;
    contactSend.hidden=!contactState||contactState.email;
    contactPhone.hidden=!contactState||contactState.phone;
    emailLabel.hidden=!user||!contactState||contactState.email||!/^tg\d+$/.test(user.$id);
    if(!user)return;
    contactStatus.textContent=contactState
      ? contactState.complete?'Ο λογαριασμός σου είναι πλήρως επαληθευμένος.':
        'Email: '+(contactState.email?'επιβεβαιωμένο':'εκκρεμεί')+' · Κινητό: '+(contactState.phone?'επιβεβαιωμένο':'εκκρεμεί')
      : 'Έλεγχος στοιχείων…';
  }
  async function refreshContacts(){
    if(!user)return;
    if(!registrationEnabled){void attachSync();return;}
    const id=user.$id;contactRefresh.disabled=true;
    try{
      const data=await contactRequest(account,'status');
      if(!user||user.$id!==id)return;
      contactState=data;paintContact();
      if(data.complete)void attachSync();
      else detachSync();
    }catch(error){
      if(!user||user.$id!==id)return;
      // Explicit server-side disablement permits a safe rollout and rollback; other failures remain closed.
      if(error?.message==='registration_disabled'&&!registrationPilot){
        registrationEnabled=false;contactState=null;paintContact();void attachSync();return;
      }
      contactState=null;paintContact();detachSync();
      contactStatus.textContent='Δεν ήταν δυνατός ο έλεγχος επαλήθευσης. Η τοπική μελέτη παραμένει διαθέσιμη.';
    }finally{contactRefresh.disabled=false;}
  }
  contactRefresh.addEventListener('click',()=>void refreshContacts());
  contactPhone.addEventListener('click',async()=>{
    contactPhone.disabled=true;
    try{await startContactPhone(account);}
    catch{contactStatus.textContent='Η επιβεβαίωση κινητού δεν ξεκίνησε. Δοκίμασε ξανά.';contactPhone.disabled=false;}
  });
  contactSend.addEventListener('click',async()=>{
    contactSend.disabled=true;
    try{
      if(!emailLabel.hidden&&contactEmail.value&&!contactEmail.checkValidity())throw Error('invalid_email');
      if(!contactState?.hasEmail&&!contactEmail.value)throw Error('invalid_email');
      await sendContactEmail(account,emailLabel.hidden?'':contactEmail.value.trim(),contactState.hasEmail);
      contactEmail.value='';contactStatus.textContent='Άνοιξε τον σύνδεσμο επιβεβαίωσης που στάλθηκε στο email σου, στο ίδιο πρόγραμμα περιήγησης με τον ίδιο λογαριασμό.';
    }catch(error){contactStatus.textContent=error?.message==='contact_in_use'?'Το email χρησιμοποιείται ήδη. Συνδέσου στον αρχικό λογαριασμό σου.':'Η αποστολή δεν ολοκληρώθηκε. Έλεγξε το email ή δοκίμασε ξανά αργότερα.';}
    finally{contactSend.disabled=false;}
  });
  async function attachSync() {
    if(!user||logout.disabled||remove.disabled||(registrationEnabled&&!contactState?.complete)||!cloudFeatures.sync||syncLifetime)return;
    const profile=user;
    const lifetime=new AbortController();
    syncLifetime=lifetime;
    const panel=dialog.querySelector('[data-cloud-controls]');
    try {
      const { initCloudSync }=await import('./cloud-sync.js?app=27.1.112');
      if(lifetime.signal.aborted)return;
      await initCloudSync({user:profile,signal:lifetime.signal,status:panel.querySelector('[data-cloud-status]'),enableButton:panel.querySelector('[data-sync-enable]'),nowButton:panel.querySelector('[data-sync-now]'),pauseButton:panel.querySelector('[data-sync-pause]'),recoverButton:panel.querySelector('[data-sync-recover]')});
      if(!lifetime.signal.aborted)panel.hidden=false;
    }catch {
      if(lifetime.signal.aborted)return;
      detachSync();
      dialog.querySelector('[data-sync-summary]').textContent='Ο συγχρονισμός δεν είναι διαθέσιμος. Η τοπική αποθήκευση συνεχίζεται.';
    }
  }
  function paint() {
    login.hidden = Boolean(user);
    login.disabled = !cloudFeatures.googleLogin;
    telegramLogin.hidden = Boolean(user) || !cloudFeatures.telegramLogin;
    telegramLogin.disabled = !cloudFeatures.telegramLogin;
    logout.hidden = !user;
    remove.hidden = !user;
    if(!user)contactState=null;
    paintContact();
    const ways = [cloudFeatures.googleLogin && 'Google', cloudFeatures.telegramLogin && 'Telegram'].filter(Boolean);
    message.textContent = user
      ? 'Έχεις συνδεθεί ως ' + (user.name || user.email || 'χρήστης') + '.'
      : ways.length
        ? 'Συνδέσου με ' + ways.join(' ή ') + '.'
        : 'Η σύνδεση είναι σε προετοιμασία. Μπορείς να συνεχίσεις κανονικά τη μελέτη σου χωρίς λογαριασμό.';
  }
  const openAccount = () => {
    paint();
    paintRecallSettings();
    dialog.showModal();
    window.EkabProgress?.checkpoint().catch(()=>{});
    window.EkabUpdates?.check?.();
  };
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-account-open]');
    if (!trigger) return;
    event.preventDefault();
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'accountDialog');
    openAccount();
  });
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  // Back from a provider can restore the page with its sign-in button disabled.
  window.addEventListener('pageshow', event => {
    if (!event.persisted || user) return;
    if (window === window.top) forgetStudyLogin();
    if (login.disabled && cloudFeatures.googleLogin || telegramLogin.disabled && cloudFeatures.telegramLogin) paint();
  });
  login.addEventListener('click', async () => {
    login.disabled = true;
    try { await loginWithGoogle(); }
    catch {
      forgetStudyLogin();
      message.textContent = 'Η σύνδεση δεν ολοκληρώθηκε. Δοκίμασε ξανά αργότερα.';
      login.disabled = !cloudFeatures.googleLogin;
    }
  });
  telegramLogin.addEventListener('click', () => {
    telegramLogin.disabled = true;
    message.textContent = 'Άνοιγμα του Telegram…';
    try { loginWithTelegram(); }
    catch {
      forgetStudyLogin();
      message.textContent = 'Η σύνδεση με Telegram δεν ολοκληρώθηκε. Δοκίμασε ξανά αργότερα.';
      telegramLogin.disabled = !cloudFeatures.telegramLogin;
    }
  });
  // The dialog may still display an earlier account after a login in another tab.
  async function requireProfile(profile) {
    const current=await account.get();
    if(!profile?.$id || user!==profile || current.$id!==profile.$id || current.status===false)
      throw new Error('account-changed');
  }
  async function requireTokenProfile(jwt,profile) {
    if(!jwt)throw new Error('account-changed');
    // Check this exact token without the cookie of another tab.
    const response=await fetch(client.config.endpoint+'/account',{
      credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000),
      headers:{'X-Appwrite-Project':client.config.project,'X-Appwrite-JWT':jwt}
    });
    if(!response.ok || (await response.json()).$id!==profile.$id)throw new Error('account-changed');
  }
  async function endSession() {
    try { await account.deleteSession({ sessionId: 'current' }); }
    catch (error) {
      if (error?.code !== 401) throw error;
      // Confirm that the session expired before clearing local state.
      try { await account.get(); }
      catch (check) { if (check?.code === 401) return; throw check; }
      throw error;
    }
  }
  logout.addEventListener('click', async () => {
    if(!user||logout.disabled||remove.disabled)return;
    const profile=user;
    logout.disabled = remove.disabled = true;
    detachSync();
    try {
      try { await requireProfile(profile); await endSession(); }
      catch(error){ if(error?.code!==401)throw error; }
      sessionHint('none'); user = null;
      paint();
    }
    catch { message.textContent = 'Η αποσύνδεση δεν ολοκληρώθηκε. Ανανέωσε τη σελίδα και έλεγξε τον ενεργό λογαριασμό.'; }
    finally { logout.disabled = remove.disabled = false; }
  });

  // Account deletion: the synced copies go first, then the account itself. The worker deletes the user when it
  // holds an Appwrite server key; without one the account is blocked, so it can no longer sign in.
  remove.addEventListener('click', async () => {
    if (!user || remove.disabled || logout.disabled || !confirm('Να διαγραφεί ο λογαριασμός σου; Σβήνονται τα αντίγραφα συγχρονισμού και ο λογαριασμός. Δεν αναιρείται. Η πρόοδος σε αυτή τη συσκευή μένει.')) return;
    const profile=user;
    logout.disabled = remove.disabled = true;
    message.textContent = 'Έλεγχος λογαριασμού…';
    detachSync();
    try {
      const { deleteCloudData } = await import('./cloud-sync.js?app=27.1.112');
      await requireProfile(profile);
      const endpoint = String(window.EkabAIConfig?.workerUrl || '').replace(/\/+$/,'');
      let jwt;
      if(endpoint){
        ({jwt}=await account.createJWT());
        await requireTokenProfile(jwt,profile);
      }
      await requireProfile(profile);
      message.textContent = 'Διαγραφή…';
      await deleteCloudData(profile.$id);
      await requireProfile(profile);
      let deleted = false;
      if(endpoint){
        const r = await fetch(endpoint + '/account/delete', {method:'POST',redirect:'error',headers:{'X-Appwrite-JWT':jwt}});
        const result=await r.json();
        deleted = r.ok && result?.ok===true;
        if(!deleted && !(r.status===503 && result?.error==='unavailable'))throw new Error('unconfirmed');
      }
      if (!deleted) {
        await requireProfile(profile);
        await account.updateStatus();
      }
      sessionHint('none'); user = null; paint();
      message.textContent = deleted ? 'Ο λογαριασμός διαγράφηκε.' : 'Ο λογαριασμός απενεργοποιήθηκε. Η οριστική διαγραφή δεν επιβεβαιώθηκε.';
    } catch { message.textContent = 'Η διαγραφή δεν επιβεβαιώθηκε. Ανανέωσε τη σελίδα και έλεγξε τον ενεργό λογαριασμό.'; }
    finally { logout.disabled = remove.disabled = false; }
  });

  const legacyInput=dialog.querySelector('#restore');
  const resetLabels={eoppep:'ΕΟΠΠΕΠ',saek:'ΣΑΕΚ','seminar:bls':'BLS/AED','seminar:pbls':'PBLS','seminar:ils':'ILS','seminar:phtls':'PHTLS','seminar:als':'ALS',all:'όλων των ενοτήτων'};
  const seminarStores=['ekab.seminar-prep.local.v1','ekab.seminar-exam.v1'];
  const seminarRun=id=>'ekab.seminar.active.erc2025-1.'+id;
  function seminarData(id){
    const records=[];
    for(const key of seminarStores){
      const raw=localStorage.getItem(key);
      if(raw===null)continue;
      const data=JSON.parse(raw);
      if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid-seminar-store');
      if(Object.hasOwn(data,id))records.push({key,data});
    }
    return records;
  }
  function resetSeminar(id){
    // Validate both stores before changing either. An unrelated course must survive.
    const records=seminarData(id);
    localStorage.setItem('ekab.seminar.reset.v1.'+id,crypto.randomUUID());
    for(const {key,data} of records){
      delete data[id];
      if(Object.keys(data).length)localStorage.setItem(key,JSON.stringify(data));
      else localStorage.removeItem(key);
    }
    sessionStorage.removeItem(seminarRun(id));
    const shortcut='ekab.practice.seminar.v1';
    try{if(JSON.parse(sessionStorage.getItem(shortcut))?.id===id)sessionStorage.removeItem(shortcut)}catch{/* Optional navigation. */}
  }
  function scopedKeys(scope){
    if(scope==='all'){
      // Everything the app stores, except the account/login, the theme and text settings and consent. Personal PDFs live in IndexedDB and stay.
      const keep=new Set(['ekab.theme.v1','ekab.text.v1','ekab.account.session-hint','ekab.sync.owner.v1','ekab.sync.device.v1','ekab.analytics.consent']);
      const all=[];
      for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&/^(ekab[.:_-]|oaa\.)/.test(k)&&!keep.has(k)&&!k.startsWith('ekab-cloud-sync'))all.push(k)}
      return all;
    }
    if(scope.startsWith('seminar:')){
      const id=scope.slice(8);
      return seminarData(id).length||sessionStorage.getItem(seminarRun(id))?[scope]:[];
    }
    const result=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      const eoppep=k==='ekab-eoppep-official-v15';
      const saek=k.startsWith('ekab.saek.read.v1.')||k.startsWith('ekab.saek.practice.v1.')||k==='ekab.saek.exams.v1';
      if((scope==='eoppep'&&eoppep)||(scope==='saek'&&saek))result.push(k);
    }
    return result;
  }
  dialog.querySelectorAll('[data-reset-scope]').forEach(button=>button.addEventListener('click',async()=>{
    const scope=button.dataset.resetScope,label=resetLabels[scope];
    if(!label)return;
    const notice=dialog.querySelector('[data-reset-notice]');
    let keys,placement=null;
    try{
      keys=scopedKeys(scope);
      if(scope==='saek'||scope==='eoppep'){
        const {STORAGE_KEY,CONTEXT_KEY,withoutAssessment}=await import('./services/study-plan/placement.mjs?v=2');
        const raw=localStorage.getItem(STORAGE_KEY);
        const next=withoutAssessment(raw,scope,localStorage.getItem(CONTEXT_KEY));
        if(next!==raw)placement={key:STORAGE_KEY,raw,next};
      }
    }catch{notice.textContent='Αδυναμία ανάγνωσης της προόδου. Δεν έγινε μηδενισμός.';return}
    if(!keys.length&&!placement){notice.textContent='Δεν βρέθηκε αποθηκευμένη πρόοδος για '+label+'.';return}
    const detail=placement?' Περιλαμβάνεται η αρχική αξιολόγηση αυτής της διαδρομής.':scope.startsWith('seminar:')?' Μαζί διαγράφονται το τοπικό ιστορικό εξετάσεων και η ενεργή προσπάθεια.':'';
    if(!confirm(scope==='all'?'1/2 — Να διαγραφούν ΟΛΑ τα δεδομένα μελέτης: πρόοδος, ιστορικό, σερί, σημειώσεις, εξετάσεις; Μένουν μόνο ο λογαριασμός, τα προσωπικά PDF και οι ρυθμίσεις εμφάνισης.':'1/2 — Να μηδενιστεί η πρόοδος '+label+';'+detail+' Τα προσωπικά PDF διατηρούνται.'))return;
    if(!confirm('2/2 — ΟΡΙΣΤΙΚΗ ΕΠΙΒΕΒΑΙΩΣΗ: Θα διαγραφεί η αποθηκευμένη πρόοδος '+label+'. Έχεις κρατήσει αντίγραφο ασφαλείας;'))return;
    button.disabled=true;
    try{
      if(placement){
        if(localStorage.getItem(placement.key)!==placement.raw)throw new Error('Assessment changed');
        if(placement.next===null)localStorage.removeItem(placement.key);
        else localStorage.setItem(placement.key,placement.next);
      }
      for(const key of keys){
        if(key.startsWith('seminar:'))resetSeminar(key.slice(8));
        else localStorage.removeItem(key);
      }
      window.dispatchEvent(new Event('ekab:progress-changed'));
      if(scope==='all')changeStudyContext();
      await window.EkabProgress?.checkpoint?.();
      notice.textContent='Ο μηδενισμός ολοκληρώθηκε. Ενημέρωση σελίδας…';
      location.reload();
    }catch{notice.textContent='Ο μηδενισμός δεν ολοκληρώθηκε. Έλεγξε την πρόοδό σου πριν δοκιμάσεις ξανά.';button.disabled=false}
  }));
  legacyInput.addEventListener('change',async event=>{
    const file=event.target.files?.[0];
    if(!file)return;
    const notice=dialog.querySelector('#restoreNotice');
    notice.textContent='';
    if(file.size>2000000){
      notice.textContent='Το αρχείο είναι πολύ μεγάλο. Επίλεξε παλιό αντίγραφο ΕΟΠΠΕΠ έως 2 MB.';
      event.target.value='';
      return;
    }
    legacyInput.disabled=true;
    let importNotice='Δεν διαβάστηκε το αρχείο. Επίλεξε παλιό αντίγραφο προόδου ΕΟΠΠΕΠ.';
    try{
      const data=JSON.parse(await file.text());
      importNotice='Δεν φορτώθηκε η τράπεζα ΕΟΠΠΕΠ. Έλεγξε τη σύνδεση και δοκίμασε ξανά.';
      const {legacyProgress}=await import('./app/account/eoppep-import.mjs');
      const bank=await fetch(new URL('official_questions.json',EKAB_ACCOUNT_BASE).href);
      if(!bank.ok){notice.textContent=importNotice;return}
      const clean=legacyProgress(data,await bank.json());
      if(!clean){
        notice.textContent='Το αντίγραφο δεν περιέχει έγκυρη πρόοδο ΕΟΠΠΕΠ. Η πρόοδός σου έμεινε όπως ήταν.';
        return;
      }
      const key='ekab-eoppep-official-v15';
      const previous=localStorage.getItem(key);
      const warning=previous?' Θα αντικατασταθούν και οι τωρινές σημειώσεις και απαντήσεις ΕΟΠΠΕΠ. Αν έχεις συγχρονισμό, η αλλαγή μπορεί να περάσει και σε άλλες συσκευές. Για να κρατήσεις αντίγραφο, πάτησε Ακύρωση και μετά «Λήψη αντιγράφου προόδου».':'';
      if(!confirm('Βρέθηκαν καταγραφές για '+Object.keys(clean).length+' ερωτήσεις.'+warning+' Να γίνει επαναφορά;'))return;
      if(localStorage.getItem(key)!==previous){
        notice.textContent='Η πρόοδος άλλαξε όσο ήταν ανοιχτό το μήνυμα. Έλεγξέ την και δοκίμασε ξανά.';
        return;
      }
      importNotice='Δεν αποθηκεύτηκε το αντίγραφο. Έλεγξε τον διαθέσιμο χώρο στη συσκευή.';
      localStorage.setItem(key,JSON.stringify(clean));
      importNotice='Η πρόοδος αποθηκεύτηκε σε αυτή τη συσκευή. Η ενημέρωση του αντιγράφου δεν επιβεβαιώθηκε. Ανανέωσε τη σελίδα.';
      await window.EkabProgress?.flush();
      location.reload();
    }catch{notice.textContent=importNotice}
    finally{legacyInput.disabled=false;event.target.value=''}
  });
  paint();
  // No session request until the provider is configured; never create guest users.
  if (cloudFeatures.googleLogin && navigator.onLine !== false) {
    const params = new URL(location.href).searchParams;
    if (params.has('login')) {
      const clean = new URL(location.href);
      clean.searchParams.delete('login');
      history.replaceState(null, '', clean.href);
    }
    if (params.has('login') || sessionHint() !== 'none') account.get().then(value => {
      if(params.get('login')==='success'&&sessionHint()==='yes')changeStudyContext();
      sessionHint('yes');
      user = value; paint(); void refreshContacts();
      if (params.get('login') === 'success') dialog.showModal();
    }).catch(error => {
      if (error?.code === 401) sessionHint('none');
      if (params.get('login') === 'success') {
        message.textContent = 'Η συνεδρία σύνδεσης δεν επιβεβαιώθηκε. Δοκίμασε ξανά τη σύνδεση Google.';
        dialog.showModal();
      }
    });
    if (params.get('login') === 'failed') {
      message.textContent = 'Η σύνδεση Google ακυρώθηκε ή απέτυχε. Η τοπική σου πρόοδος δεν επηρεάστηκε.';
      dialog.showModal();
    }
  }
  document.querySelectorAll('.file-select input[type="file"]').forEach(input => {
    input.addEventListener('change', () => {
      input.closest('.file-select').querySelector('[data-file-label]').textContent = input.files?.[0]?.name || 'Δεν έχει επιλεγεί αρχείο';
    });
  });
}
