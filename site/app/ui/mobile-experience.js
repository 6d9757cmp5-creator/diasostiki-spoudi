/* EKAB Σπουδή — shared progressive mobile capabilities.
   Every feature is opt-in/feature-detected so desktop and older browsers remain usable. */
(() => {
  'use strict';
  if (window.EkabMobileExperience) return;

  const LOW_DATA = 'ekab.mobile.low-data.v1';
  let wakeLock = null;

  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

  function lowDataEnabled() { return read(LOW_DATA) === '1'; }
  function setLowData(enabled) {
    const value = Boolean(enabled);
    write(LOW_DATA, value ? '1' : '0');
    document.documentElement.dataset.lowData = value ? 'true' : 'false';
    // Never defer visible images or core lesson content: low-data must not make navigation feel slower.
    document.querySelectorAll('video:not([data-low-data-essential])').forEach(node => { if (value) { node.preload = 'none'; node.autoplay = false; } });
    window.dispatchEvent(new CustomEvent('ekab:low-data-changed', { detail: { enabled: value } }));
    return value;
  }

  function haptic(pattern = 10) {
    if (document.documentElement.hasAttribute('data-lite') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    if (typeof navigator.vibrate !== 'function') return false;
    try { return navigator.vibrate(pattern); } catch { return false; }
  }

  async function requestWakeLock() {
    if (!navigator.wakeLock?.request) return false;
    try { wakeLock = await navigator.wakeLock.request('screen'); return true; } catch { return false; }
  }

  async function releaseWakeLock() {
    try { await wakeLock?.release(); } catch {}
    wakeLock = null;
  }

  async function lockOrientation(type = 'portrait-primary') {
    if (!screen.orientation?.lock) return false;
    try { await screen.orientation.lock(type); return true; } catch { return false; }
  }

  async function scanQr() {
    if (!navigator.mediaDevices?.getUserMedia || !('BarcodeDetector' in window)) return false;
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    const video = document.createElement('video');
    const panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:#071923ee;display:grid;place-items:center;padding:20px';
    const box = document.createElement('div'); box.style.cssText = 'width:min(520px,100%);background:#fff;border-radius:16px;padding:14px;color:#102a43';
    const title = document.createElement('h2'); title.textContent = 'Σάρωση QR';
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Κλείσιμο'; close.style.cssText = 'padding:10px 14px;border:0;border-radius:10px;background:#153c54;color:#fff;font-weight:700';
    video.autoplay = true; video.playsInline = true; video.style.cssText = 'width:100%;border-radius:12px;background:#000';
    box.append(title, video, close); panel.append(box); document.body.append(panel);
    let stream; let stopped = false;
    const finish = () => { stopped = true; stream?.getTracks().forEach(track => track.stop()); panel.remove(); };
    close.addEventListener('click', finish);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      video.srcObject = stream;
      const loop = async () => {
        if (stopped) return;
        try {
          const codes = await detector.detect(video);
          const value = codes[0]?.rawValue;
          if (value) {
            let incident = null;
            try {
              const parsed = new URL(value);
              if (parsed.protocol === 'ekab-incident:') {
                const caseId = parsed.hostname || parsed.pathname.replace(/^\/+/, '');
                const topicId = parsed.searchParams.get('topic') || 'capture';
                if (/^[a-z0-9-]+$/i.test(caseId) && /^[a-z0-9-]+$/i.test(topicId)) incident = { caseId, topicId, raw: value };
              }
            } catch {}
            if (incident) {
              finish();
              window.dispatchEvent(new CustomEvent('ekab:incident-qr', { detail: incident }));
              return;
            }
            let target; try { target = new URL(value, location.href); } catch { target = null; }
            if (target && ['http:', 'https:'].includes(target.protocol)) { finish(); location.href = target.href; return; }
          }
        } catch {}
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      return true;
    } catch { finish(); return false; }
  }

  async function share(data = {}) {
    const payload = { title: data.title || document.title, text: data.text || '', url: data.url || location.href };
    if (navigator.share) { await navigator.share(payload); return true; }
    try { await navigator.clipboard.writeText([payload.title, payload.text, payload.url].filter(Boolean).join('\n')); return 'copied'; } catch { return false; }
  }

  async function setBadge(count = 0) {
    if (typeof navigator.setAppBadge !== 'function' && typeof navigator.clearAppBadge !== 'function') return false;
    try { if (count > 0) await navigator.setAppBadge(count); else await navigator.clearAppBadge(); return true; } catch { return false; }
  }

  function showNetworkNotice(online) {
    let node = document.getElementById('ekab-network-status');
    if (!node) {
      node = document.createElement('div'); node.id = 'ekab-network-status'; node.setAttribute('role', 'status');
      node.style.cssText = 'position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:2147482999;padding:10px 14px;border-radius:12px;background:#102a43;color:#fff;text-align:center;font:600 14px system-ui;box-shadow:0 6px 20px #0003';
      document.body.append(node);
    }
    node.textContent = online ? 'Η σύνδεση επανήλθε.' : 'Είσαι εκτός σύνδεσης. Οι τοπικές λειτουργίες παραμένουν διαθέσιμες.';
    node.hidden = false;
    clearTimeout(node._hideTimer);
    if (online) node._hideTimer = setTimeout(() => { node.hidden = true; }, 3500);
  }

  function handleSharedContent() {
    const query = new URLSearchParams(location.search);
    const shared = query.get('shared-title') || query.get('title') || query.get('text') || query.get('url');
    if (!shared) return;
    const add = () => { if (!window.EkabBell?.add) return false; window.EkabBell.add({ id: 'share:' + Date.now(), title: 'Περιεχόμενο από κοινοποίηση', body: [query.get('title'), query.get('text'), query.get('url')].filter(Boolean).join(' · ').slice(0, 260), href: query.get('url') || '' }); return true; };
    if (!add()) setTimeout(add, 1200);
  }

  function capabilityStatus() {
    return {
      notifications: 'Notification' in window ? Notification.permission : 'unsupported',
      push: 'serviceWorker' in navigator && 'PushManager' in window,
      gps: 'geolocation' in navigator,
      camera: Boolean(navigator.mediaDevices?.getUserMedia),
      qr: 'BarcodeDetector' in window,
      wakeLock: Boolean(navigator.wakeLock?.request),
      share: Boolean(navigator.share || navigator.clipboard?.writeText),
      offline: 'serviceWorker' in navigator && 'caches' in window
    };
  }

  function start() {
    document.documentElement.dataset.lowData = lowDataEnabled() ? 'true' : 'false';
    if (lowDataEnabled()) setLowData(true);
    document.addEventListener('click', event => {
      if (!event.isTrusted || event.target.closest('[disabled],[aria-disabled="true"]')) return;
      const touch = event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents;
      if (event.target.closest('[data-haptic]') || (touch && event.target.closest('button,a[href],summary,[role="button"]'))) haptic();
    }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wakeLock && !wakeLock.released) void requestWakeLock(); });
    addEventListener('offline', () => showNetworkNotice(false));
    addEventListener('online', () => showNetworkNotice(true));
    handleSharedContent();
  }

  window.EkabMobileExperience = Object.freeze({ lowDataEnabled, setLowData, haptic, requestWakeLock, releaseWakeLock, lockOrientation, scanQr, share, setBadge, capabilityStatus });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
