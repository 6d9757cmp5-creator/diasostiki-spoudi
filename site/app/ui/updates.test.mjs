import { existsSync, readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = new URL('./updates.js', import.meta.url);
const published = new URL('../../updates.js', import.meta.url);
const script = readFileSync(existsSync(source) ? source : published, 'utf8');

function loadAssets(page, scriptSrc, baseURI = page, fetch, load) {
  const elements = [];
  const handlers = new Map();
  const append = element => elements.push(element);
  const document = {
    currentScript: scriptSrc ? { src: scriptSrc } : null,
    baseURI,
    readyState: 'loading',
    addEventListener(name, callback) {
      handlers.set(name, [...(handlers.get(name) || []), callback]);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    createElement: tag => ({ tag, dataset: {} }),
    head: { append, appendChild: append },
    body: { append },
    scripts: []
  };
  const window = {};
  runInNewContext(load ? script.replaceAll('import(', 'load(') : script,
    { URL, location: new URL(page), document, window, fetch, load, setTimeout });
  return { elements, handlers, document, updates:window.EkabUpdates };
}

test('a failed account import retries on demand and shares the next request', async () => {
  const base = 'https://example.test/ekab-spoudi/';
  const attempts = [];
  const account = { initAccountUI() {} };
  const load = async url => {
    if (new URL(url).pathname.endsWith('/appwrite-client.js')) return { startAppwrite() {} };
    attempts.push(url);
    if (attempts.length < 3) throw new Error('offline');
    return account;
  };
  const { updates } = loadAssets(base, base + 'updates.js', 'https://other.test/', undefined, load);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(attempts.length, 1);
  const original = new URL(attempts[0]);
  assert.equal(original.origin + original.pathname, base + 'account-ui.js');
  assert.ok(original.searchParams.has('app'));
  assert.ok(!original.searchParams.has('retry'));
  await assert.rejects(updates.loadAccount(), /offline/);
  const retry = updates.loadAccount();
  assert.equal(retry, updates.loadAccount());
  assert.equal(await retry, account);
  assert.equal(await updates.loadAccount(), account);
  assert.deepEqual(attempts, [original.href, original.href + '&retry=1', original.href + '&retry=2']);
});

test('menu retries wait for the activating click to finish before replay', async () => {
  const base = 'https://example.test/ekab-spoudi/';
  let dialog;
  let clicks = 0;
  let activating = true;
  const account = { initAccountUI() { dialog = { open: false }; } };
  const load = async url => url.includes('appwrite-client.js') ? new Promise(() => {}) : account;
  const { updates, handlers, document } = loadAssets(base, base + 'updates.js', base, undefined, load);
  await updates.loadAccount();
  document.getElementById = id => id === 'accountDialog' ? dialog : null;
  const trigger = {
    isConnected: true, setAttribute() {}, removeAttribute() {},
    click() { if (!activating) clicks++; }
  };
  const e = { target: { closest: () => trigger }, preventDefault() {} };
  setTimeout(() => { activating = false; }, 0);
  await Promise.all(handlers.get('click').map(handler => handler(e)));
  assert.equal(clicks, 1);
});

test('published entry loads the same assets under the Pages subdirectory', () => {
  const base = 'https://example.test/ekab-spoudi/';
  const { elements } = loadAssets(base + 'index.html', base + 'updates.js?v=3');
  assert.deepEqual(elements.filter(e => e.tag === 'script').map(e => e.src), [
    base + 'global-tools.js?v=20261228-16',
    base + 'notes-panel.js?v=27.1.129',
    base + 'app/progress/activity-time.js?v=20261227-3',
    base + 'app/progress/progress.js?v=20261223-1',
    base + 'app/ui/install-controls.js?v=2',
    base + 'app/ui/mobile-experience.js?v=2',
    base + 'app/home/ekab-first-run.js',
    base + 'navigation.js?v=20261229-21',
    base + 'app/media/classroom-images.js?v=3'
  ]);
});

test('course loader keeps the app root even when the document base differs', () => {
  const base = 'https://example.test/ekab-spoudi/';
  const { elements, handlers, document } = loadAssets(
    base + 'saek-course-01.html', base + 'app/ui/updates.js', base + 'nested/'
  );
  document.currentScript = null;
  handlers.get('DOMContentLoaded').at(-1)();
  const config = elements.find(e => e.dataset.saekSeriesAuto === 'config');
  config.onload();
  assert.equal(config.src, base + 'app/exams/saek-videos.js');
  assert.equal(elements.at(-1).src, base + 'app/exams/saek-course-series.js?v=27.1.624');
});

test('an entry outside the page origin cannot configure the asset loaders', () => {
  const { elements } = loadAssets('https://example.test/index.html', 'https://assets.example.test/updates.js');
  assert.deepEqual(elements, []);
});

test('a same-origin local preview works without a repository path prefix', () => {
  const { elements } = loadAssets('http://127.0.0.1:8799/index.html', 'http://127.0.0.1:8799/updates.js');
  assert.equal(elements.find(e => e.dataset.ekabGlobalTools === '').href, 'http://127.0.0.1:8799/styles/global-tools.css?v=27.1.130');
});

test('the built-in version matches version.json', () => {
  const site = existsSync(new URL('../../version.json', import.meta.url)) ? new URL('../../version.json', import.meta.url) : new URL('./version.json', import.meta.url);
  const { version } = JSON.parse(readFileSync(site, 'utf8'));
  assert.equal(script.match(/const CURRENT='([^']+)'/)[1], version, 'Update CURRENT in app/ui/updates.js together with version.json');
});

test('direct and auto-loaded SAEK media use the offline versions', () => {
  const base = 'https://example.test/ekab-spoudi/';
  const {elements,handlers} = loadAssets(base+'saek-course-10.html',base+'updates.js');
  handlers.get('DOMContentLoaded').at(-1)();
  elements.find(e => e.dataset.saekSeriesAuto === 'config').onload();
  const sourceTree = existsSync(source);
  const worker = sourceTree ? '../../workers/offline/service-worker.js' : '../../sw.js';
  const pages = sourceTree ? '../../pages/source/saek/' : '../../';
  const sw = readFileSync(new URL(worker,import.meta.url),'utf8');
  const media = elements.filter(e=>e.dataset.saekSeriesAuto).map(e=>(e.src||e.href).slice(base.length));
  assert.equal(media.length,3);
  for(const path of media) assert.ok(sw.includes('"./'+path+'"'),path);
  for(let n=1;n<=20;n++){
    const page = 'saek-course-'+String(n).padStart(2,'0')+'.html';
    const html = readFileSync(new URL(pages+page,import.meta.url),'utf8');
    const direct = html.includes('app/exams/saek-course-series.js');
    if(direct) for(const path of media) assert.ok(html.includes('"'+path+'"'),page+' '+path);
    else assert.match(html,/src="updates\.js\?v=[^"]+"/);
  }
});

test('manual update messages describe the next step without exposing build numbers or errors', async () => {
  const elements = new Map(['updateBanner','updateDescription','applyUpdate','applyAccountUpdate','updateCheckStatus'].map(id => [
    id, { hidden:true, dataset:{}, setAttribute(name) { if (name === 'hidden') this.hidden=true; } }
  ]));
  const page = new URL('https://example.test/ekab-spoudi/index.html');
  let release;
  const fetch = async () => ({ok:true, json:async () => ({version:release})});
  const { updates, document } = loadAssets(page.href, new URL('updates.js', page).href, page.href, fetch);
  document.getElementById = id => elements.get(id);
  const status = elements.get('updateCheckStatus');
  const banner = elements.get('updateBanner');
  release = '999999.0.0';
  await updates.check();
  assert.equal(banner.hidden, false);
  assert.equal(banner.dataset.release, release);
  assert.equal(elements.get('applyAccountUpdate').hidden, false);
  assert.equal(elements.get('applyUpdate').hidden, false);
  assert.match(elements.get('updateDescription').textContent, /Ενημέρωση τώρα/);
  assert.match(status.textContent, /διαθέσιμη ενημέρωση/);
  assert.doesNotMatch(status.textContent + elements.get('updateDescription').textContent, /\d+\.\d+\.\d+/);
  for (release of [updates.version, '0.1.0']) {
    await updates.check();
    assert.equal(banner.hidden, true);
    assert.equal(elements.get('applyAccountUpdate').hidden, true);
    assert.equal(status.textContent, 'Η εφαρμογή είναι ενημερωμένη.');
  }
  release = 'invalid version';
  await updates.check();
  assert.equal(banner.hidden, true);
  assert.match(status.textContent, /δοκίμασε ξανά/);
  assert.doesNotMatch(status.textContent, /invalid|HTTP|\d+\.\d+\.\d+/);
});
