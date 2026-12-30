/**
 * R4-50: all material opens without an account. After the FIRST completed chapter, one small note offers to keep
 * the progress on another device. It appears once (key ekab.keep-progress.v1) and never blocks reading.
 */
import { rememberStudyLogin } from '../account/certificate-return.mjs?v=4';

const SEEN = 'ekab.keep-progress.v1';
const READ = /^ekab\.saek\.read\.v1\.\d\d\.\d+$/;
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const readCount = () => { let n = 0; try { for (let i = 0; i < localStorage.length; i++) if (READ.test(localStorage.key(i)) && localStorage.getItem(localStorage.key(i)) === '1') n++; } catch { /* ignore */ } return n; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const PENDING = 'ekab.keep-progress.pending.v1';
function pending() {
  try { return sessionStorage.getItem(PENDING) === '1'; } catch { return false; }
}
function forget() {
  clearTimeout(timer);
  timer = undefined;
  waiting = false;
  try { sessionStorage.removeItem(PENDING); } catch { /* optional storage */ }
}
const signedIn = () => get('ekab.account.session-hint') === 'yes';
const busy = () => document.hidden || document.querySelector?.('dialog[open], .b-offline-note');
let waiting = pending();
let timer, dismiss;
let finished = false;
let previousCount = readCount();

// Scope the return to this reminder's dialog. Closing it must not redirect
// an unrelated login, and merely opening it must not write a destination.
function rememberLessonOnLogin(dialog) {
  function choose(event) {
    const button = event.target.closest('[data-google-login], [data-telegram-login]');
    if (!button || button.disabled) return;
    const provider = button.hasAttribute('data-google-login') ? 'google' : 'telegram';
    const course = /\/saek-course-(\d\d)\.html$/.exec(location.pathname);
    const lesson = document.querySelector('details.reader-fold[open][id^="lesson-"]');
    if (course && lesson) rememberStudyLogin(provider, 'saek-' + course[1] + '-' + lesson.id.slice(7));
    else if (location.pathname.endsWith('/saek.html')) rememberStudyLogin(provider, 'saek');
  }
  dialog.addEventListener('click', choose, true);
  dialog.addEventListener('close', () => dialog.removeEventListener('click', choose, true), {once:true});
}

function show() {
  timer = undefined;
  if (!waiting || busy()) return;
  forget();
  if (signedIn() || get(SEEN) === '1' || readCount() !== 1 || document.getElementById('keep-progress')) return;
  const link = el('link'); link.rel = 'stylesheet'; link.href = new URL('../../styles/keep-progress.css?v=4', import.meta.url).href; document.head.append(link);
  const box = el('section', 'kp'); box.id = 'keep-progress';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'kp-t');
  const title = el('h2', 'kp-title', 'Κράτα την πρόοδό σου και σε άλλη συσκευή'); title.id = 'kp-t';
  const text = el('p', 'kp-text', 'Ολοκλήρωσες το πρώτο σου κεφάλαιο. Μπορείς να συνεχίσεις και χωρίς σύνδεση.');
  const later = el('button', 'kp-later', 'Όχι τώρα'); later.type = 'button';
  const go = el('button', 'kp-go', 'Σύνδεση'); go.type = 'button';
  const row = el('div', 'kp-row'); row.append(later, go);
  box.append(title, text, row);
  const previous = document.activeElement;
  function returnFocus() {
    if (!previous?.isConnected || previous === document.body) return;
    previous.focus({preventScroll:true});
    // A chapter can expand while the learner is using the reminder.
    // Keep keyboard focus visible, including above the mobile navigation.
    requestAnimationFrame(() => {
      if (document.activeElement !== previous || busy()) return;
      const rect = previous.getBoundingClientRect();
      const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (!previous.contains(target)) previous.scrollIntoView({block:'center', behavior:'instant'});
    });
  }
  const close = () => {
    dismiss = undefined;
    finished = true;
    const restore = box.contains(document.activeElement);
    box.remove();
    document.removeEventListener('keydown', onKey);
    if (restore) returnFocus();
  };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close(); };
  later.addEventListener('click', close);
  go.setAttribute('aria-haspopup','dialog');
  go.addEventListener('click', async () => {
    if (go.hasAttribute('aria-busy')) return;
    go.setAttribute('aria-busy','true');
    try {
      // The account bundle loads independently. A slow connection must not
      // discard the prompt or open a dialog after the learner chose Later.
      if (!document.getElementById('accountDialog')) {
        const account = await (window.EkabUpdates?.loadAccount?.() ?? import('../../account-ui.js?app=20261230-2'));
        if (!box.isConnected) return;
        account.initAccountUI();
      }
      if (!box.isConnected || busy()) return;
      const trigger = document.querySelector('[data-account-open]');
      if (!trigger || trigger.disabled) throw new Error('account unavailable');
      returnFocus();
      trigger.click();
      const dialog = document.getElementById('accountDialog');
      if (!dialog?.open) throw new Error('account unavailable');
      rememberLessonOnLogin(dialog);
      close();
    } catch {
      if (!box.isConnected) return;
      text.setAttribute('role','status');
      text.textContent = 'Η σύνδεση δεν άνοιξε. Η πρόοδός σου μένει εδώ. Δοκίμασε ξανά αργότερα.';
    } finally { go.removeAttribute('aria-busy'); }
  });
  document.addEventListener('keydown', onKey);
  document.body.append(box);
  dismiss = close;
  try { localStorage.setItem(SEEN, '1'); } catch { /* optional storage */ }
}

// Only a local completion can start a reminder. Storage and account events
// in another tab can cancel one, but must never trigger one by themselves.
function check(event) {
  if (finished) return;
  const count = readCount();
  const first = event?.type === 'ekab:progress-changed' && previousCount === 0 && count === 1;
  previousCount = count;
  if (count !== 1 || signedIn() || event?.type === 'ekab:study-context') {
    forget();
    dismiss?.();
    return;
  }
  if (dismiss) return;
  if (get(SEEN) === '1') { finished = true; return forget(); }
  if (first) waiting = true;
  if (waiting && timer === undefined && !busy()) timer = setTimeout(show, 600);
}
if (waiting || get(SEEN) !== '1') {
  for (const type of ['ekab:progress-changed','ekab:study-context','ekab:cloud-applied','ekab:offline-note-closed','pageshow']) {
    window.addEventListener(type, check);
  }
  window.addEventListener('storage', event => {
    if (!event.key || READ.test(event.key) || [SEEN,'ekab.account.session-hint','ekab.gs.context.v1'].includes(event.key)) check(event);
  });
  document.addEventListener('visibilitychange', check);
  document.addEventListener('close', check, true);
  if (waiting) check();
}
