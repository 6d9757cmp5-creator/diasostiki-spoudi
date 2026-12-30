// The last used case stays at the top level for the practice hub. All
// unfinished attempts share one tab key so account changes clear them together.
const KEY = 'ekab.cases.session.v1';
const context = () => localStorage.getItem('ekab.gs.context.v1');
const valid = row => row && typeof row.id === 'string' && Array.isArray(row.path) &&
  (row.path.length > 0 || row.paused === true) && row.path.length <= 500 &&
  row.path.every(i => Number.isSafeInteger(i) && i >= 0);
const entry = ({id, revision, path, paused}) => ({
  id, revision, context:context(), path, ...(paused === true ? {paused:true} : {})
});

function attempts() {
  const row = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  if (!row) return [];
  const current = context();
  const guest = row.context === undefined && current === null &&
    !localStorage.getItem('ekab.sync.owner.v1') && localStorage.getItem('ekab.account.session-hint') !== 'yes';
  if (!valid(row) || (row.context !== current && !guest)) {
    sessionStorage.removeItem(KEY);
    return [];
  }
  const {other, ...latest} = row;
  const rest = !guest && Array.isArray(other)
    ? other.filter(r=>valid(r) && r.context === current && r.id !== latest.id) : [];
  return [latest,...rest];
}

function write(rows) {
  if (!rows.length) return sessionStorage.removeItem(KEY);
  const [latest,...other] = rows.map(entry);
  if (other.length) latest.other = other;
  sessionStorage.setItem(KEY, JSON.stringify(latest));
}

export function forgetCase(id) {
  try {
    if (id) write(attempts().filter(r=>r.id !== id));
    else sessionStorage.removeItem(KEY);
  } catch { /* Optional tab storage. */ }
}

export function readCaseSession(id) {
  try {
    return attempts().find(row=>!id || row.id === id) || null;
  } catch { forgetCase(); return null; }
}

export function saveCaseSession(kase, path, paused = false) {
  if ((!path.length && !paused) || path.length > 500) return forgetCase(kase.id);
  try {
    const rest = attempts().filter(r=>r.id !== kase.id);
    write([{id:kase.id, revision:kase.revision, path, paused},...rest]);
  } catch { forgetCase(); }
}
