// Compare the names separately so a short bone name wins over a muscle
// or nerve that only mentions it. Preserve all partial results and keys.
export const plain = text => text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ς/g,'σ');

const withoutSide = value => value.replace(/^(?:αριστεροσ|αριστερη|αριστερο|δεξιοσ|δεξια|δεξιο|left|right) /,'');

function matchRank(hit, phrase) {
  const name = plain(hit.name);
  const english = hit.text.slice(name.length).trim();
  if (name === phrase || english === phrase) return 0;
  const bone = phrase+' οστο';
  const base = withoutSide(name);
  if (name === bone || base === phrase || base === bone || withoutSide(english) === phrase) return 1;
  if ((' '+hit.text+' ').includes(' '+phrase+' ')) return 2;
  return 3;
}

export function searchAtlas(index, words) {
  const phrase = words.join(' ');
  if (!phrase) return [];
  const buckets = [[],[],[],[]];
  for (const hit of index) {
    if (words.every(word => hit.text.includes(word))) buckets[matchRank(hit,phrase)].push(hit);
  }
  return buckets.flat();
}
