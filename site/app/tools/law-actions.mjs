import { studyPoint, snapshot } from '../study/standard-actions.mjs?v=10';
import { takeReturn } from '../study/note-return.mjs?v=1';
import { lawLocation, lawPoint } from '../../services/report/law-points.mjs';

export function lawActions(cards, signal) {
  const notes = snapshot();
  for (const card of cards) {
    const archive = card.classList.contains('law-item');
    const label = card.querySelector(archive ? '.law-title' : '.act-card-title').textContent;
    const sections = archive ? [['.law-content p', 'topic', '']] : [
      ['.act-summary', 'summary', ' · Σύνοψη'],
      ['.act-limits', 'limits', ' · Προϋποθέσεις και όρια']
    ];
    for (const [selector, part, suffix] of sections) {
      const row = card.querySelector(selector);
      const id = lawPoint(card.dataset.reference, part);
      if (!id || !row || row.dataset.studyPoint) continue;
      const {href} = lawLocation(id);
      row.id = id;
      studyPoint(row, id, label + suffix, takeReturn(href), notes, undefined, signal);
    }
  }
}

export function linkTarget(hash) {
  return lawLocation(hash.slice(1));
}
