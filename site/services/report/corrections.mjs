import { seminarTarget } from './seminar-points.mjs';
import { isAlgorithmPoint } from './urgent-points.mjs';
import { questionHref } from './question-links.mjs?v=6';
import { materialHref } from './reason-points.mjs?v=4';
import { fixedLocation } from './fixed-points.mjs?v=18';
import { quizPosition } from './quiz-positions.mjs';
import { exercisePage } from './atlas-points.mjs?v=3';
import { isExercisePoint, isPharmaPoint } from './lab-points.mjs?v=23';
import { isSupplementary } from './supplementary-points.mjs';
// Only published corrections belong here. Increase revision for each new fix at the same point.
// The key is the bank question ID or course/lesson/point. Never store report text or account data.
const response = {revision:1, text:'ΣΑΕΚ 17/9 · Στην ενδεικτική απάντηση διευκρινίστηκε πότε ξεκινά η κλήση βοήθειας.', href:'saek-course-17.html?review=answer#lesson-9'};
const call = {revision:1, text:'ΣΑΕΚ 17/2 · Η απάντηση διευκρινίζει τι ελέγχουμε όσο περιμένουμε να απαντήσουν στην κλήση.', href:'saek-course-17.html?review=answer#lesson-2'};
const published = new Map([
  ['17/2/6', call],
  ['saek-17-2', call],
  ['17/9/1', {revision:1, text:'ΣΑΕΚ 17/9 · Η εισαγωγή ξεχωρίζει την κλήση βοήθειας από τον έλεγχο της αναπνοής.', href:'saek-course-17.html?review=intro#lesson-9'}],
  ['17/9/6', response],
  ['saek-17-9', response],
  ['17/9/105', {revision:1, text:'ΣΑΕΚ 17/9 · Η πέμπτη ερώτηση εξηγεί πώς συνεχίζεται η ΚΑΡΠΑ όσο φτάνει ο απινιδωτής.', href:'saek-course-17.html?review=check-5#lesson-9'}]
]);
const key = 'ekab.report.points.v1';
const max = 50;
function exactPoint({category, page, lesson, paragraph, question}) {
  if (category === 'generated') return quizPosition(page,question)?.id || '';
  if (!['content', 'answer'].includes(category)) return '';
  // The daily review sends a chapter bank ID plus the exact self-check slot.
  // Never downgrade an invalid slot to a notification about the chapter answer.
  if (/(?:^|\/)pentalepto\.html$/.test(page) && (lesson != null || paragraph != null)) {
    const id = /^saek-(0[1-9]|1\d|20)-([1-9]\d?|100)$/.exec(question);
    if (!id || Number(id[2]) !== lesson || !Number.isInteger(paragraph) || paragraph < 101 || paragraph > 106) return '';
    return [id[1], lesson, paragraph].join('/');
  }
  if (typeof question === 'string' && question.startsWith('S1-')) return seminarTarget(question, exercisePage(page)) ? question : '';
  if (isExercisePoint(question, exercisePage(page)) || isSupplementary(question) || /^(?:eoppep-practical-[1-6]|EOP-[AB]-[0-9]{3}|saek-[0-9]{2}-[0-9]{1,3})$/.test(question)) return question;
  const course = /(?:^|\/)saek-course-(0[1-9]|1\d|20)\.html$/.exec(page)?.[1];
  if (!course || !Number.isInteger(lesson) || lesson < 1 || lesson > 100 ||
      !Number.isInteger(paragraph) || paragraph < 1 || paragraph > 200) return '';
  return [course, lesson, paragraph].join('/');
}
function points() {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || '[]');
    return new Map(rows.slice(-max).filter(row => Array.isArray(row) && typeof row[0] === 'string' &&
      (row[0].length <= 18 || isPharmaPoint(row[0])) && Number.isSafeInteger(row[1]) && row[1] >= 0)
      .map(([id,revision,flag]) => [id, {revision, algorithm:flag === 1 && isAlgorithmPoint(id)}]));
  } catch { return new Map(); }
}
function save(rows) {
  try {
    // Legacy pairs open the seminar. Only shared algorithm paragraphs need a third flag.
    if (rows.size) localStorage.setItem(key, JSON.stringify([...rows].slice(-max)
      .map(([id,r]) => r.algorithm ? [id,r.revision,1] : [id,r.revision])));
    else localStorage.removeItem(key);
  } catch { /* A successful submission is independent of browser storage. */ }
}
export function rememberPoint(payload, fixes = published) {
  const point = exactPoint(payload);
  if (!point) return;
  const rows = points();
  rows.delete(point);
  const algorithm = isAlgorithmPoint(point) && exercisePage(payload.page) === 'algorithms.html';
  rows.set(point, {revision:fixes.get(point)?.revision ?? 0, algorithm});
  save(rows);
}
export function nextCorrection(fixes = published) {
  for (const [point, {revision,algorithm}] of points()) {
    const fix = fixes.get(point);
    if (fix && fix.revision > revision) return {point, revision, text:fix.text, ...(algorithm ? {algorithm:true} : {})};
  }
}
export function dismissCorrection({point, revision, algorithm = false}, fixes = published) {
  const rows = points();
  const saved = rows.get(point);
  if (saved?.revision !== revision || saved?.algorithm !== algorithm) return;
  rows.delete(point);
  // One published correction may cover both a paragraph and a bank question.
  // Match by shared entry, never by similar wording, URL or chapter.
  const fix = fixes.get(point);
  if (fix) {
    for (const [other, {revision:seen}] of rows) {
      if (fixes.get(other) === fix && seen < fix.revision) rows.delete(other);
    }
  }
  save(rows);
}

