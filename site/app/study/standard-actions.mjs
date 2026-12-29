import { exerciseButton } from '../../services/report/lab-button.mjs?v=20';
import { noteButton } from './lesson-report.js?v=20261229-1';
import { noteScope, revealNote, takeReturn } from './note-return.mjs?v=2';

const groups = [
  ['U', '.gs-sub', 'Στόχος'],
  ['T', '.gs-subsection > p', 'Θεωρία'],
  ['B', '[data-section="B"]', 'Σύνοψη πρωτοκόλλου'],
  ['P', 'ol.gs-steps > li', 'Βήμα'],
  ['M', '.gs-pharm > li', 'Φαρμακολογία'],
  ['R', '[data-section="R"] > li', 'Κρίσιμο σημείο'],
  ['E', '[data-section="E"]', 'Σύνδεση με ΕΟΠΠΕΠ / ΣΑΕΚ'],
  ['K', '.gs-skill-list > li', 'Δεξιότητα'],
  ['O', '[data-section="O"]', 'Σταθμός'],
  ['S', '[data-section="S"]', 'Σενάριο'],
  ['C', '[data-section="C"] > li', 'Κριτήριο']
];

function unavailable(row) {
  if (row.querySelector('[role=status]')) return;
  const message = document.createElement('span');
  message.setAttribute('role','status');
  message.textContent = 'Η ενέργεια δεν φορτώθηκε. Δοκίμασε ξανά.';
  row.append(message);
}

export function snapshot(course = 'global') {
  return import('./lesson-notes.mjs?v=13').then(mod => mod.readPointNotes(course)).catch(() => null);
}

function sectionName(point, seminar) {
  if (seminar) return 'Σεμινάριο';
  if (point.startsWith('L-law-')) return 'Νομοθεσία';
  if (point.startsWith('L-pe-') || point.startsWith('L-ps-')) return 'Πρακτική ΕΟΠΠΕΠ';
  if (point.startsWith('L-ecg-')) return 'ΗΚΓ';
  if (point.startsWith('L-ph-')) return 'Φάρμακα';
  if (point.startsWith('L-cq-') || point.startsWith('L-t-')) return 'Επείγοντα';
  return 'Διεθνές πρότυπο';
}

export function studyPoint(row, point, label, returning, notes, seminar, signal) {
  attachStudyPoint(row, point, label, {returning, notes, seminar, signal});
}

export function attachStudyPoint(row, point, label, options) {
  const {returning, notes = snapshot(), seminar, signal, section, actionsHost = row} = options;
  const scope = noteScope();
  const wrapper = document.createElement(row.querySelector('div') ? 'div' : 'span');
  wrapper.className = 'gs-passage';
  wrapper.append(...row.childNodes);
  row.append(wrapper);
  const report = exerciseButton(wrapper, point, label);
  if (!report) return;
  row.dataset.studyPoint = point;
  const chapter = (section || sectionName(point, seminar)) + ' · ' + point + ' · ' + label;
  const info = {course:seminar ? 'seminar' : 'global', lesson:point, para:1, chapter, seminar, displayLabel:section ? label : undefined};
  const {n, paint, menu} = noteButton(wrapper, info, () => unavailable(row), report, {signal});
  const buttons = document.createElement('span');
  buttons.className = 'gs-actions';
  buttons.append(n, report);
  if (HTMLElement.prototype.showPopover) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'gs-more';
    more.setAttribute('aria-label','Σημείωση, επισήμανση ή αναφορά · ' + label);
    more.textContent = '⋯';
    more.onclick = menu;
    buttons.append(more);
    buttons.classList.add('gs-compact');
  }
  actionsHost.prepend(buttons);
  // Only lesson text is included in the note, never the buttons or the answer controls.
  const text = wrapper.textContent;
  notes.then(async read => {
    if (!read || scope !== noteScope()) return;
    const saved = await read(point, text);
    if (!saved || !wrapper.isConnected || scope !== noteScope() || wrapper.textContent !== text) return;
    paint(true, saved.marked, saved.phrase);
    if (returning && returning === saved.returnId) revealNote(wrapper);
  }).catch(() => {}); // The report remains usable when notes are unavailable.
}

export function studyPassages(article, lesson) {
  const notes = snapshot();
  const returning = takeReturn('global-standard.html#' + lesson);
  for (const [group, selector, label] of groups) {
    const items = article.querySelectorAll(selector);
    items.forEach((row, i) => {
      const where = label + (items.length > 1 ? ' ' + (i + 1) : '');
      studyPoint(row, 'G-' + lesson + '-' + group + (i + 1), where, returning, notes);
    });
  }
}

export function seminarPassages(course, unit) {
  const sections = [
    ['Theory','Βασική γνώση'], ['Priority','Προτεραιότητα'],
    ['Avoid','Προσοχή'], ['Case','Σενάριο']
  ];
  const notes = snapshot('seminar');
  const returning = takeReturn('seminar-prep.html?section=study&unit=' + (unit + 1) + '#' + course);
  sections.forEach(([name, label], index) => {
    const row = document.getElementById('seminarUnit' + name);
    const point = 'S1-' + course + '-W' + String(unit * 4 + index + 1).padStart(2, '0');
    studyPoint(row, point, 'Θεματική ' + (unit + 1) + ' · ' + label, returning, notes, course);
  });
}
