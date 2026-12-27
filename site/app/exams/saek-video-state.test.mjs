import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { watchVideo } from './saek-video-state.mjs';

const url = 'https://example.test/v/10-07.mp4';
const key = 'ekab.video.position.v1.10-07';

function storage() {
  const values = new Map();
  return {
    getItem: name => values.get(name) ?? null,
    setItem: (name, value) => values.set(name, value),
    removeItem: name => values.delete(name)
  };
}

function fixture(t) {
  const env = {window:new EventTarget(), document:new EventTarget(), localStorage:storage(), sessionStorage:storage()};
  for (const [k,v] of Object.entries(env)) {
    const original = Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value:v});
    t.after(() => { if (original) Object.defineProperty(globalThis,k,original); else delete globalThis[k]; });
  }
  function load(src = url) {
    const media = Object.assign(new EventTarget(), {
      currentTime:0, duration:90, pause(){ this.paused = true; },
      fire(name){ this.dispatchEvent(new Event(name)); }
    });
    media.stop = watchVideo(media,src);
    media.fire('loadedmetadata');
    return media;
  }
  return load;
}

test('resume the same file after interruption without saving on a mere preview', t => {
  const load = fixture(t);
  const player = load();
  player.fire('playing');
  player.currentTime = 31.52;
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(load().currentTime,31.52);
  assert.equal(load(url.replace('07','08')).currentTime,0);
  player.currentTime = 36;
  player.stop();
  load().stop();
  assert.equal(load().currentTime,36);
  player.currentTime = 39;
  window.dispatchEvent(new Event('pagehide'));
  const next = load();
  assert.equal(next.currentTime,36);
  next.fire('ended');
  assert.equal(load().currentTime,0);
});

test('reject stale, invalid, wrong-context and out-of-range positions', t => {
  const load = fixture(t);
  const good = {context:null,time:51,at:Date.now()};
  for (const data of [{time:90},{time:'51'},{time:-1},{at:Date.now()-13*3600000},{at:Date.now()+10000},{context:'other'}]) {
    sessionStorage.setItem(key,JSON.stringify({...good,...data}));
    assert.equal(load().currentTime,0);
    assert.equal(sessionStorage.getItem(key),null);
  }
  sessionStorage.setItem(key,'{');
  assert.equal(load().currentTime,0);
});

test('a change of reader invalidates the previous player even before storage events arrive', t => {
  const load = fixture(t);
  const player = load();
  player.currentTime = 42;
  player.fire('playing');
  localStorage.setItem('ekab.gs.context.v1','next');
  player.fire('pause');
  assert.equal(sessionStorage.getItem(key),null);
  window.dispatchEvent(new Event('ekab:study-context'));
  assert.equal(player.currentTime,0);
  assert.equal(player.paused,true);
  player.fire('playing');
  player.fire('pause');
  assert.equal(load().currentTime,0);
});

test('unavailable storage leaves media controls functional', t => {
  const load = fixture(t);
  localStorage.getItem = () => { throw Error('unavailable'); };
  const player = load();
  player.fire('playing');
  player.currentTime = 4;
  window.dispatchEvent(new Event('pageshow'));
  assert.equal(player.currentTime,4);
  assert.equal(player.paused,undefined);
  player.stop();
});

test('the gallery and reader agree on every chapter and course introduction', () => {
  const window = {};
  runInNewContext(readFileSync(new URL('./saek-videos.js',import.meta.url),'utf8'),{window});
  const read = window.EKAB_LESSON_VIDEOS;
  const ids = new Set();
  for (const [id, course] of Object.entries(window.EKAB_COURSE_VIDEO_SERIES)) {
    assert.match(id,/^\d\d$/);
    const html = readFileSync(new URL('../../pages/source/saek/saek-course-' + id + '.html',import.meta.url),'utf8');
    const chapters = [...html.matchAll(/id="lesson-(\d+)"/g)].map(m=>Number(m[1]));
    assert.deepEqual(Array.from(course.parts,p=>p.chapter),[0,...chapters]);
    for (const part of course.parts) {
      const file = id + '-' + String(part.chapter).padStart(2,'0');
      const address = new URL(part.url);
      assert.equal(address.protocol,'https:');
      assert.equal(address.pathname,'/v/' + file + '.mp4');
      if (part.chapter) {
        const k = id+'-'+part.chapter;
        assert.equal(read[k],part.url);
        ids.add(k);
      }
    }
  }
  assert.equal(ids.size,Object.keys(read).length);
  assert.ok(ids.size>0);
});
