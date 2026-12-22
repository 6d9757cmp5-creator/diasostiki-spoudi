/**
 * R4-68: «Δοκίμασέ το» inside a lesson opens the tool, and the tool offers one clear way back to the very same
 * paragraph. Two halves in one file, both through sessionStorage (cleared when the tab closes, nothing else stored):
 *  - on a lesson page: remember where the user left from when they follow a lab/ECG link;
 *  - on any other page: show «Πίσω στο μάθημα», which returns to that lesson and scroll position.
 */
const KEY = 'ekab.return-to-lesson.v1';
const MAX_AGE = 2 * 60 * 60 * 1000;
const file = () => location.pathname.split('/').pop();
const isCourse = () => /^saek-course-\d\d\.html$/.test(file());
const read = () => { try { const v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); return v && Date.now() - v.at < MAX_AGE ? v : null; } catch { return null; } };
const write = (v) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* optional */ } };

function rememberOnLeave() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('.lab-lesson-links a, .ecg-lesson-links a');
    if (!a) return;
    const lesson = a.closest('details[id^="lesson-"]');
    if (!lesson || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const name = lesson.querySelector('.chapter-heading')?.firstChild?.textContent?.trim() || 'μάθημα';
    const tool = new URL(a.href).pathname.split('/').pop();
    const paragraph = Number(a.closest('[data-return-paragraph]')?.dataset.returnParagraph);
    write({ page: file(), paragraph, lesson: lesson.id, tool, y: Math.round(scrollY), title: name.slice(0, 60), at: Date.now() });
  }, true);
}

function restore() {
  const r = read();
  if (!r) return;
  write(null);
  if (r.page !== file() || !r.back || location.hash !== '#' + r.lesson) return;
  // The panel records the index of its reading passage before navigating.
  const go = () => {
    const l = r.lesson && document.getElementById(r.lesson);
    if (l && 'open' in l) l.open = true;
    const paragraphs = l?.querySelectorAll('.reader-paragraph');
    const target = paragraphs?.[r.paragraph] || paragraphs?.[0];
    if (!target) { scrollTo(0, r.y); return; }
    // Late figures can move the text. Stop adjusting as soon as the reader takes over.
    const controller = new AbortController();
    const stop = () => controller.abort();
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange', 'pagehide']) {
      addEventListener(type, stop, { passive: true, capture: true, signal: controller.signal });
    }
    for (const ms of [250, 1200, 2500]) setTimeout(() => {
      if (!controller.signal.aborted && l.open && target.isConnected) target.scrollIntoView({ block: 'center', behavior: 'instant' });
      if (ms === 2500) stop();
    }, ms);
  };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

function showChip() {
  const r = read();
  if (!r || document.getElementById('return-chip')) return;
  if (r.tool !== file() || !/^saek-course-\d\d\.html$/.test(r.page) || !/^lesson-\d+$/.test(r.lesson)) {
    write(null);
    return;
  }
  const a = document.createElement('a');
  a.id = 'return-chip'; a.className = 'return-chip';
  a.href = new URL(r.page + '#' + r.lesson, location.href).href;
  a.textContent = '← Πίσω στο μάθημα';
  a.setAttribute('aria-label', 'Πίσω στο μάθημα: ' + r.title);
  a.title = r.title;
  a.addEventListener('click', () => write({ ...r, back: true, at: Date.now() }));
  const css = document.createElement('link'); css.rel = 'stylesheet';
  css.href = new URL('../../styles/return-chip.css?v=3', import.meta.url).href;
  document.head.append(css);
  const host = document.querySelector('main') || document.body;
  host.insertBefore(a, host.firstChild);
}

export function watchReturn() {
  if (isCourse()) { rememberOnLeave(); restore(); } else showChip();
}
