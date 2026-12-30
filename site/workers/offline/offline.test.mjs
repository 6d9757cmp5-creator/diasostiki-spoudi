import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = new URL('./service-worker.js', import.meta.url);
const script = readFileSync(existsSync(source) ? source : new URL('../../sw.js',import.meta.url), 'utf8');
const address = 'https://example.test/course/sw.js';
const url = path => new URL(path,address).href;

function fixture() {
  const events = {};
  const buckets = new Map();
  const calls = new Map();
  let blocked = '';
  async function open(name) {
    if (!buckets.has(name)) buckets.set(name,new Set());
    const files = buckets.get(name);
    return {
      async keys() { return [...files].map(path => ({url:path})); },
      async match(path) { return files.has(url(path)); },
      async put(path) { files.add(url(path)); },
      async add(request) {
        const path = request.url;
        calls.set(path,(calls.get(path)||0)+1);
        if (path===blocked) throw Error('unavailable');
        files.add(path);
      }
    };
  }
  const self = {
    location: new URL(address),
    addEventListener(name,fn) { (events[name]??=[]).push(fn); },
    async skipWaiting() {}
  };
  const ctx = { self, URL, Response, Request:class {constructor(path){this.url=url(path);}},
    caches:{open,keys:async()=>[...buckets.keys()]} };
  runInNewContext(script,ctx,{timeout:2000});
  async function dispatch(name,type) {
    const waiting = [], messages=[];
    const event={data:{type},ports:[{postMessage(m){messages.push(m);}}],waitUntil(p){waiting.push(p);}};
    events[name].forEach(fn=>fn(event));
    await Promise.all(waiting);
    return messages.at(-1);
  }
  function intercepts(path) {
    let intercepted = false;
    const event = {
      request: { method:'GET', url:url(path), mode:'navigate' },
      respondWith() { intercepted = true; }
    };
    events.fetch.forEach(fn=>fn(event));
    return intercepted;
  }
  async function navigate(path) {
    let response;
    const request={method:'GET',url:url(path),mode:'navigate',toString(){return this.url}};
    for(const fn of events.fetch)fn({request,respondWith(value){response=value;}});
    return response;
  }
  return {open,calls,intercepts,navigate,block(path){blocked=path?url(path):'';},
    install:()=>dispatch('install'),status:()=>dispatch('message','EKAB_OFFLINE_STATUS'),
    download:()=>dispatch('message','EKAB_DOWNLOAD_ALL')};
}

test('ordinary browsing never opts a new installation into a full download',async()=>{
  const f=fixture(),old=await f.open('ekab-spoudi-v-old');
  for(let i=0;i<150;i++)await old.put('page-'+i);
  await f.install();
  assert.ok(f.calls.size>0 && f.calls.size<30);
  const progress=await f.status();
  assert.ok(progress.have<progress.total);
});

test('one missing file prevents success and retry downloads just that file',async()=>{
  const f=fixture();
  const item='./practice.html';
  f.block(item);
  assert.equal((await f.download()).type,'error');
  const progress=await f.status();
  assert.equal(progress.have,progress.total-1);
  f.block(null);
  assert.equal((await f.download()).type,'done');
  assert.equal(f.calls.get(url(item)),2);
  assert.equal([...f.calls.values()].filter(n=>n>1).length,1);
});

test('two simultaneous requests use one download',async()=>{
  const f=fixture();
  const replies=await Promise.all([f.download(),f.download()]);
  assert.ok(replies.every(r=>r.type==='done'));
  assert.ok([...f.calls.values()].every(n=>n===1));
});

test('a failed replacement keeps the previous complete worker active',async()=>{
  const f=fixture(),old=await f.open('ekab-spoudi-v-old');
  await old.put('./__offline_complete__');
  f.block('./practice.html');
  await assert.rejects(f.install(),/incomplete/);
  assert.ok(await old.match('./__offline_complete__'));
});
test('full download includes practical labs, their media, sources, assessment and progress',async()=>{
  const f=fixture();
  assert.equal((await f.download()).type,'done');
  const paths=new Set([...f.calls.keys()].map(x=>new URL(x).pathname));
  const requireFile=path=>assert.ok(paths.has('/course/'+path),path);
  for(const name of ['vitals','handover','equipment','airway','auscultation','library','media-credits']){
    requireFile('mentor-'+name+'.html');
  }
  for(const name of ['airway','auscultation','equipment'])requireFile('tools/skills-lab/labs/'+name+'.json');
  for(const path of ['tools/vital-signs/core.mjs','tools/skills-lab/sound.mjs','tools/handover-lab/cases.json',
    'tools/skills-lab/media/auscultation/heart-1.wav','tools/skills-lab/media/airway/bvm.webp',
    'mentor/app/library.js','mentor/library/source-index.json','placement.html','services/learning-model/sections.mjs',
    'services/monetization/monetization.mjs','app/ui/install-controls.js']){
    requireFile(path);
  }
  for(const name of ['oauth-callback','telegram-callback','contact-verification']){
    assert.ok(!paths.has('/course/'+name+'.html'));
  }
});

