import { exercisePage } from './atlas-points.mjs';
import { isExercisePoint, isPharmaPoint } from './lab-points.mjs?v=2';
import { isSupplementary } from './supplementary-points.mjs';
// Only published corrections belong here. Increase revision for each new fix at the same point.
// The key is the bank question ID or course/lesson/point. Never store report text or account data.
const response = {revision:1, text:'ΣΑΕΚ 17/9 · Στην ενδεικτική απάντηση διευκρινίστηκε πότε ξεκινά η κλήση βοήθειας.', href:'saek-course-17.html?review=answer#lesson-9'};
const call = {revision:1, text:'ΣΑΕΚ 17/2 · Η απάντηση διευκρινίζει τι ελέγχουμε όσο περιμένουμε να απαντήσουν στην κλήση.', href:'saek-course-17.html?review=answer#lesson-2'};
const published = new Map([
  ['17/2/6', call],
  ['saek-17-2', call],
  ['17/9/1', {revision:1, text:'ΣΑΕΚ 17/9 · Η εισαγωγή ξεχωρίζει την κλήση βοήθειας από τον έλεγχο της αναπνοής.', href:'saek-course-17.html#lesson-9'}],
  ['17/9/6', response],
  ['saek-17-9', response],
  ['17/9/105', {revision:1, text:'ΣΑΕΚ 17/9 · Η πέμπτη ερώτηση εξηγεί πώς συνεχίζεται η ΚΑΡΠΑ όσο φτάνει ο απινιδωτής.', href:'saek-course-17.html?review=check-5#lesson-9'}]
]);
const key = 'ekab.report.points.v1';
const max = 50;
function exactPoint({category, page, lesson, paragraph, question}) {
  if (!['content', 'answer'].includes(category)) return '';
  // The daily review sends a chapter bank ID plus the exact self-check slot.
  // Never downgrade an invalid slot to a notification about the chapter answer.
  if (/(?:^|\/)pentalepto\.html$/.test(page) && (lesson != null || paragraph != null)) {
    const id = /^saek-(0[1-9]|1\d|20)-([1-9]\d?|100)$/.exec(question);
    if (!id || Number(id[2]) !== lesson || !Number.isInteger(paragraph) || paragraph < 101 || paragraph > 106) return '';
    return [id[1], lesson, paragraph].join('/');
  }
  if (isExercisePoint(question, exercisePage(page)) || isSupplementary(question) || /^(?:eoppep-practical-[1-6]|EOP-[AB]-[0-9]{3}|saek-[0-9]{2}-[0-9]{1,3}|S1-(?:bls|pbls|ils|phtls|als)-[MWCP][0-9]{2})$/.test(question)) return question;
  const course = /(?:^|\/)saek-course-(0[1-9]|1\d|20)\.html$/.exec(page)?.[1];
  if (!course || !Number.isInteger(lesson) || lesson < 1 || lesson > 100 ||
      !Number.isInteger(paragraph) || paragraph < 1 || paragraph > 200) return '';
  return [course, lesson, paragraph].join('/');
}
function points() {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || '[]');
    return new Map(rows.slice(-max).filter(row => Array.isArray(row) && typeof row[0] === 'string' &&
      (row[0].length <= 18 || isPharmaPoint(row[0])) && Number.isSafeInteger(row[1]) && row[1] >= 0));
  } catch { return new Map(); }
}
function save(rows) {
  try {
    if (rows.size) localStorage.setItem(key, JSON.stringify([...rows].slice(-max)));
    else localStorage.removeItem(key);
  } catch { /* A successful submission is independent of browser storage. */ }
}
export function rememberPoint(payload, fixes = published) {
  const point = exactPoint(payload);
  if (!point) return;
  const rows = points();
  rows.delete(point);
  rows.set(point, fixes.get(point)?.revision ?? 0);
  save(rows);
}
export function nextCorrection(fixes = published) {
  for (const [point, revision] of points()) {
    const fix = fixes.get(point);
    if (fix && fix.revision > revision) return {point, revision, text:fix.text};
  }
}
export function dismissCorrection({point, revision}) {
  const rows = points();
  if (rows.get(point) !== revision) return;
  rows.delete(point);
  save(rows);
}
export function showCorrection(fixes = published) {
  const anchor = document.querySelector('main section[aria-labelledby="cont-h"]');
  if (!anchor || document.getElementById('report-correction')) return;
  const current = nextCorrection(fixes);
  if (!current) return;
  const box = document.createElement('section');
  box.id = 'report-correction';
  box.className = 'b-section b-weekly';
  box.setAttribute('aria-labelledby', 'report-correction-title');
  box.innerHTML = '<div class="b-weekly-card"><h2 id="report-correction-title">Διορθώθηκε κάτι στο σημείο που ανέφερες</h2><p></p><button type="button" class="b-btn ghost">Το είδα</button></div>';
  box.querySelector('p').textContent = current.text;
  const href = fixes.get(current.point)?.href;
  if (href) {
    const link = document.createElement('a');
    link.className = 'b-btn';
    link.href = href;
    link.textContent = 'Δες την αλλαγή';
    box.querySelector('button').before(link, ' ');
  }
  box.querySelector('button').onclick = () => {
    dismissCorrection(current);
    box.remove();
    if (!points().has(current.point)) showCorrection(fixes);
  };
  anchor.after(box);
}
