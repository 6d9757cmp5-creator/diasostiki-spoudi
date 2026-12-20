/**
 * R4-66: after a phone call or switching apps the browser may reload the page. Keep the place in the page
 * (scroll position and the open chapter) and put the reader back there, once, on a reload or a return with «Πίσω».
 * Only the place is stored, per page, for 12 hours (`ekab.place.v1`); nothing leaves the device.
 */
const KEY = 'ekab.place.v1';
const MAX_AGE = 12 * 36e5;
const page = location.pathname.split('/').pop() || 'index.html';
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };

function remember() {
  const open = document.querySelector('details[id^="lesson-"][open]');
  const all = read();
  all[page] = { y: Math.round(scrollY), lesson: open?.id || '', at: Date.now() };
  for (const k of Object.keys(all)) if (Date.now() - all[k].at > MAX_AGE) delete all[k];
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* optional */ }
}

export function watchPlace() {
  const navType = performance.getEntriesByType?.('navigation')?.[0]?.type;
  const saved = read()[page];
  if (saved && !location.hash && (navType === 'reload' || navType === 'back_forward') && Date.now() - saved.at < MAX_AGE) {
    const go = () => {
      if (saved.lesson) { const d = document.getElementById(saved.lesson); if (d && d.tagName === 'DETAILS') d.open = true; }
      scrollTo({ top: saved.y, behavior: 'instant' });
    };
    [300, 900, 2000].forEach((ms) => setTimeout(go, ms));
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') remember(); });
  addEventListener('pagehide', remember);
}
