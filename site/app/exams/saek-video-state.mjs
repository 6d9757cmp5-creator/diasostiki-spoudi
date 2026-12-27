// R4-66. Keep only the playback position in this tab, for at most 12 hours.
const epoch = 'ekab.gs.context.v1';
const owner = 'ekab.sync.owner.v1';
const maxAge = 12 * 60 * 60 * 1000;

export function watchVideo(video, url, host) {
  const part = /\/v\/(\d\d-\d\d)\.mp4$/.exec(url)?.[1];
  if (!part) return () => {};
  const key = 'ekab.video.position.v1.' + part;
  const controller = new AbortController();
  const options = {signal: controller.signal};
  let context, account, ready = false, active = false, lastWrite = 0;
  let notice;
  try {
    context = localStorage.getItem(epoch);
    account = localStorage.getItem(owner);
  } catch { /* Playback is independent of storage. */ }

  function sameReader() {
    try {
      return context !== undefined && context === localStorage.getItem(epoch) &&
        account === localStorage.getItem(owner);
    } catch { return false; }
  }

  function clear() {
    try { sessionStorage.removeItem(key); } catch { /* Optional. */ }
  }

  function save() {
    if (!active || !ready || !sameReader() || !Number.isFinite(video.duration)) return;
    const time = video.currentTime;
    if (!Number.isFinite(time)) return;
    if (time <= 0 || time >= video.duration || video.ended) {
      clear();
      return;
    }
    lastWrite = Date.now();
    try {
      sessionStorage.setItem(key, JSON.stringify({context, time, at:lastWrite}));
    } catch { /* Private browsing and storage limits must not stop playback. */ }
  }

  function restore() {
    ready = true;
    if (!sameReader() || !Number.isFinite(video.duration)) return;
    let saved;
    try {
      saved = JSON.parse(sessionStorage.getItem(key));
    } catch { clear(); return; }
    if (!saved) return;
    const age = Date.now() - saved.at;
    if (saved.context !== context || !Number.isFinite(saved.at) || age < 0 || age > maxAge ||
        !Number.isFinite(saved.time) || saved.time <= 0 || saved.time >= video.duration) {
      clear();
      return;
    }
    try { video.currentTime = saved.time; } catch { /* A non-seekable stream can still play. */ }
  }

  function stop() {
    save();
    controller.abort();
    video.pause();
    notice?.remove();
  }

  function checkContext() {
    if (context === undefined || sameReader()) return;
    clear();
    active = false;
    stop();
    if (ready) video.currentTime = 0;
  }

  function failed() {
    if (notice || !host) return;
    save();
    ready = false;
    notice = document.createElement('span');
    notice.setAttribute('role','status');
    notice.append(' Το βίντεο δεν φορτώθηκε. ');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn secondary compact';
    retry.textContent = 'Δοκίμασε ξανά';
    retry.addEventListener('click', () => {
      notice.remove();
      notice = null;
      video.focus();
      video.load();
      video.play().catch(() => {});
    }, {once:true});
    notice.append(retry);
    host.append(notice);
  }

  video.addEventListener('error', failed, options);
  video.addEventListener('loadedmetadata', restore, options);
  video.addEventListener('playing', () => { active = true; }, options);
  video.addEventListener('timeupdate', () => {
    if (Date.now() - lastWrite >= 3000) save();
  }, options);
  video.addEventListener('seeked', save, options);
  video.addEventListener('pause', () => { save(); active = false; }, options);
  video.addEventListener('ended', () => { if (sameReader()) clear(); active = false; }, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }, options);
  window.addEventListener('pagehide', save, options);
  window.addEventListener('pageshow', checkContext, options);
  window.addEventListener('ekab:study-context', checkContext, options);
  window.addEventListener('storage', e => {
    if (!e.key || e.key === owner || e.key === epoch) checkContext();
  }, options);
  return stop;
}
