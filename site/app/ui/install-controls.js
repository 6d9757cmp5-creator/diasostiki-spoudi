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
    if (deferredPrompt) return `<button id="ekabInstallPwa">Εγκατάσταση PWA</button>`;
    return `<p>Για iPhone: Safari → Κοινοποίηση → «Προσθήκη στην οθόνη αφετηρίας».</p>`;
  }
  function render() {
    const update = document.getElementById('updateBanner');
    const hasUpdate = update && !update.hidden;
    fab.textContent = hasUpdate ? '↻ Ενημέρωση' : '▣ Εφαρμογή';
    const parts = [];
    if (hasUpdate) parts.push('<button id="ekabApplyUpdate">Ενημέρωση τώρα</button>');
    if (!nativeAndroid) parts.push(pwaAction());
    if (nativeAndroid && apkUpdate) parts.push(`<p>Υπάρχει νέα έκδοση APK <b>v${apkUpdate.version}</b>.</p><a href="${apkUpdate.url}" target="_blank" rel="noopener">Ενημέρωση APK</a>`);
    if (nativeAndroid && !apkUpdate) parts.push('<p>Η online εφαρμογή ενημερώνεται αυτόματα. Θα εμφανιστεί εδώ ειδοποίηση όταν υπάρχει νέα native έκδοση APK.</p>');
    parts.push('<button class="ekab-secondary" id="ekabCloseInstall">Κλείσιμο</button>');
    panel.innerHTML = parts.join('');
    panel.querySelector('#ekabApplyUpdate')?.addEventListener('click', () => document.getElementById('applyUpdate')?.click());
    panel.querySelector('#ekabInstallPwa')?.addEventListener('click', async () => { deferredPrompt?.prompt(); await deferredPrompt?.userChoice; deferredPrompt = null; render(); });
    panel.querySelector('#ekabCloseInstall')?.addEventListener('click', () => { panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); });
  }
  const observer = new MutationObserver(render);
  observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  render();
  void checkAndroidRelease();
})();
