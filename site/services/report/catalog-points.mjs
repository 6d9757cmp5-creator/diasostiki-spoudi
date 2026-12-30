// Number of published reminders per original question, in bank order.
// Keep each slot attached to its text. Append new slots, never reuse a retired one.
// The inventory test compares this list to the actual answer-derived reader output.
const slots = {
  A: [
    2,3,2,2,2,2,2,3,2,3,2,2,1,2,3,2,2,2,1,1,2,2,2,2,2,2,2,2,2,2,
    2,3,2,2,2,2,2,2,2,1,1,1,3,3,2,1,1,2,1,2,2,2,1,1,1,1,1,1,2,2,
    1,2,1,2,2,3,1,1,4,2,2,2,2,1,2,3,2,2,1,3,1,1,3,2,3,3,3,1,3,2,
    3,1,1,2,3,2,3,3,2,4,4,1,2,1,1
  ],
  B: [
    2,1,3,2,4,2,2,4,1,2,2,2,1,2,1,2,2,3,2,1,4,2,2,2,3,2,4,4,4,2,
    3,3,3,2,4,3,3,4,2,3,2,3,2,2,2,3,2,2,2,2,3,2,2,4,2,2,3,3,2,2,
    2,1,2,2,1,3,2,2,2,1,4,2,2,4,2,2,2,1,3,4,2,2,2,3,1,3,2,2,2,3,
    2,3,2,2,1,1,1,2,2,4,2,2,2,2,3,1,1,3,2,1,2,2,2,2,2,2,2,2,2,1,
    4,3,2,2,3,4,2,4,2,2,3,3,4,2,3,3,2,2,2,2,2,2,2,1,2,2,2,2,2,3,
    2,2,1,3,2,1,2,2,2,2,3,2,2,1,3,2,2,1,3,2,2,3,4,2,3,2,2,2,3,3,
    2,2,2,3,2,4,2,2,3,2,2,2,3,2,2,2,1,2,3,3,3,4,2,2,2,2,2,2,2
  ]
};

export function catalogPoint(question, index = 0) {
  if (typeof question !== 'string' || !/^EOP-[AB]-[0-9]{3}$/.test(question)) return;
  const group = question[4], number = question.slice(6);
  const count = slots[group][Number(number) - 1];
  if (!count || !Number.isInteger(index) || index < 0 || index > count) return;
  const suffix = index ? 's' + index : 'a';
  return 'L-e-' + group + number + '-' + suffix;
}

export function catalogLocation(id) {
  if (typeof id !== 'string') return;
  const match = /^L-e-([AB])([0-9]{3})-(a|s[1-9])$/.exec(id);
  if (!match) return;
  const question = 'EOP-' + match[1] + '-' + match[2];
  const index = match[3] === 'a' ? 0 : Number(match[3][1]);
  if (catalogPoint(question,index) !== id) return;
  const page = 'theory.html';
  return {id, question, index, page, exercise:index ? undefined : question, href:page + '?question=' + question + '#' + id};
}

export function catalogPoints() {
  const keys = [];
  for (const [group, counts] of Object.entries(slots)) {
    counts.forEach((count, i) => {
      const question = 'EOP-' + group + '-' + String(i+1).padStart(3,'0');
      for (let j=0; j<=count; j++) keys.push(catalogPoint(question,j));
    });
  }
  return keys;
}
