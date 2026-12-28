// Resolve from the same stable key as the editor. An edited title, selection or
// free-text note must never decide where the reader goes.
import {isSupplementary, supplementaryPoints} from '../../services/report/supplementary-points.mjs';
import {noteId} from './lesson-notes.mjs?v=10';

export function exerciseLink(id, slot) {
  if (!isSupplementary(id) || ![1, 2].includes(slot)) return '';
  const href = 'theory.html?mode=exam&section=practice&type=mcq&exercise=' + id;
  return slot === 2 ? href + '&view=explanation' : href;
}

export async function supplementaryLinks() {
  const links = new Map();
  await Promise.all(supplementaryPoints().map(async id => {
    for (const slot of [1, 2]) {
      links.set(await noteId('eoppep', id, slot), exerciseLink(id, slot));
    }
  }));
  return links;
}
