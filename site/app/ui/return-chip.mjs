/**
 * R4-68: «Δοκίμασέ το» inside a lesson opens the tool, and the tool offers one clear way back to the very same
 * paragraph. Two halves in one file, both through sessionStorage (cleared when the tab closes, nothing else stored):
 *  - on a lesson page: remember where the user left from when they follow a lab/ECG link;
 *  - on any other page: show «Πίσω στο μάθημα», which returns to that lesson and scroll position.
 */
const KEY = 'ekab.return-to-lesson.v1';
const MAX_AGE = 2 * 60 * 60 * 1000;
const activities = new Map([
  ['mentor-vitals.html', 'Ζωτικά σημεία'],
  ['mentor-handover.html', 'Παράδοση ασθενή'],
  ['mentor-ecg.html', 'Μέτρηση QRS'],
  ['mentor-airway.html','Αεραγωγός'], ['mentor-auscultation.html','Ακρόαση'], ['mentor-equipment.html','Εξοπλισμός'], ['farmaka.html', 'Τεστ φαρμακολογίας']
]);
export function lessonResult(tool, score) {
  const name = activities.get(tool);
  if (!name || !Array.isArray(score) || score.length !== 2) return '';
  const [correct, total] = score;
  if (!Number.isSafeInteger(correct) || !Number.isSafeInteger(total) || total < 1 ||
      correct < 0 || correct > total || total > 10000) return '';
  return name + ' · ' + correct + ' από ' + total + ' σωστά στην εξάσκηση';
}
const file = () => location.pathname.split('/').pop();
const COURSE = /^saek-course-(?:0[1-9]|1\d|20)\.html$/;
const isCourse = () => COURSE.test(file());
const EPOCH = 'ekab.gs.context.v1';
function context() {
  try { return localStorage.getItem(EPOCH); } catch { return undefined; }
}
export function validReturn(r, epoch, now) {
  return !!r && epoch !== undefined && r.context === epoch &&
    Number.isSafeInteger(r.at) && r.at > 0 && r.at <= now && now - r.at < MAX_AGE &&
    typeof r.page === 'string' && COURSE.test(r.page) &&
    typeof r.lesson === 'string' && /^lesson-[1-9]\d{0,2}$/.test(r.lesson) &&
    typeof r.tool === 'string' && /^[a-z0-9-]+\.html$/.test(r.tool) &&
    typeof r.title === 'string' && r.title.length <= 60 &&
    Number.isSafeInteger(r.paragraph) && r.paragraph >= 0 &&
    Number.isSafeInteger(r.y) && r.y >= 0 &&
    (r.back === undefined || typeof r.back === 'boolean');
}
function read() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const r = JSON.parse(raw);
    if (validReturn(r, context(), Date.now())) return r;
  } catch { /* Storage is optional. */ }
  write(null);
  return null;
}
const write = (v) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* optional */ } };

function rememberOnLeave() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('.lab-lesson-links a, .ecg-lesson-links a, .b-drugs a');
    if (!a) return;
    const lesson = a.closest('details[id^="lesson-"]');
    if (!lesson || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const name = lesson.querySelector('.chapter-heading')?.firstChild?.textContent?.trim() || 'μάθημα';
    const destination = new URL(a.href);
    if (destination.origin !== location.origin || a.target === '_blank') return;
    const tool = destination.pathname.split('/').pop();
    const box = a.closest('[data-return-paragraph]');
    const paragraph = box ? Number(box.dataset.returnParagraph) : 0;
    // Chapter controls can switch the visible lesson without changing the address.
    // Normalize this history entry so browser Back and the explicit return agree.
    if (location.hash !== '#' + lesson.id && /^lesson-\d+$/.test(lesson.id)) {
      try { history.replaceState(history.state, '', '#' + lesson.id); } catch { /* The explicit return link still works. */ }
    }
    const epoch = context();
    if (epoch !== undefined) write({ context: epoch, page: file(), paragraph, lesson: lesson.id, tool,
      y: Math.max(0, Math.round(scrollY)), title: name.slice(0, 60), at: Date.now() });
  }, true);
}

