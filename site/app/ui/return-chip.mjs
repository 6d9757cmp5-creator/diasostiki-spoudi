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
    const name = lesson?.querySelector('.chapter-heading')?.firstChild?.textContent?.trim() || 'μάθημα';
    write({ page: file(), lesson: lesson?.id || '', kind: '.' + a.closest('aside')?.className.split(' ')[0], y: Math.round(scrollY), title: name.slice(0, 60), at: Date.now() });
  }, true);
}

function restore() {
  const r = read();
  if (!r || r.page !== file() || !r.back) return;
  write(null);
  // Return to the chapter's reading paragraph, not to the tool link at its end.
  const go = () => {
    const l = r.lesson && document.getElementById(r.lesson);
    if (l && 'open' in l) l.open = true;
    let tries = 0;
    const find = () => {
      const paragraph = l?.querySelector('.reader-paragraph');
      const target = paragraph || l?.querySelector(r.kind || '.lab-lesson-links');
      if (target) { for (const ms of [250, 1200, 2500]) setTimeout(() => target.scrollIntoView({ block: 'center' }), ms); return; }
      if (++tries < 20) setTimeout(find, 150); else scrollTo(0, r.y);
    };
    find();
  };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

function showChip() {
  const r = read();
  if (!r || r.page === file() || document.getElementById('return-chip')) return;
  const a = document.createElement('a');
  a.id = 'return-chip'; a.className = 'return-chip';
  a.href = new URL(r.page, location.href).href;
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
