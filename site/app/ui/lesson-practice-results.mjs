// A chapter remembers the last matching practice visit on this device.
// Never store a user's answer, case, grade, identity or free text.
export const PREFIX = 'ekab.saek.practice.v1.';
const goals = new Map([
  ['mentor-vitals.html', ['pulse','bp','resp','spo2','temp','conscious','trend']],
  ['mentor-handover.html', ['capture','dispatch','prealert','structure','record','transfer']],
  ['mentor-airway.html', ['anatomy','assessment','bvm','oxygen','adjuncts']],
  ['mentor-auscultation.html', ['lung','heart','sites','technical']],
  ['mentor-equipment.html', ['devices','stretchers','shift','hygiene','faults']]
]);

export function goalFor(url) {
  const page = url.pathname.split('/').pop();
  const topic = url.searchParams.get('topic');
  if (page === 'farmaka.html' && url.hash === '#quiz') {
    const id = url.searchParams.get('question');
    return /^ph-(0[1-9]|1[0-2])$/.test(id) ? id : null;
  }
  if (page === 'mentor-ecg.html' && !url.searchParams.has('example')) {
    if (url.hash === '#ecg-practice') return 'qrs';
    if (url.hash === '#ecg-monitor-training') return 'rhythm';
  }
  const topics = goals.get(page);
  if (!topics) return null;
  if (topic !== null) return topics.includes(topic) ? topic : null;
  // The general vitals and handover cards invite practice across the whole lab.
  if (page === 'mentor-vitals.html' || page === 'mentor-handover.html') return 'all';
  return topics[0];
}

export function validScore(score) {
  return Array.isArray(score) && score.length === 2 && score.every(Number.isSafeInteger) &&
    score[0] >= 0 && score[0] <= score[1] && score[1] > 0 && score[1] <= 10000;
}

// Each grading action carries only its own counts. Lab totals can include
// other topics or answers restored from a draft. Never subtract those totals.
export function nextScore(origin, score, action) {
  if (!origin.goal || action?.tool !== origin.tool) return score;
  if (action.reset === true) return !action.goal || action.goal === origin.goal ? undefined : score;
  const matches = origin.goal === 'all' ? goals.get(origin.tool)?.includes(action.goal) : origin.goal === action.goal;
  if (!matches || !validScore(action.points)) return score;
  const [correct, total] = validScore(score) ? score : [0, 0];
  const sum = [correct + action.points[0], total + action.points[1]];
  return validScore(sum) ? sum : score;
}

export function resultKey(page, lesson, tool, goal) {
  return PREFIX + [page, lesson, tool, goal].join(':');
}

export function rememberedScore(store, key, epoch, visit) {
  if (epoch === undefined) return null;
  if (visit && visit.context === epoch && validScore(visit.score)) {
    const entry = {context: epoch, score: visit.score};
    try {
      store.setItem(key, JSON.stringify(entry));
      if (store.getItem(key) === JSON.stringify(entry)) return {score: entry.score, saved: true};
    } catch { /* Still show this visit when the device is full. */ }
    return {score: entry.score, saved: false};
  }
  try {
    const entry = JSON.parse(store.getItem(key));
    if (entry?.context === epoch && validScore(entry.score)) return {score: entry.score, saved: true};
  } catch { /* Ignore damaged local results. */ }
  return null;
}

function showResult(a, display, announce) {
  let output = a.nextElementSibling;
  if (!output?.classList.contains('lesson-lab-result')) output = null;
  if (!display) { output?.remove(); return; }
  if (!output) {
    output = document.createElement('p');
    output.className = 'b-stat-s lesson-lab-result';
    a.after(output);
  }
  if (announce) output.setAttribute('role','status');
  const [correct, total] = display.score;
  const text = 'Τελευταία εξάσκηση · ' + correct + ' από ' + total + ' σωστά' +
    (display.saved ? '' : ' · Δεν αποθηκεύτηκε στη συσκευή.');
  if (output.textContent !== text) output.textContent = text;
}

export function lessonResults(file, context) {
  let pending, transient;
  function paintLink(a, epoch) {
    const lesson = a.closest('details[id^="lesson-"]');
    const url = new URL(a.href);
    const goal = goalFor(url);
    if (!lesson || !goal || url.origin !== location.origin) return;
    const tool = url.pathname.split('/').pop();
    const key = resultKey(file(), lesson.id, tool, goal);
    const visit = pending?.key === key ? pending : null;
    const display = !visit && transient?.key === key && transient.epoch === epoch
      ? transient.display : rememberedScore(window.localStorage, key, epoch, visit);
    if (visit) {
      transient = display?.saved === false ? {key, epoch, display} : null;
      pending = null;
    }
    showResult(a, display, visit);
  }
  function refresh() {
    const epoch = context();
    if (epoch === undefined) return;
    for (const a of document.querySelectorAll('.lab-lesson-links a, .ecg-lesson-links a')) {
      paintLink(a, epoch);
    }
  }
  // The two link panels are installed asynchronously and may arrive after load.
  document.addEventListener('ekab:practice-ready', refresh);
  addEventListener('storage', e => {
    if (e.key?.startsWith(PREFIX) || e.key === null) refresh();
  });
  addEventListener('pageshow', refresh);
  refresh();
  return {
    accept(r) {
      if (!r.goal || !validScore(r.score)) return;
      pending = {key: resultKey(r.page, r.lesson, r.tool, r.goal), context:r.context, score:r.score};
      refresh();
    },
    reset() {
      pending = transient = null;
      document.querySelectorAll('.lesson-lab-result').forEach(el => el.remove());
    }
  };
}
