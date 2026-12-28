// Bind notes to published text only. Never read a choice, response or score.
import {noteButton} from './lesson-report.js?v=18';
import {noteId, notedParagraphs} from './lesson-notes.mjs?v=12';
import {noteScope, revealNote} from './note-return.mjs?v=1';

function saekPoint(course, lesson, slot) {
  const check = /^check-([1-6])/.exec(slot);
  const label = check ? 'Αυτοέλεγχος ' + check[1] : 'Αξιολόγηση';
  const prompt = slot.endsWith('retry') ? 'Επανάληψη' : 'Εκφώνηση';
  const part = slot === 'answer' ? 'Ενδεικτική απάντηση' : prompt;
  const chapter = 'ΣΑΕΚ ' + course + '/' + lesson + ' · ' + label + ' · ' + part;
  return {course, lesson, para:'round-' + slot, chapter, locationLabel:chapter, exercise:slot !== 'answer'};
}

export function roundPoint(id, retry, answer) {
  const exam = /^EOP-([AB])-(\d{3})$/.exec(id);
  if (exam) {
    const chapter = 'ΕΟΠΠΕΠ · ' + (exam[1] === 'A' ? 'Α' : 'Β') + ' · Ερώτηση ' + Number(exam[2])
      + (answer ? ' · Ενδεικτική απάντηση' : '');
    return {course:'eoppep', lesson:id, para:answer ? 2 : 1, chapter};
  }
  const m = /^saek-(0[1-9]|1\d|20)-([1-9]\d?)(?:-check-([1-6]))?$/.exec(id);
  if (!m || (m[3] && answer)) return null;
  if (m[3]) return saekPoint(m[1], m[2], 'check-' + m[3] + (retry ? '-retry' : ''));
  const slot = retry ? 'retry' : 'question';
  return saekPoint(m[1], m[2], answer ? 'answer' : slot);
}

async function savedNote(info, text) {
  const rows = await notedParagraphs(info.course, info.lesson, [text], {points:[info.para]});
  return rows.get(1);
}

export async function roundNote(id, retry, passage, signal) {
  const title = document.getElementById('pl-q');
  const report = document.getElementById('pl-report');
  const answer = passage !== title;
  const info = roundPoint(id, retry, answer);
  return attachNote(info, passage, report, signal, n => {
    n.id = answer ? 'pl-answer-note' : 'pl-note';
    if (answer) passage.after(n);
    else report.before(n);
  });
}

// In a graded exam, annotations become available on the review screen only.
// Neither the student's answer nor grading feedback is a note target.
export function reviewNotes(id, item, report, signal) {
  const prompt = item.querySelector('[data-review-prompt]');
  const solution = item.querySelector('[data-review-solution]');
  return Promise.all([
    attachNote(roundPoint(id), prompt, report, signal, n => report.before(n)),
    attachNote(roundPoint(id, false, true), solution, report, signal, n => solution.parentElement.after(n))
  ]);
}

export async function attachNote(info, passage, report, signal, insert) {
  if (!info || signal.aborted || !passage?.isConnected || !report?.isConnected) return;
  const scope = noteScope();
  const unavailable = () => {
    n.title = 'Η σημείωση δεν φορτώθηκε. Δοκίμασε ξανά.';
    n.setAttribute('aria-label', n.title);
  };
  const {n, paint} = noteButton(passage, info, unavailable, null, {report, signal});
  insert(n);
  signal.addEventListener('abort', () => {
    n.remove();
    passage.classList.remove('ls-marked');
    for (const mark of passage.querySelectorAll('mark.ls-phrase')) mark.replaceWith(...mark.childNodes);
  }, {once:true});
  const row = await savedNote(info, passage.textContent);
  if (signal.aborted || scope !== noteScope() || !n.isConnected) return;
  paint(!!row, row?.marked, row?.phrase);
  return row;
}

// Resolve only a requested return in the current chapter. Never start, replay or
// grade an assessment to redisplay a passage from a student's personal list.
async function publishedText(lesson, id, slot) {
  const check = /^check-([1-6])/.exec(slot);
  if (check) {
    const item = lesson.querySelectorAll('.ls-acs-quiz .ls-check')[Number(check[1]) - 1];
    const original = item?.querySelector('summary')?.textContent.trim().replace(/^\d+\.\s*/, '');
    if (!original || !slot.endsWith('retry')) return original;
    const {retryPrompt} = await import('../../services/study-plan/pentalepto.mjs?v=9');
    return retryPrompt(id + '-check-' + check[1], original);
  }
  if (slot === 'retry') {
    const reviews = await fetch('content/saek/review-questions.json').then(r => r.json());
    return reviews[id]?.question;
  }
  const bank = await fetch('saek-exams-bank.json').then(r => r.json());
  const item = bank.items.find(q => q.id === id);
  return slot === 'answer' ? item?.answer : item?.question;
}

export async function returnRound(requested, lesson, course, number, scope) {
  const slots = ['question', 'answer', 'retry'];
  for (let i = 1; i <= 6; i++) slots.push('check-' + i, 'check-' + i + '-retry');
  const ids = await Promise.all(slots.map(slot => noteId(course, number, 'round-' + slot)));
  const slot = slots[ids.indexOf(requested)];
  if (!slot) return;
  const id = 'saek-' + course + '-' + number;
  const info = saekPoint(course, number, slot);
  const text = await publishedText(lesson, id, slot);
  const row = text && await savedNote(info, text);
  if (row?.returnId !== requested || scope !== noteScope() || !lesson.open || location.hash !== '#' + lesson.id) return;
  const panel = document.createElement('div');
  panel.className = 'round-return';
  const label = document.createElement('strong');
  label.textContent = info.chapter;
  const p = document.createElement('p');
  p.textContent = text;
  const tools = document.createElement('div');
  tools.className = 'ls-tools';
  const report = document.createElement('button');
  report.type = 'button';
  report.className = 'ls-report';
  report.textContent = 'Αναφορά λάθους';
  report.setAttribute('aria-label', 'Αναφορά λάθους · ' + info.chapter);
  const check = /^check-([1-6])/.exec(slot);
  const point = check ? {lesson:Number(number), paragraph:100 + Number(check[1])} : {question:id};
  const unavailable = () => { label.textContent = 'Δεν φορτώθηκε. Δοκίμασε ξανά.'; };
  report.addEventListener('click', () => import('../../services/report/report.mjs?v=11')
    .then(m => m.openReport(info.chapter, point)).catch(unavailable));
  const {n, paint} = noteButton(p, info, unavailable, report);
  tools.append(n, report);
  panel.append(label, p, tools);
  lesson.querySelector('.reader-paragraph')?.before(panel);
  paint(true, row.marked, row.phrase);
  revealNote(p);
}
