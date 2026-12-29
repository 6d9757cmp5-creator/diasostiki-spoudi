import {supplementaryPoints} from './supplementary-points.mjs';

// Derive a short key from the permanent bank ID. It must not depend on
// presentation order, a selected option or whether the attempt was correct.
const prefixes = new Map([
  ['ekab25','k'], ['erc25','r'], ['gcs-edu','g'], ['officialpilot','p'], ['study','s']
]);
const byId = new Map();
const byExercise = new Map();
for (const exercise of supplementaryPoints()) {
  const split = exercise.lastIndexOf('-');
  const prefix = prefixes.get(exercise.slice(0,split));
  if (!prefix) continue;
  const id = 'L-x-' + prefix + exercise.slice(split+1);
  const page = 'theory.html';
  const href = page + '?mode=exam&section=practice&type=mcq&exercise=' + exercise + '&view=explanation#' + id;
  const point = Object.freeze({id, page, exercise, href, explanation:true, supplementary:true});
  byId.set(id,point);
  byExercise.set(exercise,point);
}

export const explanationLocation = id => byId.get(id);
export const explanationFor = exercise => byExercise.get(exercise);
export const explanationPoints = () => [...byId.keys()];
