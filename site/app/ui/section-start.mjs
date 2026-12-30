/**
 * R4-58: each section opens with one big button — «Ξεκίνα» for a new user, «Συνέχισε» for the others. The user can
 * still pick anything below. Reads only what this device already stores; nothing is sent anywhere.
 */
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const json = (k) => { try { return JSON.parse(get(k) || 'null'); } catch { return null; } };

import {readCaseSession, forgetCase} from '../exams/case-session.mjs?v=1';
import {runningAttempt} from '../../tools/exam-sim/resume.mjs?v=1';
import {studyDestination} from '../../services/study-navigation/home-focus.mjs?v=4';

function studyStart(courses) {
  const saved = studyDestination(courses, get);
  return saved ? { label: 'Συνέχισε', title: saved.title, href: saved.href } :
    { label: 'Ξεκίνα', title: 'Μάθημα 1 · Κεφάλαιο 1', href: 'saek-course-01.html#lesson-1' };
}

function seminarPlace(courses) {
  const key = 'ekab.practice.seminar.v1';
  try {
    const place = JSON.parse(sessionStorage.getItem(key));
    if (!place || !courses.has(place.id) || !['quiz','oral','exam'].includes(place.view)) return null;
    const validStep = place.view !== 'oral' || (Number.isInteger(place.oral) && place.oral >= 0 && place.oral < 12);
    const sameContext = (place.context ?? null) === localStorage.getItem('ekab.gs.context.v1');
    const sameCourse = (place.reset ?? null) === localStorage.getItem('ekab.seminar.reset.v1.' + place.id);
    if (validStep && sameContext && sameCourse) return place;
    sessionStorage.removeItem(key);
  } catch { /* Optional shortcut. */ }
  return null;
}

const startLink = (title, href, resume = false) => ({ label: resume ? 'Συνέχισε' : 'Ξεκίνα', title, href });
const recent = (at, hours) => Number.isFinite(at) && at <= Date.now() && Date.now() - at < hours * 36e5;

function seminarStart() {
  const courses = new Map([['bls','BLS / AED'], ['pbls','PBLS'], ['ils','ILS'], ['phtls','PHTLS'], ['als','ALS']]);
  const saved = seminarPlace(courses);
  const id = saved?.id ?? 'bls';
  const view = saved?.view ?? 'quiz';
  const title = { quiz: 'Τεστ γνώσεων', oral: 'Κλινικά σενάρια', exam: 'Εξέταση' }[view];
  const step = view === 'oral' ? '&step=' + saved.oral : '';
  return startLink(courses.get(id) + ' · ' + title, 'seminar-prep.html?section=practice&mode=' + view + step + '#' + id, !!saved);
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

const freshStart = (saved, separator) => saved ? '' : separator+'quick=1';

export function practiceStart(route) {
  if (route === 'skills') {
    const saved = readCaseSession();
    return startLink('Περιστατικά · Αποφάσεις βήμα βήμα', 'cases.html', !!saved);
  }
  if (route === 'seminars') return seminarStart();
  if (route === 'eoppep') {
    const practical = pendingExam('practical'), written = pendingExam('eoppep');
    if (practical && (!written || practical.startedAt >= written.startedAt)) return examLink('practical');
    if (written) return examLink('eoppep');
    const saved = json('ekab.eoppep.session.v1');
    const live = recent(saved?.at, 12) && Array.isArray(saved.ids) && Number.isInteger(saved.i) && saved.i >= 0 && saved.i < saved.ids.length;
    return startLink('Γρήγορη άσκηση ΕΟΠΠΕΠ', 'theory.html?mode=exam&section=practice'+(live?'&resume=1':freshStart(saved,'&')), live);
  }
  if (pendingExam('saek')) return examLink('saek');
  const active = json('ekab.saek.exams.v1')?.active;
  const live = quickSaek(active);
  return startLink('Γρήγορη άσκηση ΣΑΕΚ', 'saek-exams.html'+(live?'?resume=1':freshStart(active,'?')), live);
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
  function refresh(event) {
    if (practice && event?.type === 'storage' && (event.key === 'ekab.sync.owner.v1' || event.key === null)) forgetCase();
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
