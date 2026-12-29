import { snapshot, studyPoint } from './standard-actions.mjs?v=22';
import { takeReturn, revealNote } from './note-return.mjs?v=3';
import { topicHref } from '../../services/report/urgent-points.mjs';

export function topicActions(list, signal) {
  const notes = snapshot();
  for (const card of list.querySelectorAll('.topic')) {
    const point = 'L-t-' + card.dataset.topic;
    const href = topicHref(point);
    if (!href) continue;
    const row = card.querySelector('p:last-of-type');
    studyPoint(row, point, card.querySelector('h3').textContent, takeReturn(href), notes, undefined, signal);
    if (location.search + location.hash === href.slice('protocols.html'.length) + '#' + point) {
      revealNote(row.querySelector('.gs-passage'));
    }
  }
}

// Display order differs from the original unit. Share its note and report ID.
const sections = [
  [':scope > p', 2, 'Προτεραιότητα'],
  ['details > p:first-of-type', 1, 'Βασική γνώση'],
  ['.alg-warn', 3, 'Προσοχή']
];
export function algorithmActions(root, course, signal, requested) {
  const notes = snapshot('seminar');
  root.querySelectorAll('.alg-card').forEach((card, index) => {
    for (const [selector, offset, label] of sections) {
      const row = card.querySelector(selector);
      const point = 'S1-' + course + '-W' + String(index * 4 + offset).padStart(2, '0');
      if (!row) continue;
      studyPoint(row, point, 'Θεματική ' + (index + 1) + ' · ' + label, null, notes, course, signal);
      if (point === requested) revealNote(row.querySelector('.gs-passage'));
    }
  });
}
