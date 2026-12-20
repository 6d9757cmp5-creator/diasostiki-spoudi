/**
 * R4-58: each section opens with one big button — «Ξεκίνα» for a new user, «Συνέχισε» for the others. The user can
 * still pick anything below. Reads only what this device already stores; nothing is sent anywhere.
 */
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const json = (k) => { try { return JSON.parse(get(k) || 'null'); } catch { return null; } };

function studyStart() {
  const r = json('ekab.study.resume.v1');
  let course = '', chapter = 0, title = '';
  if (r?.kind === 'saek' && /^\d\d$/.test(String(r.course)) && Number(r.chapter) > 0) {
    course = String(r.course); chapter = Number(r.chapter); title = typeof r.title === 'string' ? r.title.trim().slice(0, 90) : '';
  } else {
    const last = /^(\d{2}):(\d+)$/.exec(get('ekab.beta.last') || '');
    if (last) { course = last[1]; chapter = Number(last[2]); }
  }
  if (!course) return { label: 'Ξεκίνα', title: 'Μάθημα 1 · Κεφάλαιο 1', href: 'saek-course-01.html#lesson-1' };
  return { label: 'Συνέχισε', title: title || `Μάθημα ${Number(course)} · Κεφάλαιο ${chapter}`, href: `saek-course-${course}.html#lesson-${chapter}` };
}

function practiceStart() {
  const exams = json('ekab.saek.exams.v1');
  const live = exams?.active?.steps?.length && Date.now() - (exams.active.startedAt || 0) < 12 * 36e5;
  return live
    ? { label: 'Συνέχισε', title: 'Η εξέταση που άφησες στη μέση', href: 'saek-exams.html' }
    : { label: 'Ξεκίνα', title: 'Γρήγορη άσκηση ΣΑΕΚ', href: 'saek-exams.html' };
}

export function sectionStart(page) {
  // R4-59: the material lists on Μελέτη read as rows with a line of words, not as a grid of equal boxes.
  if (page === 'study.html') document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../styles/library-hub.css?v=2', import.meta.url).href }));
  const start = { 'study.html': studyStart, 'practice.html': practiceStart }[page]?.();
  const anchor = document.querySelector('main .b-wrap .b-seg');
  if (!start || !anchor || document.querySelector('.b-start')) return;
  const a = document.createElement('a');
  a.className = 'b-start';
  a.href = start.href;
  const text = document.createElement('span');
  const small = document.createElement('small'); small.textContent = start.title;
  const big = document.createElement('b'); big.textContent = start.label;
  text.append(big, small);
  a.append(text);
  anchor.before(a);
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('../../styles/section-start.css?v=2', import.meta.url).href;
  document.head.append(css);
}
