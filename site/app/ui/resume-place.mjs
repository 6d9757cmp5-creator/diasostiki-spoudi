/**
 * R4-66: after a phone call or switching apps the browser may reload the page. Keep the place in the page
 * (scroll position and the open chapter) and put the reader back there, once, on a reload or a return with «Πίσω».
 * Only the place and reading layout are stored, per page, for 12 hours (`ekab.place.v1`); nothing leaves the device.
 */
const KEY = 'ekab.place.v1';
const MAX_AGE = 12 * 36e5;
const page = location.pathname.split('/').pop() || 'index.html';
const course = /^saek-course-\d{2}\.html$/.test(page);
function context() {
  try { return window.localStorage.getItem('ekab.gs.context.v1'); } catch { return null; }
}
const initialContext = course ? context() : null;
function chapterKey(hash) {
  return course && /^#lesson-\d{1,3}$/.test(hash) ? page + hash : '';
}
function read(storage) {
  try {
    const data = JSON.parse(window[storage].getItem(KEY) || '{}');
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { /* Reading also works when storage is disabled. */ }
  return {};
}
const areas = ['sessionStorage', 'localStorage'];
const blocks = '.reader-paragraph,.ls-acs-core,.ls-acs-case,.ls-concept,.lesson-sos,.lesson-more,.reader-actions';

// An expanded explanation can be several screens taller after a rotation.
// Keep the original block as fallback for old records and changed lessons.
const passages = 'h3,p,li';
const mainText = '.ls-acs-core > h3,.ls-acs-core > p,.ls-acs-case > h3,.ls-acs-case > blockquote,.ls-acs-case > p,.ls-acs-case > details p';
function rememberPassage(place, more, selector = passages) {
  const nodes = [...more.querySelectorAll(selector)];
  let nearest = Infinity;
  for (const [index, node] of nodes.entries()) {
    const rect = node.getBoundingClientRect();
    if (!rect.height || rect.bottom <= 80 || rect.top >= innerHeight - 60) continue;
    const distance = Math.abs(rect.top - 100);
    if (distance >= nearest) continue;
    nearest = distance;
    place.passage = index;
    place.passageTop = Math.round(rect.top);
    place.passageCount = nodes.length;
  }
}

function passageOffset(saved, more, selector = passages) {
  if (!more?.open || !Number.isInteger(saved.passage) || saved.passage < 0 ||
      !Number.isFinite(saved.passageTop)) return null;
  let nodes = more.querySelectorAll(selector);
  // A chapter may have gained a single worked example since the last visit.
  // Map the previous index only when that exact insertion explains the change.
  if (selector === passages && nodes.length === saved.passageCount + 3) {
    const start = [...nodes].findIndex(node => node.matches?.('h3[data-study-example]'));
    if (start >= 0 && nodes[start + 1]?.matches?.('p[data-example-part="1"]') &&
        nodes[start + 2]?.matches?.('p[data-example-part="2"]')) {
      nodes = [...nodes];
      nodes.splice(start, 3);
    }
  }
  if (selector === mainText && nodes.length === saved.passageCount + 2) {
    const start = [...nodes].findIndex(node => node.matches?.('p[data-core-part="1"]'));
    if (start >= 0 && nodes[start + 1]?.matches?.('p[data-core-part="2"]')) {
      nodes = [...nodes];
      nodes.splice(start, 2);
    }
  }
  const node = nodes[saved.passage];
  if (nodes.length !== saved.passageCount || !node?.offsetHeight) return null;
  const rect = node.getBoundingClientRect();
  const top = saved.passageTop;
  const visible = top < innerHeight - 60 && top + rect.height > 80;
  return scrollY + rect.top - (visible ? top : 100);
}

let restoring = false;
function remember() {
  if (restoring || (course && initialContext !== context())) return;
  const target = document.getElementById(location.hash.slice(1));
  const open = target?.matches('details.reader-fold[open]') ? target : document.querySelector('details[id^="lesson-"][open]');
  const place = { y: Math.round(scrollY), lesson: open?.id || '', at: Date.now() };
  if (open) {
    place.mode = open.querySelector('.ls-layout')?.value ?? open.dataset.readingLayout;
    const more = open.querySelector('.lesson-more[open]');
    place.more = !!more;
    if (more) rememberPassage(place, more);
    const example = open.querySelector('.ls-acs-case > details');
    if (example?.open) place.caseOpen = true;
    const main = {};
    rememberPassage(main, open, mainText);
    // Keep the text closest to the reading line, even with both sections open.
    if (Number.isFinite(main.passageTop) && main.passageTop < innerHeight / 2 &&
        (!Number.isFinite(place.passageTop) || Math.abs(main.passageTop - 100) < Math.abs(place.passageTop - 100))) {
      place.main = main;
    }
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
  if (course) place.context = initialContext;
  for (const storage of areas) {
    const all = read(storage);
    all[page] = place;
    // Keep chapter history in this tab only. The device fallback remains one place per course.
    const key = chapterKey('#' + place.lesson);
    if (storage === 'sessionStorage' && key) all[key] = place;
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
    // The question reader returns to the selected ECG link after layout, even on a different screen.
    if (page === 'theory.html' && document.documentElement.hasAttribute('data-ecg-return')) {
      stop();
      return;
    }
    const lesson = saved.lesson && document.getElementById(saved.lesson);
    if (page==='farmaka.html' && document.querySelector('#drugResults[data-restored-point]')) {
      restoring=false;
      return;
    }
    let y = saved.y;
    if (lesson?.tagName === 'DETAILS' && lesson.matches('.reader-fold')) {
      lesson.open = true;
      const menu = lesson.querySelector('.ls-layout');
      // The menu is absent below 1200px and may mount after restoration.
      if (['inline','wide','text'].includes(saved.mode)) lesson.dataset.readingLayout = saved.mode;
      if (menu && menu.value !== saved.mode && ['inline','wide','text'].includes(saved.mode)) {
        menu.value = saved.mode;
        menu.dispatchEvent(new Event('change'));
      }
      const more = lesson.querySelector('.lesson-more');
      if (more && saved.more === true) more.open = true;
      if (saved.caseOpen === true) {
        const example = lesson.querySelector('.ls-acs-case > details');
        if (example) example.open = true;
      }
      const anchor = Number.isInteger(saved.index) && lesson.querySelectorAll(blocks)[saved.index];
      if (anchor && anchor.offsetHeight && Number.isFinite(saved.top)) y = scrollY + anchor.getBoundingClientRect().top - saved.top;
      if (saved.more === true) y = passageOffset(saved, more) ?? y;
      if (saved.main) y = passageOffset(saved.main, lesson, mainText) ?? y;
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
  // The calendar restores a specific task after the question bank arrives.
  if(page==='study-plan.html'&&history.state?.planVisit)return;
  // These lists restore the selected result after their asynchronous search finishes.
  if(page==='saek-images.html'||page==='saek-videos.html'||page==='search.html'||page==='library.html'||page==='urgent.html'||page==='protocols.html'||page==='algorithms.html'||page==='practical_exam.html')return;
  const navType = performance.getEntriesByType?.('navigation')?.[0]?.type;
  const tab = read('sessionStorage');
  const key = chapterKey(location.hash);
  const saved = [key && tab[key], tab[page], read('localStorage')[page]].find(place =>
    Number.isFinite(place?.y) && Number.isFinite(place.at) && place.at <= Date.now() &&
    Date.now() - place.at < MAX_AGE && (!course || (place.context ?? null) === initialContext) &&
    (!key || '#' + place.lesson === location.hash));
  // The return chip and explicit links are new navigations and own their target.
  const resume = (navType === 'reload' || navType === 'back_forward') &&
    (!location.hash || (saved?.lesson && location.hash === '#' + saved.lesson));
  if (resume && saved) restore(saved, returningToParagraph);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') remember(); });
  addEventListener('pagehide', remember);
}
