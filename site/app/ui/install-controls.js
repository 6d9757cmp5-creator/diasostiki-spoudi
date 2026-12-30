/* Shared install/update control: available on every page that loads updates.js. */
(() => {
  'use strict';
  if (document.querySelector('[data-ekab-install-controls]')) return;

  const nativeAndroid = Boolean(window.Capacitor?.isNativePlatform?.() && /android/i.test(navigator.userAgent));
  let apkUpdate = null;
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredPrompt = event; render(); });

  const style = document.createElement('style');
  style.textContent = `
    .ekab-install-fab{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:2147483000;border:0;border-radius:999px;padding:12px 16px;background:#153c54;color:#fff;box-shadow:0 8px 26px #0b223655;font:700 14px/1.1 system-ui,sans-serif;cursor:pointer}
    .ekab-install-panel{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:72px;z-index:2147483000;max-width:min(330px,calc(100vw - 32px));padding:16px;border:1px solid #b9c9d4;border-radius:16px;background:#fff;color:#123047;box-shadow:0 12px 34px #0b223633;font:14px/1.45 system-ui,sans-serif}
    .ekab-install-panel[hidden]{display:none}.ekab-install-panel p{margin:0 0 10px}.ekab-install-panel button,.ekab-install-panel a{display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:10px 12px;border:0;border-radius:10px;background:#153c54;color:#fff;text-align:center;text-decoration:none;font:700 14px system-ui,sans-serif;cursor:pointer}.ekab-install-panel .ekab-secondary{background:#e8f0f4;color:#153c54}
    @media(prefers-color-scheme:dark){.ekab-install-panel{background:#102332;color:#eef7fb;border-color:#416073}.ekab-install-panel .ekab-secondary{background:#294958;color:#eef7fb}}
  `;
  document.head.append(style);

  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'ekab-install-fab'; fab.dataset.ekabInstallControls = '1';
  fab.setAttribute('aria-expanded', 'false');
  const panel = document.createElement('section');
  panel.className = 'ekab-install-panel'; panel.hidden = true; panel.setAttribute('aria-label', 'Εγκατάσταση και ενημέρωση');
  document.body.append(fab, panel);

  fab.addEventListener('click', () => { panel.hidden = !panel.hidden; fab.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) render(); });

  async function checkAndroidRelease() {
    if (!nativeAndroid) return;
    try {
      const release = await fetch(new URL('tools/mobile/android-release.json?nocache=' + Date.now(), location.href), { cache: 'no-store' }).then(response => response.ok ? response.json() : null);
      const info = await window.Capacitor?.Plugins?.App?.getInfo?.();
      if (release?.version && release?.url && info?.version && release.version !== info.version) apkUpdate = release;
      render();
    } catch { /* The online PWA remains usable if release metadata is unavailable. */ }
  }

  function pwaAction() {
    if (deferredPrompt) return `<button id="ekabInstallPwa">Εγκατάσταση εφαρμογής</button>`;
    return `<p>Για iPhone: Safari → Κοινοποίηση → «Προσθήκη στην οθόνη αφετηρίας».</p>`;
  }
  function render() {
    const update = document.getElementById('updateBanner');
    const hasUpdate = update && !update.hidden;
    fab.textContent = hasUpdate ? '↻ Ενημέρωση' : '▣ Εφαρμογή';
    const parts = [];
    if (hasUpdate) parts.push('<button id="ekabApplyUpdate">Ενημέρωση τώρα</button>');
    if (!nativeAndroid) parts.push(pwaAction());
    if (nativeAndroid && apkUpdate) parts.push(`<p>Υπάρχει ενημέρωση για την εφαρμογή Android.</p><a href="${apkUpdate.url}" target="_blank" rel="noopener">Λήψη ενημέρωσης Android</a>`);
    if (nativeAndroid && !apkUpdate) parts.push('<p>Η σελίδα ενημερώνεται αυτόματα. Εδώ θα βλέπεις πότε υπάρχει ενημέρωση για την εφαρμογή Android.</p>');
    if (window.EkabMobileExperience) {
      const low = window.EkabMobileExperience.lowDataEnabled();
      const caps = window.EkabMobileExperience.capabilityStatus?.() || {};
      const mark = value => value === true ? '✓' : value === 'granted' ? '✓' : value === 'denied' ? 'Κλειστή' : '—';
      parts.push('<hr><p><b>Εργαλεία συσκευής</b></p>');
      parts.push(`<details class="ekab-permissions"><summary>Τι υποστηρίζει η συσκευή</summary><p class="small">Ειδοποιήσεις: ${mark(caps.notifications)} · Τοποθεσία: ${mark(caps.gps)} · Κάμερα/QR: ${mark(caps.camera && caps.qr)} · Χωρίς σύνδεση: ${mark(caps.offline)} · Κοινή χρήση: ${mark(caps.share)}</p><p class="small">Οι ειδοποιήσεις ενεργοποιούνται από τις ρυθμίσεις υπενθύμισης του λογαριασμού.</p></details>`);
      parts.push('<button class="ekab-secondary" id="ekabSharePage" data-haptic>Κοινοποίηση αυτής της σελίδας</button>');
      if (navigator.wakeLock?.request) parts.push('<button class="ekab-secondary" id="ekabWakeLock" data-haptic>Κράτησε την οθόνη ανοιχτή</button>');
      if ('BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia) parts.push('<button class="ekab-secondary" id="ekabScanQr" data-haptic>Σάρωση QR</button>');
      if (screen.orientation?.lock) parts.push('<button class="ekab-secondary" id="ekabPortrait" data-haptic>Κλείδωμα σε όρθια θέση</button>');
      parts.push(`<label style="display:block;margin-top:10px"><input id="ekabLowData" type="checkbox" ${low ? 'checked' : ''}> Λειτουργία χαμηλών δεδομένων</label>`);
    }
    parts.push('<button class="ekab-secondary" id="ekabCloseInstall">Κλείσιμο</button>');
    panel.innerHTML = parts.join('');
    panel.querySelector('#ekabApplyUpdate')?.addEventListener('click', () => document.getElementById('applyUpdate')?.click());
    panel.querySelector('#ekabInstallPwa')?.addEventListener('click', async () => { deferredPrompt?.prompt(); await deferredPrompt?.userChoice; deferredPrompt = null; render(); });
    panel.querySelector('#ekabSharePage')?.addEventListener('click', async () => { await window.EkabMobileExperience?.share({ title: document.title, url: location.href }); });
    panel.querySelector('#ekabWakeLock')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      const ok = await window.EkabMobileExperience?.requestWakeLock();
      button.textContent = ok ? 'Η οθόνη θα παραμείνει ανοιχτή ✓' : 'Δεν υποστηρίζεται σε αυτή τη συσκευή';
    });
    panel.querySelector('#ekabScanQr')?.addEventListener('click', async () => {
      const ok = await window.EkabMobileExperience?.scanQr();
      if (!ok) window.EkabBell?.add?.({ id: 'mobile:qr-unsupported', title: 'Η σάρωση κωδικού QR δεν είναι διαθέσιμη', body: 'Χρησιμοποίησε την κάμερα της συσκευής ή άνοιξε τον σύνδεσμο χειροκίνητα.' });
    });
    panel.querySelector('#ekabPortrait')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      const ok = await window.EkabMobileExperience?.lockOrientation('portrait-primary');
      button.textContent = ok ? 'Η οθόνη κλειδώθηκε σε όρθια θέση ✓' : 'Δεν υποστηρίζεται εδώ';
    });
    panel.querySelector('#ekabLowData')?.addEventListener('change', event => { window.EkabMobileExperience?.setLowData(event.currentTarget.checked); });
    panel.querySelector('#ekabCloseInstall')?.addEventListener('click', () => { panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); });
  }
  const observer = new MutationObserver(render);
  observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  render();
  void checkAndroidRelease();
})();
