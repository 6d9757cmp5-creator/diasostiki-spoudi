/**
 * R4-66: after a phone call or switching apps the browser may reload the page. Keep the place in the page
 * (scroll position and the open chapter) and put the reader back there, once, on a reload or a return with «Πίσω».
 * Only the place and reading layout are stored, per page, for 12 hours (`ekab.place.v1`); nothing leaves the device.
 */
const KEY = 'ekab.place.v1';
const MAX_AGE = 12 * 36e5;
const page = location.pathname.split('/').pop() || 'index.html';
function read(storage) {
  try {
    const data = JSON.parse(window[storage].getItem(KEY) || '{}');
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { /* Reading also works when storage is disabled. */ }
  return {};
}
const areas = ['sessionStorage', 'localStorage'];
const blocks = '.reader-paragraph,.ls-acs-core,.ls-acs-case,.ls-concept,.lesson-sos,.lesson-more,.reader-actions';

let restoring = false;
function remember() {
  if (restoring) return;
  const target = document.getElementById(location.hash.slice(1));
  const open = target?.matches('details.reader-fold[open]') ? target : document.querySelector('details[id^="lesson-"][open]');
  const place = { y: Math.round(scrollY), lesson: open?.id || '', at: Date.now() };
  if (open) {
    place.mode = open.querySelector('.ls-layout')?.value;
    place.more = !!open.querySelector('.lesson-more[open]');
    const nodes = [...open.querySelectorAll(blocks)];
    const index = nodes.findIndex(node => {
      const box = node.getBoundingClientRect();
      return box.height > 0 && box.bottom > 72 && box.top < innerHeight;
    });
    if (index >= 0) {
      place.index = index;
      place.top = Math.round(nodes[index].getBoundingClientRect().top);
    }
  }
  for (const storage of areas) {
    const all = read(storage);
    all[page] = place;
    for (const k of Object.keys(all)) if (!Number.isFinite(all[k]?.at) || Date.now() - all[k].at > MAX_AGE) delete all[k];
    try { window[storage].setItem(KEY, JSON.stringify(all)); } catch { /* optional */ }
  }
}

function restore(saved, returningToParagraph) {
  const controller = new AbortController();
  restoring = true;
  const stop = () => {
    restoring = false;
    controller.abort();
  };
  addEventListener('pagehide', () => controller.abort(), { once: true, signal: controller.signal });
  addEventListener('pageshow', event => { if (event.persisted) restoring = false; });
  for (const type of ['wheel','touchstart','pointerdown','keydown','hashchange']) {
    addEventListener(type, stop, { passive: true, capture: true, signal: controller.signal });
  }
  const go = () => {
    if (controller.signal.aborted) return;
    const lesson = saved.lesson && document.getElementById(saved.lesson);
    let y = saved.y;
    if (lesson?.tagName === 'DETAILS' && lesson.matches('.reader-fold')) {
      lesson.open = true;
      const menu = lesson.querySelector('.ls-layout');
      if (menu && menu.value !== saved.mode && ['inline','wide','text'].includes(saved.mode)) {
        menu.value = saved.mode;
        menu.dispatchEvent(new Event('change'));
      }
      const more = lesson.querySelector('.lesson-more');
      if (more && saved.more === true) more.open = true;
      const anchor = Number.isInteger(saved.index) && lesson.querySelectorAll(blocks)[saved.index];
      if (anchor && anchor.offsetHeight && Number.isFinite(saved.top)) y = scrollY + anchor.getBoundingClientRect().top - saved.top;
    }
    // A tool return restores the reading passage. Its link may be several screens below it.
    if (!returningToParagraph) scrollTo({ top: y, behavior: 'instant' });
    restoring = false;
  };
  for (const ms of [300, 900, 2000, 3200]) setTimeout(() => {
    go();
    if (ms === 3200) stop();
  }, ms);
}

export function watchPlace(returningToParagraph = false) {
  // These lists restore the selected result after their asynchronous search finishes.
  if(page==='library.html'||page==='urgent.html')return;
  const navType = performance.getEntriesByType?.('navigation')?.[0]?.type;
  const saved = read('sessionStorage')[page] || read('localStorage')[page];
  // The return chip and explicit links are new navigations and own their target.
  const resume = (navType === 'reload' || navType === 'back_forward') &&
    (!location.hash || (saved?.lesson && location.hash === '#' + saved.lesson));
  if (resume && Number.isFinite(saved?.y) && Date.now() - saved.at < MAX_AGE) restore(saved, returningToParagraph);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') remember(); });
  addEventListener('pagehide', remember);
}
