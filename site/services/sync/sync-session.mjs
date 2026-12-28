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
