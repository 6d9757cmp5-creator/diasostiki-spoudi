import {practicalPoints, practicalNote} from '../../tools/exam-sim/practical-points.mjs?v=1';
// Resolve from the same stable key as the editor. An edited title, selection or
// free-text note must never decide where the reader goes.
import {isSupplementary, supplementaryPoints} from '../../services/report/supplementary-points.mjs';
import {noteId} from './lesson-notes.mjs?v=12';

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

export async function allExerciseLinks() {
  const links = await supplementaryLinks();
  await Promise.all(practicalPoints().map(async point => {
    for (let index = 0; index <= point.steps; index++) {
      const {course, lesson, para} = practicalNote(point, index);
      links.set(await noteId(course, lesson, para), point.href);
    }
  }));
  return links;
}