test('full download covers every public entry page and legacy redirect except identity callbacks', async () => {
  const root = new URL('../../', import.meta.url);
  const routes = existsSync(new URL('pages/source', root))
    ? (await import('../../tools/ci/page-layout.mjs')).readPageRoutes(fileURLToPath(root)).map(r => r.publicPath)
    : readdirSync(root).filter(name => name.endsWith('.html') && name !== 'pr6-images-preview.html');
  assert.ok(routes.includes('chapter.html') && routes.includes('index.html'));
  const callbacks = new Set(['oauth-callback.html','telegram-callback.html','contact-verification.html']);
  const f = fixture();
  await f.install();
  assert.ok(!f.calls.has(url('chapter.html')), 'legacy routes belong to the optional download');
  assert.equal((await f.download()).type, 'done');
  const pages = new Set([...f.calls.keys()].map(path => new URL(path).pathname));
  const missing = routes.filter(name => !callbacks.has(name) && !pages.has('/course/' + name));
  assert.deepEqual(missing, []);
  for (const name of callbacks) assert.ok(!pages.has('/course/' + name), name);
});

test('return pages bypass runtime caches even on a cancellation or plain visit', () => {
  const f = fixture();
  for (const page of ['oauth-callback', 'telegram-callback', 'contact-verification']) {
    for (const suffix of ['', '?error=cancelled', '?code=example&state=demo']) {
      assert.equal(f.intercepts(page + '.html' + suffix), false, page);
    }
  }
  assert.equal(f.intercepts('practice.html?secret=example'), false);
  assert.equal(f.intercepts('practice.html?userId=example'), false);
  assert.equal(f.intercepts('practice.html'), true);
});

test('upgrading a complete copy also refreshes the lesson atlas entry points', async () => {
  const f = fixture();
  const prior = await f.open('ekab-spoudi-v27.1.611');
  await prior.put('./__offline_complete__');
  await f.install();
  const status = await f.status();
  assert.equal(status.have, status.total);
  // The full 3D download is a separate choice. Verify the lightweight entry page and its fallback.
  const routes = [...f.calls.keys()].map(path => new URL(path).pathname);
  const page = new URL('../../ui-tools/anatomy-3d/index.html', import.meta.url);
  const markup = readFileSync(page, 'utf8');
  for (const [, ref] of markup.matchAll(/(?:src|href)="([.]{2}\/[.]{2}\/tools\/anatomy-3d\/[^"]+)"/g)) {
    assert.ok(f.calls.has(new URL(ref, url('ui-tools/anatomy-3d/index.html')).href), ref);
  }
  const loader = readFileSync(new URL('../../tools/anatomy-3d/whole-body.mjs',import.meta.url),'utf8');
  const plate = loader.match(/import\('\.\/(fallback-2d\.mjs\?v=\d+)'/)[1];
  assert.ok(f.calls.has(url('tools/anatomy-3d/'+plate)),plate);
  const atlas = readFileSync(new URL('../../ui-tools/anatomy-3d/exploded/index.html',import.meta.url),'utf8');
  const search = atlas.match(/from '\.\.\/\.\.\/\.\.\/(tools\/anatomy-3d\/atlas-search\.mjs\?v=\d+)'/)[1];
  assert.ok(f.calls.has(url(search)),search);
  assert.ok(atlas.includes("new URL('../../../"+search+"',location.href)"));
  const credits = readFileSync(new URL('../../pages/source/project/sources.html', import.meta.url), 'utf8');
  for (const html of [markup, atlas, credits]) {
    const source = html.split('</p>').find(p => p.includes('OpenEar'));
    assert.ok(source?.includes('10.1038/sdata.2018.297') && source.includes('licenses/by/4.0/'),
      'Keep the OpenEar credit accessible from both the app and the standalone viewer');
  }
  for (const route of ['sources.html', 'saek-course-10.html', 'tools/anatomy-3d/saek-jumps.js', 'ui-tools/anatomy-3d/index.html',
    'tools/anatomy-3d/whole-body.mjs', 'tools/anatomy-3d/anatomy-v6.css', 'tools/anatomy-3d/fallback-2d.mjs']) {
    assert.ok(routes.includes('/course/' + route), route);
  }
});

test('an uncached classroom screen must never show the personal home page',async()=>{
  const f=fixture();
  await f.install();
  assert.equal(await f.navigate('missing.html'),true);
  const display=await f.navigate('tools/classroom/display.html');
  assert.ok(display instanceof Response);
  assert.match(await display.text(),/προβολή τάξης/i);
  await f.download();
  assert.equal(await f.navigate('tools/classroom/display.html'),true);
  for(const name of ['app/study/classroom.mjs?v=1','app/study/classroom-display.js?v=1',
    'app/study/classroom-state.mjs?v=1','styles/classroom-display.css?v=1','styles/classroom.css?v=1']){
    assert.ok(f.calls.has(url(name)),name);
  }
});

