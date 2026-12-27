/**
 * R4-58: each section opens with one big button — «Ξεκίνα» for a new user, «Συνέχισε» for the others. The user can
 * still pick anything below. Reads only what this device already stores; nothing is sent anywhere.
 */
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const json = (k) => { try { return JSON.parse(get(k) || 'null'); } catch { return null; } };

import {runningAttempt} from '../../tools/exam-sim/resume.mjs?v=1';
import {otherStudyRoute} from '../../services/study-navigation/home-focus.mjs?v=3';

function studyStart(courses) {
  const r = json('ekab.study.resume.v1');
  const other = otherStudyRoute(r);
  if (other) return {label:'Συνέχισε', ...other};
  const valid = (id, n) => Number.isInteger(n) && n > 0 && courses.some(c => c.id === id && n <= c.chapters);
  let course = '', chapter = 0, title = '';
  if (r?.kind === 'saek' && valid(String(r.course), Number(r.chapter))) {
    course = String(r.course); chapter = Number(r.chapter); title = typeof r.title === 'string' ? r.title.trim().slice(0, 90) : '';
  } else {
    const last = /^(\d{2}):(\d+)$/.exec(get('ekab.beta.last') || '');
    if (last && valid(last[1], Number(last[2]))) { course = last[1]; chapter = Number(last[2]); }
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
  return runningAttempt(saved,type) ? saved : null;
}

function examLink(type) {
  const title = { practical:'Πρακτική εξέταση ΕΟΠΠΕΠ', eoppep:'Πλήρης εξέταση ΕΟΠΠΕΠ', saek:'Πλήρης εξέταση ΣΑΕΚ' };
  return startLink(title[type], 'exam-sim.html?type='+type+'&resume=1', true);
}

function quickSaek(active) {
  return recent(active?.startedAt, 12) && Array.isArray(active.steps)
    && Number.isInteger(active.total) && active.total >= active.steps.length && active.total <= 30
    && Number.isInteger(active.index) && active.index >= 0 && active.index < active.steps.length
    && active.steps.every(step=>/^saek-\d{2}-\d+$/.test(step?.id));
}

export function practiceStart(route) {
  if (route === 'skills') {
    const path = tabData('ekab.cases.session.v1')?.path;
    return startLink('Περιστατικά · Αποφάσεις βήμα βήμα', 'cases.html', Array.isArray(path) && path.length > 0);
  }
  if (route === 'seminars') return seminarStart();
  if (route === 'eoppep') {
    const practical = pendingExam('practical'), written = pendingExam('eoppep');
    if (practical && (!written || practical.startedAt >= written.startedAt)) return examLink('practical');
    if (written) return examLink('eoppep');
    const saved = json('ekab.eoppep.session.v1');
    const live = recent(saved?.at, 12) && Array.isArray(saved.ids) && Number.isInteger(saved.i) && saved.i >= 0 && saved.i < saved.ids.length;
    return startLink('Γρήγορη άσκηση ΕΟΠΠΕΠ', 'theory.html?mode=exam&section=practice'+(live?'&resume=1':''), live);
  }
  if (pendingExam('saek')) return examLink('saek');
  const live = quickSaek(json('ekab.saek.exams.v1')?.active);
  return startLink('Γρήγορη άσκηση ΣΑΕΚ', 'saek-exams.html'+(live?'?resume=1':''), live);
}

export function sectionStart(page, courses = []) {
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
    const start = practice ? practiceStart(route) : studyStart(courses);
    a.href = start.href;
    small.textContent = start.title;
    big.textContent = start.label;
  }
  refresh();
  if (practice) document.addEventListener('practice-route', refresh);
  for (const event of ['pageshow','storage','ekab:cloud-applied','ekab:study-context']) window.addEventListener(event, refresh);
  text.append(big, small);
  a.append(text);
  anchor.before(a);
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('../../styles/section-start.css?v=2', import.meta.url).href;
  document.head.append(css);
}
