// A unit has four paragraphs. Each is the complete model answer for a written
// prompt. Retain the same bank ID regardless of the order of the mixed quiz.
export function seminarPassage(point) {
  const match = /^S1-(bls|pbls|ils|phtls|als)-W(0[1-9]|[1-3]\d|4[0-8])$/.exec(point);
  if (!match) return null;
  const unit = Math.ceil(Number(match[2]) / 4);
  const href = 'seminar-prep.html?section=study&unit=' + unit + '#' + match[1];
  return {course:match[1], unit, href};
}
