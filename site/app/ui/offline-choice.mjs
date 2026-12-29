/**
 * R4-23: the app works mainly with internet. The user chooses, once, whether to also keep the whole study material on
 * the device for use without internet. The question says how much space it takes and how much is free, and warns on a
 * weak device. Nothing is downloaded before the user says yes. The same choice lives in «Αα» → «Χωρίς ίντερνετ».
 * The download itself is done by the service worker (message EKAB_DOWNLOAD_ALL); this file only asks and shows progress.
 */
import { isWeakDevice } from './lite-mode.mjs';

// Size of the whole material, rounded. Keep it near the real size of the offline list in the service worker.
export const OFFLINE_MB = 102;
const KEY = 'ekab.offline.v1';
const VISITS = 'ekab.offline.visits.v1';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage may be blocked */ } };

const supported = () => 'serviceWorker' in navigator && 'caches' in globalThis && globalThis.isSecureContext;

async function worker() {
  let timer;
  try {
    const limit = new Promise(resolve => { timer = setTimeout(() => resolve(null), 8000); });
    const registration = await Promise.race([navigator.serviceWorker.ready, limit]);
    return registration?.active;
  } finally { clearTimeout(timer); }
}

// Ask the worker how many files of the offline list are already on the device.
export async function offlineStatus() {
  const sw = await worker();
  if (!sw) return { have: 0, total: 0 };
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    const timer = setTimeout(() => { ch.port1.close(); resolve({ have: 0, total: 0 }); }, 6000);
    ch.port1.onmessage = (e) => {
      clearTimeout(timer);
      ch.port1.close();
      resolve(e.data || { have: 0, total: 0 });
    };
    sw.postMessage({ type: 'EKAB_OFFLINE_STATUS' }, [ch.port2]);
  });
}

export async function freeSpaceMb(storage) {
  let timer;
  try {
    const limit = new Promise(resolve => { timer = setTimeout(() => resolve({}), 3000); });
    const { quota, usage } = await Promise.race([(storage ?? navigator.storage).estimate(), limit]);
    if (!Number.isFinite(quota) || !Number.isFinite(usage) || quota < 0 || usage < 0) return null;
    return Math.max(0, Math.floor((quota - usage) / 1e6));
  } catch { return null; } finally { clearTimeout(timer); }
}

export const sizeText = (free) => {
  const lines = [`Η πλήρης ύλη πιάνει περίπου ${OFFLINE_MB} MB στη συσκευή σου.`];
  if (free != null) lines.push(`Διαθέσιμος χώρος στον browser: ${free >= 1000 ? (free / 1000).toFixed(1).replace('.', ',') + ' GB' : free + ' MB'}.`);
  else lines.push('Η εκτίμηση ελεύθερου χώρου δεν είναι διαθέσιμη.');
  if (free != null && free < OFFLINE_MB * 3) lines.push('Ο χώρος είναι λίγος· καλύτερα να μην το κάνεις τώρα.');
  if (isWeakDevice()) lines.push('Η συσκευή σου φαίνεται αδύναμη· το κατέβασμα μπορεί να την επιβραδύνει.');
  return lines.join(' ');
};

// Starts the download and reports progress as a percentage; resolves when it is done or fails.
export async function downloadAll(onProgress) {
  const sw = await worker();
  if (!sw) throw new Error('no worker');
  return new Promise((resolve, reject) => {
    const ch = new MessageChannel();
    let timer;
    function close() { clearTimeout(timer); ch.port1.close(); }
    function fail() { close(); reject(new Error('download incomplete')); }
    function waitForUpdate() {
      clearTimeout(timer);
      timer = setTimeout(fail, 90000);
    }
    waitForUpdate();
    ch.port1.onmessage = async (e) => {
      const d = e.data || {};
      if (d.type === 'progress') {
        waitForUpdate();
        onProgress?.(Math.min(99, Math.round(d.done / Math.max(1, d.total) * 100)));
      } else if (d.type === 'done') {
        close();
        // An older worker can still be active while the page is updating.
        try {
          const check = await offlineStatus();
          if (!check.total || check.have !== check.total) return fail();
          set(KEY, 'all');
          onProgress?.(100);
          resolve(check);
        } catch { fail(); }
      } else if (d.type === 'error') fail();
    };
    sw.postMessage({ type: 'EKAB_DOWNLOAD_ALL' }, [ch.port2]);
  });
}

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

