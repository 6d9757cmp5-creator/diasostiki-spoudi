import { FORMATS } from './core.mjs';

const key = 'ekab.examsim.history.v1';

// The six practical sheets have six or seven steps. Never infer a pass from the flag alone.
export function fullSheet(row, now = Date.now()) {
  return row?.type === 'practical' && row.passed === true && [6,7].includes(row.total) &&
    row.covered === row.total && Number.isSafeInteger(row.date) &&
    row.date >= Date.UTC(2000,0,1) && row.date <= now;
}

// The original storage key is shared with progress and certificates. Bound
// each type independently and preserve the first passing written attempt.
export function recordAttempt(rows, entry, now = Date.now()) {
  if (!Array.isArray(rows) || !['saek','eoppep','practical'].includes(entry.type) ||
      !Number.isSafeInteger(entry.date) || entry.date <= 0) throw Error('Invalid simulation history');
  const same = row => row?.type === entry.type;
  const kept = rows.filter(row => !same(row) || row.date !== entry.date);
  const next = kept.findIndex(row => row?.date > entry.date);
  kept.splice(next < 0 ? kept.length : next, 0, entry);
  const attempts = kept.filter(same).sort((a,b) => b.date - a.date);
  const recent = new Set(attempts.slice(0, 50));
  if (entry.type === 'practical') {
    const first = attempts.reverse().find(r => fullSheet(r,now));
    if (first) recent.add(first);
  } else {
    const preserved = new Set();
    for (const row of attempts.reverse()) {
      if (!Number.isInteger(row.grade) || row.grade < FORMATS[entry.type].pass || row.grade > 20 ||
          !Number.isSafeInteger(row.date) || row.date < Date.UTC(2000,0,1) || row.date > now) continue;
      const scope = entry.type === 'saek' && ['Α','Β','Γ','Δ','all'].includes(row.semester) ? row.semester : 'original';
      if (preserved.has(scope)) continue;
      preserved.add(scope);
      recent.add(row);
    }
  }
  return kept.filter(row => !same(row) || recent.has(row));
}

export function storeAttempt(entry, storage) {
  try {
    storage ??= localStorage;
    const rows = JSON.parse(storage.getItem(key) || '[]');
    storage.setItem(key, JSON.stringify(recordAttempt(rows, entry)));
    return true;
  } catch {
    return false;
  }
}

// The current answers and the completed-attempt history are separate records.
export function saveProgress(name, value, doc = document) {
  const prior = doc.getElementById('simStorageWarning');
  try {
    localStorage.setItem(name, JSON.stringify(value));
    prior?.remove();
  } catch {
    if (prior) return;
    const warning = doc.createElement('p');
    warning.id = 'simStorageWarning';
    warning.setAttribute('role', 'alert');
    warning.textContent = 'Οι τελευταίες αλλαγές δεν αποθηκεύτηκαν. Κράτησε αντίγραφο των απαντήσεων πριν φύγεις από τη σελίδα.';
    doc.getElementById('sim')?.before(warning);
  }
}