function restore(fromHistory, signal) {
  const r = read();
  if (!r) return false;
  write(null);
  if (r.page !== file() || !(r.back || fromHistory) || location.hash !== '#' + r.lesson) return false;
  // The panel records the index of its reading passage before navigating.
  const go = () => {
    if (signal.aborted || location.hash !== '#' + r.lesson || !validReturn(r, context(), Date.now())) return;
    const l = document.getElementById(r.lesson);
    if (l && 'open' in l) l.open = true;
    const paragraphs = l?.querySelectorAll('.reader-paragraph');
    const target = paragraphs?.[r.paragraph] || paragraphs?.[0];
    if (!target) { scrollTo(0, r.y); return; }
    l.querySelector('.lesson-lab-result')?.remove();
    const message = lessonResult(r.tool, r.score);
    if (message) {
      const result = document.createElement('p');
      result.className = 'b-stat-s lesson-lab-result';
      result.setAttribute('role', 'status');
      result.textContent = message;
      target.after(result);
    }
    // Late figures can move the text. Stop adjusting as soon as the reader takes over.
    const controller = new AbortController();
    const stop = () => controller.abort();
    signal.addEventListener('abort', stop, { once: true, signal: controller.signal });
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange', 'pagehide']) {
      addEventListener(type, stop, { passive: true, capture: true, signal: controller.signal });
    }
    for (const ms of [250, 1200, 2500]) setTimeout(() => {
      if (!controller.signal.aborted && r.context === context() && l.open && target.isConnected) target.scrollIntoView({ block: 'center', behavior: 'instant' });
      if (ms === 2500) stop();
    }, ms);
  };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true, signal });
  return true;
}

function showChip() {
  const r = read();
  if (!r || document.getElementById('return-chip')) return;
  if (r.tool !== file() || r.back) {
    write(null);
    return;
  }
  const a = document.createElement('a');
  a.id = 'return-chip'; a.className = 'return-chip';
  a.href = new URL(r.page + '#' + r.lesson, location.href).href;
  a.textContent = '← Πίσω στο μάθημα';
  a.setAttribute('aria-label', 'Πίσω στο μάθημα: ' + r.title);
  a.title = r.title;
  // Only keep the two counts from this visit. No text, patient data or grades.
  const controller = new AbortController();
  const timer = setTimeout(discard, r.at + MAX_AGE - Date.now());
  function discard() {
    clearTimeout(timer);
    controller.abort();
    a.remove();
    if (read()?.at === r.at) write(null);
  }
  let score=lessonResult(r.tool,r.score)?r.score:undefined;
  const save = back => {
    const origin = read();
    if (origin?.at === r.at && origin.tool === file() && !origin.back) {
      write({ ...r, score, back });
      return true;
    }
  };
  addEventListener('ekab:lab-progress', event => {
    const data = event.detail;
    if (data?.tool !== r.tool) return;
    const counts = [data.correct, data.total];
    score = lessonResult(r.tool, counts) ? counts : undefined;
    save(false);
  }, { signal: controller.signal });
  a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (!save(true)) { e.preventDefault(); discard(); }
  });
  addEventListener('pageshow', event => {
    if (event.persisted && read()?.at !== r.at) discard();
  }, { signal: controller.signal });
  if (!document.querySelector('link[href*="styles/return-chip.css"]')) {
    const css = document.createElement('link'); css.rel = 'stylesheet';
    css.href = new URL('../../styles/return-chip.css?v=4', import.meta.url).href;
    document.head.append(css);
  }
  const host = document.querySelector('main') || document.body;
  host.insertBefore(a, host.firstChild);
  return discard;
}

export function watchReturn() {
  let epoch = context();
  let restoreTask = new AbortController();
  const discardChip = isCourse() ? null : showChip();
  function reset() {
    epoch = context();
    discardChip?.();
    restoreTask.abort();
    restoreTask = new AbortController();
    document.querySelectorAll('.lesson-lab-result').forEach(el => el.remove());
  }
  addEventListener('ekab:study-context', reset);
  addEventListener('storage', e => {
    if (e.key === EPOCH || e.key === 'ekab.sync.owner.v1' || e.key === null) reset();
  });
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (context() !== epoch) reset();
    if (isCourse()) restore(true, restoreTask.signal);
  });
  if (!isCourse()) return false;
  rememberOnLeave();
  return restore(performance.getEntriesByType('navigation')[0]?.type === 'back_forward', restoreTask.signal);
}
