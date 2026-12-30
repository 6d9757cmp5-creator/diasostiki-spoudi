// The hub and the exercise use the same tab-local path. Store the random
// study context, never the account identifier, prompts or answers as text.
const KEY = 'ekab.cases.session.v1';
const context = () => localStorage.getItem('ekab.gs.context.v1');

export function forgetCase() {
  try { sessionStorage.removeItem(KEY); } catch { /* Optional tab storage. */ }
}

export function readCaseSession() {
  try {
    const row = JSON.parse(sessionStorage.getItem(KEY));
    if (!row) return null;
    const current = context();
    // An older path has no context. Keep it only for a never-signed-in guest.
    const guest = row.context === undefined && current === null &&
      !localStorage.getItem('ekab.sync.owner.v1') && localStorage.getItem('ekab.account.session-hint') !== 'yes';
    if ((row.context === current || guest) && Array.isArray(row.path) &&
        row.path.length > 0 && row.path.length <= 500 &&
        row.path.every(i => Number.isSafeInteger(i) && i >= 0)) return row;
  } catch { /* Corrupt or unavailable storage. */ }
  forgetCase();
  return null;
}

export function saveCaseSession(kase, path) {
  if (!path.length || path.length > 500) return forgetCase();
  try {
    sessionStorage.setItem(KEY, JSON.stringify({
      id:kase.id, revision:kase.revision, context:context(), path
    }));
  } catch { forgetCase(); }
}