function correctionBox(current, fixes) {
  const box = document.createElement('section');
  box.id = 'report-correction';
  box.className = 'b-section b-weekly';
  box.setAttribute('aria-labelledby', 'report-correction-title');
  box.innerHTML = '<div class="b-weekly-card"><h2 id="report-correction-title" tabindex="-1" aria-describedby="report-correction-text">Διορθώθηκε κάτι στο σημείο που ανέφερες</h2><p id="report-correction-text"></p><div class="b-weekly-act"><button type="button" class="b-btn ghost">Το είδα</button></div></div>';
  if (current.point.startsWith('Q-')) {
    box.querySelector('h2').textContent = 'Διορθώθηκε η δημιουργία ερωτήσεων στο βήμα που ανέφερες';
  }
  box.querySelector('p').textContent = current.text;
  const href = fixes.get(current.point)?.href || materialHref(current.point) || fixedLocation(current.point)?.href || questionHref(current.point, current.algorithm ? 'algorithms.html' : undefined);
  const button = box.querySelector('button');
  if (href) {
    const link = document.createElement('a');
    link.className = 'b-btn';
    link.href = href;
    link.textContent = 'Δες την αλλαγή';
    button.before(link);
  }
  button.onclick = () => {
    dismissCorrection(current, fixes);
    showCorrection(fixes, true);
  };
  return box;
}

const displayed = new WeakMap();
export function showCorrection(fixes = published, acknowledged = false) {
  const anchor = document.querySelector('main section[aria-labelledby="cont-h"]');
  if (!anchor) return;
  const previous = document.getElementById('report-correction');
  const current = nextCorrection(fixes);
  const old = displayed.get(previous);
  const unchanged = old && current && old.point === current.point && old.revision === current.revision && old.algorithm === current.algorithm;
  if (unchanged && !acknowledged) return;
  const moveFocus = acknowledged || previous?.contains(document.activeElement);
  previous?.remove();
  // If the device refused to save the acknowledgement, do not loop on the same notice.
  if (current && !unchanged) {
    const box = correctionBox(current, fixes);
    displayed.set(box, current);
    anchor.after(box);
    if (moveFocus) box.querySelector('h2').focus();
  } else if (moveFocus) {
    const links = [...anchor.querySelectorAll('a[href]')].filter(link => link.getClientRects().length);
    links.at(-1)?.focus();
  }
}

export function watchCorrections() {
  showCorrection();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) showCorrection();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) showCorrection();
  });
}
