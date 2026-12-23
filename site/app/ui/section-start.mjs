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

function tabData(key) {
  try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
}

const startLink = (title, href, resume = false) => ({ label: resume ? 'Συνέχισε' : 'Ξεκίνα', title, href });
const recent = (at, hours) => Number.isFinite(at) && at <= Date.now() && Date.now() - at < hours * 36e5;

function seminarStart() {
  const saved = tabData('ekab.practice.seminar.v1');
  const courses = new Map([['bls','BLS / AED'], ['pbls','PBLS'], ['ils','ILS'], ['phtls','PHTLS'], ['als','ALS']]);
  const id = courses.has(saved?.id) ? saved.id : 'bls';
  const view = ['quiz','oral','exam'].includes(saved?.view) ? saved.view : 'quiz';
  const title = { quiz: 'Τεστ γνώσεων', oral: 'Κλινικά σενάρια', exam: 'Εξέταση' }[view];
  const step = view === 'oral' && Number.isInteger(saved.oral) ? '&step=' + saved.oral : '';
  return startLink(courses.get(id) + ' · ' + title, 'seminar-prep.html?section=practice&mode=' + view + step + '#' + id, courses.has(saved?.id));
}

function pendingExam(type) {
  const saved = json('ekab.examsim.' + type + '.v1');
  return saved?.type === type && saved.done === false && recent(saved.startedAt, type === 'practical' ? 2 : 3);
}

export function practiceStart(route) {
  if (route === 'skills') {
    const path = tabData('ekab.cases.session.v1')?.path;
    return startLink('Περιστατικά · Αποφάσεις βήμα βήμα', 'cases.html', Array.isArray(path) && path.length > 0);
  }
  if (route === 'seminars') return seminarStart();
  if (route === 'eoppep') {
    if (pendingExam('practical')) return startLink('Πρακτική εξέταση ΕΟΠΠΕΠ', 'exam-sim.html?type=practical', true);
    if (pendingExam('eoppep')) return startLink('Πλήρης εξέταση ΕΟΠΠΕΠ', 'exam-sim.html?type=eoppep', true);
    const saved = json('ekab.eoppep.session.v1');
    const live = recent(saved?.at, 12) && Array.isArray(saved.ids) && Number.isInteger(saved.i) && saved.i >= 0 && saved.i < saved.ids.length;
    return startLink('Γρήγορη άσκηση ΕΟΠΠΕΠ', 'theory.html?mode=exam&section=practice', live);
  }
  if (pendingExam('saek')) return startLink('Πλήρης εξέταση ΣΑΕΚ', 'exam-sim.html?type=saek', true);
  const active = json('ekab.saek.exams.v1')?.active;
  return startLink('Γρήγορη άσκηση ΣΑΕΚ', 'saek-exams.html', active?.steps?.length && recent(active.startedAt, 12));
}

export function sectionStart(page) {
  // R4-59: the material lists on Μελέτη read as rows with a line of words, not as a grid of equal boxes.
  if (page === 'study.html') document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../styles/library-hub.css?v=2', import.meta.url).href }));
  const practice = page === 'practice.html';
  const anchor = document.querySelector(practice ? 'main .p-routes' : 'main .b-wrap .b-seg');
  if (!anchor || document.querySelector('.b-start')) return;
  const a = document.createElement('a');
  a.className = 'b-start';
  const text = document.createElement('span');
  const small = document.createElement('small');
  const big = document.createElement('b');
  function refresh() {
    const route = anchor.querySelector('[aria-selected="true"]')?.getAttribute('aria-controls');
    const start = practice ? practiceStart(route) : studyStart();
    a.href = start.href;
    small.textContent = start.title;
    big.textContent = start.label;
  }
  refresh();
  if (practice) document.addEventListener('practice-route', refresh);
  window.addEventListener('pageshow', refresh);
  text.append(big, small);
  a.append(text);
  anchor.before(a);
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('../../styles/section-start.css?v=2', import.meta.url).href;
  document.head.append(css);
}
