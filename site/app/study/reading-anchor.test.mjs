import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { readingTop } from './reading-anchor.mjs';

test('rotation keeps the original top if visible and otherwise returns to the reading line', () => {
  assert.equal(readingTop(133,90,390),133);
  assert.equal(readingTop(540,120,390),115);
  assert.equal(readingTop(-120,310,390),-120);
  assert.equal(readingTop(-120,90,320),Math.round(320/3));
});

function reader() {
  const events=new EventTarget(), frames=[], timers=[];
  let observer, y=900, absolute=1035;
  const panel={hidden:true};
  const text={isConnected:true,closest:()=>null,getBoundingClientRect:()=>({top:absolute-y,bottom:absolute-y+90,height:90})};
  const lesson={open:true,querySelectorAll:()=>[text]};
  const document={
    addEventListener:events.addEventListener.bind(events),
    querySelector:sel=>sel.includes('reader-fold')?lesson:sel==='.b-aa-panel'?panel:null
  };
  const ctx={
    document,window:events,AbortController,innerWidth:390,innerHeight:844,
    get scrollY(){return y;},
    MutationObserver:class {constructor(cb){observer=cb;} observe(){} disconnect(){}},
    requestAnimationFrame:fn=>frames.push(fn),cancelAnimationFrame(){},
    setTimeout:fn=>timers.push(fn),clearTimeout(){}
  };
  events.scrollBy=({top})=>{y+=top;};
  const source=readFileSync(new URL('./reading-anchor.mjs',import.meta.url),'utf8').replaceAll('export function','function');
  runInNewContext(source+'\nwatchReadingLine();',ctx);
  const event=(type,sel='')=>{
    const e=new Event(type);
    Object.defineProperty(e,'target',{value:{closest:q=>sel&&q.includes(sel)}});
    events.dispatchEvent(e);
  };
  return {
    event,lesson,text,
    resize(){absolute=610;ctx.innerWidth=1366;event('resize');},
    appearance(){event('click','.b-aa');panel.hidden=false;observer();absolute=1400;panel.hidden=true;observer();y=128;},
    settle(){frames.splice(0).forEach(f=>f());timers.splice(0).forEach(f=>f());},
    top:()=>absolute-y
  };
}

test('the reading line survives a resize and closing the appearance panel',()=>{
  const r=reader();
  r.resize();r.settle();assert.equal(r.top(),135);
  r.appearance();r.settle();assert.equal(r.top(),135);
});

test('a gesture, navigation, account change or a closed chapter overrides pending alignment',()=>{
  for (const kind of ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide','ekab:study-context','closed','removed']) {
    const r=reader();
    r.resize();
    const before=r.top();
    if(kind==='closed')r.lesson.open=false;
    else if(kind==='removed')r.text.isConnected=false;
    else r.event(kind);
    r.settle();
    assert.equal(r.top(),before,kind);
  }
});
