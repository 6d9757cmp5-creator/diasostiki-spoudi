/* Tab-local coordinates only. The answer remains in the existing attempt. */
function validRow(row) {
  if (!Array.isArray(row) || row.length !== 5) return false;
  const [start, end, direction, top, length] = row;
  return [start, end, length].every(Number.isSafeInteger) && start >= 0 && start <= end && end <= length &&
    ['backward', 'forward', 'none'].includes(direction) && Number.isFinite(top) && top >= 0;
}
function readPositions(key, attempt) {
  const positions = {};
  try {
    const snapshot = JSON.parse(sessionStorage.getItem(key));
    if (snapshot?.start !== attempt.startedAt) return positions;
    const count = attempt.topics?.length ?? 1;
    for (let i = 0; i < count; i++) {
      const row = snapshot.positions?.[i];
      if (validRow(row)) positions[i] = row;
    }
  } catch { /* Missing or disabled storage. */ }
  return positions;
}

export function answerPosition(key, attempt, area) {
  const cursorKey = key + '.positions';
  const positions = readPositions(cursorKey, attempt);
  const slot = () => attempt.at ?? 0;
  const events = new AbortController();
  const options = {signal:events.signal};
  function remember() {
    if (attempt.done || !area.isConnected || events.signal.aborted) return;
    positions[slot()] = [area.selectionStart, area.selectionEnd, area.selectionDirection,
      Math.max(0, area.scrollTop), area.value.length];
    try {
      sessionStorage.setItem(cursorKey, JSON.stringify({start:attempt.startedAt, positions}));
    } catch { /* The exam also works without tab storage. */ }
  }
  function restore() {
    const row = positions[slot()];
    if (!row || row[4] !== area.value.length) {
      area.setSelectionRange(0, 0);
      area.scrollTop = 0;
      return;
    }
    area.setSelectionRange(row[0], row[1], row[2]);
    area.scrollTop = row[3];
  }
  for (const event of ['blur', 'select', 'keyup', 'pointerup', 'scroll']) area.addEventListener(event, remember, options);
  window.addEventListener('pagehide', remember, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) remember(); }, options);
  return {remember, restore, stop:() => events.abort()};
}

export function clearPosition(key) {
  try { sessionStorage.removeItem(key + '.positions'); } catch { /* Optional tab state. */ }
}
