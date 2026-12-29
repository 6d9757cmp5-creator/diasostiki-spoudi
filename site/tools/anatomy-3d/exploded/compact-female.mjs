// The viewer addresses female parts by 100000 + their position in the final array.
// Move each report code with its part, never with the slot that it used to occupy.
export function compactFemale(atlas) {
  const {female,points} = atlas;
  if (!Array.isArray(female) || !female.some(p => p[0] === 'kidney capsule')) return 0;
  const kept = [];
  const next = Object.fromEntries(Object.entries(points).filter(([index]) => Number(index) < 100000));
  for (const [i,part] of female.entries()) {
    if (/^(left|right) kidney$/i.test(part[0])) continue;
    const point = points[100000 + i];
    if (point) next[100000 + kept.length] = point;
    kept.push(part);
  }
  const removed = female.length - kept.length;
  if (removed) {
    atlas.female = kept;
    atlas.points = next;
  }
  return removed;
}