test('all study sign-in buttons load the same cached account UI and return helper', async () => {
  const f = fixture();
  await f.install();
  await f.download();
  const read = (path,publicPath=path) => {
    const file = new URL('../../'+path,import.meta.url);
    return readFileSync(existsSync(file) ? file : new URL('../../'+publicPath,import.meta.url),'utf8');
  };
  const account = read('app/ui/updates.js','updates.js').match(/account:'(account-ui\.js\?app=[^']+)'/)[1];
  const helper = read('app/account/account-ui.js','account-ui.js').match(/from '\.\/(app\/account\/certificate-return\.mjs\?v=\d+)'/)[1];
  const reminder = read('app/study/study-addons.mjs','study-addons.mjs').match(/import\('\.\/(app\/study\/keep-progress\.mjs\?v=\d+)'/)[1];
  const destination = read('app/study/keep-progress.mjs').match(/from '\.\.\/account\/(certificate-return\.mjs\?v=\d+)'/)[1];
  for (const asset of [account,helper,reminder,'app/account/'+destination]) assert.ok(f.calls.has(url(asset)),asset);
  const cloud = read('app/account/account-ui.js','account-ui.js').match(/import\('\.\/(cloud-sync\.js\?app=[\d.]+)'/)[1];
  assert.ok(f.calls.has(url(cloud)),cloud);
  const helpers = [...read('services/sync/cloud-sync.js','cloud-sync.js').matchAll(/from '\.\/(services\/sync\/sync-(?:local\.js|session\.mjs)\?v=\d+)'/g)];
  assert.equal(helpers.length,2);
  for(const [,path] of helpers)assert.ok(f.calls.has(url(path)),path);
  const cert = read('pages/source/account/certificate.html').match(/import\('\.\/(app\/progress\/certificate\.mjs\?v=\d+)'/)[1];
  const access = read('app/progress/certificate.mjs').match(/from '\.\.\/account\/(study-access\.mjs\?v=\d+)'/)[1];
  for (const path of [cert,'app/account/'+access]) assert.ok(f.calls.has(url(path)),path);
  for (const module of ['app/account/study-access.mjs','app/study/keep-progress.mjs']) {
    assert.ok(read(module).includes("'../../"+account+"'"),module);
  }
});

test('full download keeps the current case library without obsolete version aliases', async () => {
  const page = new URL('../../pages/source/practice/cases.html',import.meta.url);
  const html = readFileSync(existsSync(page) ? page : new URL('../../cases.html',import.meta.url),'utf8');
  const current = html.match(/content\/cases\/cases\.json\?v=\d+/)[0];
  const f = fixture();
  assert.equal((await f.download()).type, 'done');
  const versions = [...f.calls.keys()].filter(path => path.startsWith(url('content/cases/cases.json?')));
  assert.deepEqual(versions,[url(current)]);
});

test('the displayed storage estimate stays within 5% of the optional download', async () => {
  const { OFFLINE_MB, freeSpaceMb, sizeText } = await import('../../app/ui/offline-choice.mjs');
  const root = new URL('../../', import.meta.url);
  const pages = new Map(), assets = new Map();
  if (existsSync(new URL('pages/source', root))) {
    const { readPageRoutes } = await import('../../tools/ci/page-layout.mjs');
    const { readAssetRoutes } = await import('../../tools/ci/asset-layout.mjs');
    for (const r of readPageRoutes(fileURLToPath(root))) pages.set(r.publicPath, Buffer.byteLength(r.bytes));
    for (const r of readAssetRoutes()) assets.set(r.publicPath, r.source);
  }
  const f = fixture();
  assert.equal((await f.download()).type, 'done');
  let bytes = 0;
  for (const path of f.calls.keys()) {
    const name = decodeURIComponent(new URL(path).pathname.slice('/course/'.length));
    bytes += pages.get(name) ?? statSync(new URL(assets.get(name) || name, root)).size;
  }
  assert.ok(Math.abs(OFFLINE_MB * 1e6 - bytes) <= bytes * 0.05, String(bytes));
  const space = (quota, usage) => freeSpaceMb({ estimate: async () => ({quota, usage}) });
  assert.equal(await space(150e6, 51e6), 99);
  assert.equal(await space(10, 12), 0);
  assert.equal(await space(150e6, undefined), null);
  assert.equal(await space(0, 0), 0);
  assert.match(sizeText(null), /δεν είναι διαθέσιμη/);
  assert.match(sizeText(0), /λίγος/);
  assert.doesNotMatch(sizeText(1000), /λίγος/);
});
