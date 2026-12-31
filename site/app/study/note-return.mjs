// The link stays a normal chapter/question URL. Only this tab knows which
// paragraph to focus. Never copy a note, selection or account id into the link.
const KEY = 'ekab.note-return.v1';
const EPOCH = 'ekab.gs.context.v1';
const OWNER = 'ekab.sync.owner.v1';
const TTL = 60_000;
const legacy = new Set(['readerNotes', 'sosNotes']);
const validId = id => typeof id === 'string' && (/^[0-9a-f]{32}$/.test(id) || legacy.has(id));

export function noteScope() {
  try { return JSON.stringify([localStorage.getItem(EPOCH), localStorage.getItem(OWNER)]); }
  catch { return null; }
}

export function forgetReturn() {
  try { sessionStorage.removeItem(KEY); } catch { /* optional storage */ }
}

export function watchNoteScope(reset) {
  let scope = noteScope();
  const refresh = event => {
    const next = noteScope();
    if (event.type !== 'ekab:study-context' && scope === next) return;
    scope = next;
    forgetReturn();
    reset();
  };
  window.addEventListener('storage', e => {
    if (!e.key || e.key === EPOCH || e.key === OWNER) refresh(e);
  });
  window.addEventListener('pageshow', refresh);
  window.addEventListener('ekab:study-context', refresh);
}

export function rememberReturn(id, href) {
  forgetReturn();
  if (!validId(id)) return;
  try {
    const context = localStorage.getItem(EPOCH);
    sessionStorage.setItem(KEY, JSON.stringify({id, href, context, at: Date.now()}));
  } catch { /* the normal link still works */ }
}

export function takeReturn(href) {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const record = JSON.parse(raw);
    const age = Date.now() - record.at;
    if (record.context !== localStorage.getItem(EPOCH) || !Number.isSafeInteger(record.at) ||
        age < 0 || age > TTL || !validId(record.id)) {
      forgetReturn();
      return null;
    }
    // More than one lesson can be decorated while the requested one opens.
    if (record.href !== href) return null;
    forgetReturn();
    if (performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return null;
    return record.id;
  } catch {
    forgetReturn();
    return null;
  }
}

function focusNote(target) {
  if (!target.hasAttribute('tabindex') && target.tabIndex < 0) {
    target.tabIndex = -1;
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), {once:true});
  }
  target.focus({preventScroll:true});
}
function alignNote(target) {
  const aside = target.closest('.ls-exercise-aside');
  if (aside && !aside.classList.contains('ls-aside-on')) {
    aside.parentElement.querySelector('.ls-aside-tabs [data-which="exercise"]')?.click();
  }
  const rect = target.getBoundingClientRect();
  if (!rect.height) return;
  const tall = rect.height > innerHeight - 190;
  target.scrollIntoView({behavior:'instant', block:tall ? 'start' : 'center', inline:'nearest'});
  // A sticky search can cover the first lines of a long passage on narrow screens.
  const inset = parseFloat(getComputedStyle(target).getPropertyValue('--reading-inset'));
  const top = target.getBoundingClientRect().top;
  if (inset > 0 && top < inset) scrollBy({top:top - inset,behavior:'instant'});
  else if (tall && top < 85) scrollBy({top:-100,behavior:'instant'});
}

// Yield to the first gesture. A late layout change may reparent the exercise,
// dropping focus onto the document even though the same paragraph still exists.
export function revealNote(node) {
  if (!node?.isConnected) return;
  const controller = new AbortController();
  const {signal} = controller;
  const stop = e => { if (!e?.target?.closest?.('#consentBar')) controller.abort(); };
  for (const type of ['pointerdown','touchstart','wheel','keydown','hashchange','pagehide','ekab:study-context']) {
    window.addEventListener(type, stop, {capture:true, passive:true, signal});
  }
  // The reader can move recall or extra reading into a different disclosure
  // after the initial reveal. Open that new parent only while still restoring.
  let parent;
  function openParent() {
    const current = node.closest('details');
    if (parent === current) return;
    parent = current;
    const check = node.closest('.knowledge-check');
    if (check && !check.open && matchMedia('(max-width:720px)').matches) {
      check.querySelector(':scope > summary')?.click();
    }
    for (let d = current; d; d = d.parentElement?.closest('details')) d.open = true;
  }
  openParent();
  const focus = node.querySelector('mark.ls-phrase') || node;
  const lesson = node.closest('.reader-fold');
  const scope = noteScope();
  const example = lesson && node.closest('.ls-acs-core');
  const otherFocus = () => document.activeElement !== focus && document.activeElement !== document.body;
  const align = () => {
    if (signal.aborted || !focus.isConnected || (lesson && !lesson.open) || scope !== noteScope()) return;
    if (example && otherFocus()) return;
    const moved = parent !== node.closest('details');
    if (moved) openParent();
    alignNote(focus);
    if (moved || document.activeElement === document.body) focusNote(focus);
  };
  alignNote(focus);
  focusNote(focus);
  // A fragment jump can follow the last timed alignment on phones.
  // Correct short worked examples only if they actually leave the reading area.
  if (example) {
    let pending = false, remaining = 4;
    window.addEventListener('scroll', () => {
      if (pending || !remaining) return;
      pending = true;
      // A late native fragment scroll can also blur the paragraph in WebKit.
      // Settle it before the next frame, still yielding to navigation and gestures.
      queueMicrotask(() => {
        pending = false;
        if (signal.aborted || !lesson.open || !focus.isConnected) return;
        if (otherFocus() || scope !== noteScope()) return;
        const rect = focus.getBoundingClientRect();
        if (!rect.height || rect.height > innerHeight - 190) return;
        if (rect.top >= 60 && rect.bottom <= innerHeight - 80) {
          if (document.activeElement !== focus) focusNote(focus);
          return;
        }
        remaining--;
        align();
      });
    }, {signal, passive:true});
  }
  const settle = () => {
    if (signal.aborted) return;
    if (example) setTimeout(stop, 4200);
    for (const ms of [80,350,900,1700,2900]) {
      setTimeout(() => { align(); if (ms === 2900 && !example) stop(); },ms);
    }
  };
  if (document.readyState === 'complete') settle();
  else window.addEventListener('load', settle, {signal,once:true});
}
