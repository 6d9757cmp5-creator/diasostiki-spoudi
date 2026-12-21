/**
 * R4-24: on a weak device the app turns itself light: less motion, a picture instead of 3D. It tells the user once,
 * and the user can change it any time in «Αα» → «Κίνηση». Reads only what the browser says about the device;
 * the choice stays on this device (key ekab.motion.v1: «lite», «full», or empty for automatic).
 */
const KEY = 'ekab.motion.v1';
const SEEN = 'ekab.motion.told.v1';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* storage may be blocked */ } };

export function isWeakDevice(nav = globalThis.navigator || {}) {
  const net = nav.connection || {};
  return (nav.deviceMemory > 0 && nav.deviceMemory <= 2) || (nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 2)
    || net.saveData === true || /^(slow-2g|2g)$/.test(net.effectiveType || '');
}
export const motionChoice = () => (['lite', 'full'].includes(get(KEY)) ? get(KEY) : 'auto');
export const liteOn = () => (motionChoice() === 'lite') || (motionChoice() === 'auto' && isWeakDevice());

export function setMotion(choice) { set(KEY, choice === 'auto' ? '' : choice); applyLite(); }

export function applyLite() {
  const on = liteOn();
  document.documentElement.toggleAttribute('data-lite', on);
  return on;
}

// A short note, shown once, when the app lightened itself because of the device.
export function watchLite() {
  if (!applyLite() || motionChoice() !== 'auto' || get(SEEN)) return;
  set(SEEN, '1');
  const note = Object.assign(document.createElement('div'), { className: 'b-lite-note', role: 'status' });
  note.append('Η εφαρμογή απλοποιήθηκε για να τρέχει πιο ομαλά στη συσκευή σου. Αλλάζεις τη ρύθμιση από το «Αα» → «Κίνηση». ');
  const ok = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Εντάξει' });
  ok.addEventListener('click', () => note.remove());
  note.append(ok);
  document.body.append(note);
  setTimeout(() => note.remove(), 12000);
}
