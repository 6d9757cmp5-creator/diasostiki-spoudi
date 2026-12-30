// Progress and PDF storage belong to this browser, so switching accounts
// must share a lock with synchronisation and recovery in every open tab.
export function syncSession({userId, owner, current, locks}) {
  const lifetime = new AbortController();
  const {signal} = lifetime;
  function live() {
    if (signal.aborted) throw new Error('sync-stopped');
  }
  function unchanged(expectedOwner) {
    live();
    if (owner() !== expectedOwner) throw new Error('account-changed');
  }
  async function verify(expectedOwner) {
    unchanged(expectedOwner);
    let timer, cancel;
    const interrupted = new Promise((_,reject) => {
      cancel = () => reject(new Error('sync-stopped'));
      signal.addEventListener('abort',cancel,{once:true});
      timer = setTimeout(() => reject(new Error('account-timeout')),10000);
    });
    let account;
    try { account = await Promise.race([current(),interrupted]); }
    finally {
      clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
    }
    unchanged(expectedOwner);
    if (!userId || account?.$id !== userId || account.status === false) throw new Error('account-changed');
  }
  async function exclusive(run) {
    live();
    if (!locks) throw new Error('locks-unavailable');
    return locks.request('ekab-cloud-sync-device', {signal}, () => {
      live();
      return run();
    });
  }
  return {signal, verify, unchanged, exclusive, stop:() => lifetime.abort()};
}

// The other tab only signals a change. The device lock and the saved
// setting for this owner decide whether synchronization can resume.
export function watchSyncSetting(session, userId, read, apply, Channel = globalThis.BroadcastChannel) {
  async function refresh() {
    try {
      session.unchanged(userId);
      await session.exclusive(async () => {
        session.unchanged(userId);
        const saved = await read(userId);
        session.unchanged(userId);
        apply(saved.enabled === true);
      });
    } catch { /* Leave the local controls alone if the session changed or storage is unavailable. */ }
  }

  let channel;
  if (Channel && !session.signal.aborted) {
    try {
      channel = new Channel('ekab-sync-setting');
      channel.onmessage = refresh;
      session.signal.addEventListener('abort', () => channel.close(), {once:true});
    } catch { /* Returning to the tab also checks the setting. */ }
  }
  function notify() {
    if (session.signal.aborted) return;
    try { channel?.postMessage('changed'); } catch { /* The saved setting still applies. */ }
  }
  return {notify, refresh};
}

// Save the baseline of the values already applied to local storage before
// any more network requests. PDF records still describe the previous
// inventory until the independent document transaction has succeeded.
export function appliedProgress(state, entries, visible) {
  const withLocalPdfs = (next, previous) => {
    const values = { ...next };
    for (const key of Object.keys(values)) if (key.startsWith('p:')) delete values[key];
    for (const [key, value] of Object.entries(previous)) {
      if (key.startsWith('p:')) values[key] = value;
    }
    return values;
  };
  return {
    ...state,
    entries: withLocalPdfs(entries, state.entries),
    view: withLocalPdfs(visible, state.view),
  };
}

// A restored document can have the same size, date and bytes as a deleted one.
// Neither an old cache nor a previously published record revives its cloud file.
export async function pdfUploadRecord(cached, entry, stamp, digest) {
  const available = id => id && !entry?.retired?.includes(id);
  if (cached?.stamp === stamp && available(cached.fileId)) return cached;
  const hash = await digest();
  const previous = entry?.v;
  if (previous?.hash === hash && available(previous.fileId)) {
    return {stamp, hash, fileId:previous.fileId};
  }
  return {stamp, hash};
}

// Compare the local PDF inventory after an upload with the snapshot just sent.
// Only manifest metadata is needed here. Never read or duplicate the file body.
export function samePdfInventory(visible, documents) {
  const count = Object.keys(visible).filter(key => key.startsWith('p:')).length;
  return count === documents.length && documents.every(doc => {
    const saved = visible['p:' + doc.id];
    return saved && saved.size === doc.blob.size && saved.created === doc.created &&
      saved.name === doc.name && saved.course === doc.course && saved.semester === doc.semester;
  });
}

// A successful request alone does not confirm the requested file was stored.
// Older storage responses may omit both chunk counts.
export function sameUpload(receipt, id, file) {
  if (!receipt || receipt.$id !== id || receipt.name !== file.name || receipt.sizeOriginal !== file.size) return false;
  const {chunksTotal, chunksUploaded} = receipt;
  if (chunksTotal === undefined && chunksUploaded === undefined) return true;
  return Number.isSafeInteger(chunksTotal) && chunksTotal > 0 && chunksUploaded === chunksTotal;
}
