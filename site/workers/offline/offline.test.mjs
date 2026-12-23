import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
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
  return {open,calls,block(path){blocked=path?url(path):'';},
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