function startButtonLabel(btn, pct) { btn.textContent = pct == null ? 'Κατέβασμα' : `Κατεβαίνει… ${pct}%`; }

// One-time question, from the second visit on, so it never fights with the first-visit notices.
export async function watchOffline() {
  if (!supported() || get(KEY)) return;
  const n = (Number.parseInt(get(VISITS) || '0', 10) || 0) + 1;
  set(VISITS, String(n));
  if (n < 2) return;
  const st = await offlineStatus();
  if (st.total && st.have >= st.total) { set(KEY, 'all'); return; }
  const free = await freeSpaceMb();
  // Another prompt can open while storage or the worker is responding.
  if (get(KEY) || document.querySelector('.b-consent, #keep-progress, .b-offline-note, dialog[open]')) return;
  const note = el('div', { className: 'b-offline-note', role: 'dialog' });
  note.setAttribute('aria-label', 'Χρήση χωρίς ίντερνετ');
  const msg = el('p', {}, 'Θέλεις να έχεις την ύλη και χωρίς ίντερνετ; ', sizeText(free));
  const go = el('button', { type: 'button', className: 'go' });
  startButtonLabel(go);
  const no = el('button', { type: 'button', className: 'no', textContent: 'Όχι τώρα' });
  const closeNote = () => {
    note.remove();
    window.dispatchEvent(new Event('ekab:offline-note-closed'));
  };
  no.onclick = () => { set(KEY, 'no'); closeNote(); };
  go.addEventListener('click', async () => {
    go.disabled = true; no.disabled = true; startButtonLabel(go, 0);
    try {
      await downloadAll((p) => startButtonLabel(go, p));
      msg.textContent = 'Έτοιμο. Η ύλη είναι πλέον και στη συσκευή σου.';
      go.remove(); no.textContent = 'Εντάξει'; no.disabled = false;
      no.onclick = closeNote;
    } catch {
      msg.textContent = 'Το κατέβασμα δεν ολοκληρώθηκε. Δοκίμασε ξανά από το «Αα» → «Χωρίς ίντερνετ».';
      go.remove(); no.textContent = 'Εντάξει'; no.disabled = false;
    }
  });
  note.append(msg, el('div', { className: 'row' }, go, no));
  document.body.append(note);
}

// The same choice in the «Αα» panel, for users who said «Όχι τώρα» or want it later.
export function mountOfflineRow(panel) {
  if (!supported()) return;
  const btn = el('button', { type: 'button', textContent: 'Κατέβασμα ύλης' });
  btn.disabled = true;
  const info = el('small', { className: 'b-offline-info', role: 'status', textContent: 'Έλεγχος διαθέσιμου χώρου…' });
  const group = el('div', { className: 'b-aa-group b-offline-row', role: 'group' }, el('span', {}, 'Χωρίς ίντερνετ'), btn, info);
  group.setAttribute('aria-label', 'Χωρίς ίντερνετ');
  panel.append(group);
  const refresh = async () => {
    const [st, free] = await Promise.all([offlineStatus().catch(() => null), freeSpaceMb()]);
    if (st?.total && st.have >= st.total) { btn.remove(); info.textContent = 'Η ύλη είναι στη συσκευή σου.'; return; }
    info.textContent = sizeText(free);
    btn.disabled = false;
  };
  btn.addEventListener('click', async () => {
    btn.disabled = true; startButtonLabel(btn, 0);
    try {
      await downloadAll((p) => startButtonLabel(btn, p));
      btn.remove();
      info.textContent = 'Η ύλη είναι στη συσκευή σου.';
    } catch {
      info.textContent = 'Το κατέβασμα δεν ολοκληρώθηκε. Δοκίμασε ξανά για τα αρχεία που λείπουν. ' + sizeText(await freeSpaceMb());
    } finally { btn.disabled = false; btn.textContent = 'Κατέβασμα ύλης'; }
  });
  refresh().catch(() => {});
}
