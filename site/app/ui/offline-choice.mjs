/**
 * R4-23: the app works mainly with internet. The user chooses, once, whether to also keep the whole study material on
 * the device for use without internet. The question says how much space it takes and how much is free, and warns on a
 * weak device. Nothing is downloaded before the user says yes. The same choice lives in «Αα» → «Χωρίς ίντερνετ».
 * The download itself is done by the service worker (message EKAB_DOWNLOAD_ALL); this file only asks and shows progress.
 */
import { isWeakDevice } from './lite-mode.mjs';

// Size of the whole material, rounded. Keep it near the real size of the offline list in the service worker.
export const OFFLINE_MB = 75;
const KEY = 'ekab.offline.v1';
const VISITS = 'ekab.offline.visits.v1';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage may be blocked */ } };

const supported = () => 'serviceWorker' in navigator && 'caches' in globalThis && globalThis.isSecureContext;

async function worker() {
  const reg = await navigator.serviceWorker.ready;
  return reg.active;
}

// Ask the worker how many files of the offline list are already on the device.
export async function offlineStatus() {
  const sw = await worker();
  if (!sw) return { have: 0, total: 0 };
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => resolve(e.data || { have: 0, total: 0 });
    sw.postMessage({ type: 'EKAB_OFFLINE_STATUS' }, [ch.port2]);
    setTimeout(() => resolve({ have: 0, total: 0 }), 4000);
  });
}

export async function freeSpaceMb() {
  try {
    const { quota, usage } = await navigator.storage.estimate();
    return quota ? Math.max(0, Math.round((quota - (usage || 0)) / 1048576)) : null;
  } catch { return null; }
}

export const sizeText = (free) => {
  const lines = [`Η πλήρης ύλη πιάνει περίπου ${OFFLINE_MB} MB στη συσκευή σου.`];
  if (free != null) lines.push(`Ελεύθερος χώρος: ${free >= 1024 ? (free / 1024).toFixed(1) + ' GB' : free + ' MB'}.`);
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
    ch.port1.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'progress') onProgress?.(Math.round((d.done / Math.max(1, d.total)) * 100));
      if (d.type === 'done') { set(KEY, 'all'); resolve(d); }
      if (d.type === 'error') reject(new Error('download failed'));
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
  if (document.querySelector('.b-consent')) return; // ask next time, after the consent bar is gone
  const free = await freeSpaceMb();
  const note = el('div', { className: 'b-offline-note', role: 'dialog' });
  note.setAttribute('aria-label', 'Χρήση χωρίς ίντερνετ');
  const msg = el('p', {}, 'Θέλεις να έχεις την ύλη και χωρίς ίντερνετ; ', sizeText(free));
  const go = el('button', { type: 'button', className: 'go' });
  startButtonLabel(go);
  const no = el('button', { type: 'button', className: 'no', textContent: 'Όχι τώρα' });
  no.addEventListener('click', () => { set(KEY, 'no'); note.remove(); });
  go.addEventListener('click', async () => {
    go.disabled = true; no.disabled = true; startButtonLabel(go, 0);
    try {
      await downloadAll((p) => startButtonLabel(go, p));
      msg.textContent = 'Έτοιμο. Η ύλη είναι πλέον και στη συσκευή σου.';
      go.remove(); no.textContent = 'Εντάξει'; no.disabled = false;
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
  const info = el('small', { className: 'b-offline-info' });
  const group = el('div', { className: 'b-aa-group b-offline-row', role: 'group' }, el('span', {}, 'Χωρίς ίντερνετ'), btn, info);
  group.setAttribute('aria-label', 'Χωρίς ίντερνετ');
  panel.append(group);
  const refresh = async () => {
    const st = await offlineStatus();
    if (st.total && st.have >= st.total) { btn.hidden = true; info.textContent = 'Η ύλη είναι στη συσκευή σου.'; return; }
    info.textContent = sizeText(await freeSpaceMb());
  };
  btn.addEventListener('click', async () => {
    btn.disabled = true; startButtonLabel(btn, 0);
    try { await downloadAll((p) => startButtonLabel(btn, p)); } catch { info.textContent = 'Το κατέβασμα δεν ολοκληρώθηκε. Δοκίμασε ξανά.'; }
    btn.disabled = false; btn.textContent = 'Κατέβασμα ύλης'; refresh().catch(() => {});
  });
  refresh().catch(() => {});
}
