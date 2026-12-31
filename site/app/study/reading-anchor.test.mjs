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
  let diagramOpen=false;
  const events=new EventTarget(), frames=[], timers=[];
  let observer, onSize, y=900, absolute=1035;
  const panel={hidden:true};
  const text={isConnected:true,closest:()=>null,getBoundingClientRect:()=>({top:absolute-y,bottom:absolute-y+90,height:90})};
  const lesson={open:true,querySelectorAll:()=>[text]};
  const document={
    addEventListener:events.addEventListener.bind(events),
    querySelector:sel=>sel==='dialog.ls-diagram-view[open]'?diagramOpen:sel.includes('reader-fold')?lesson:sel==='.b-aa-panel'?panel:null
  };
  const ctx={
    document,window:events,AbortController,innerWidth:390,innerHeight:844,
    get scrollY(){return y;},
    ResizeObserver:class {
      constructor(fn){this.fn=fn;}
      observe(){onSize=this.fn;}
      disconnect(){onSize=null;}
    },
    MutationObserver:class {constructor(cb){observer=cb;} observe(){} disconnect(){}},
    requestAnimationFrame:fn=>frames.push(fn),cancelAnimationFrame(){},
    setTimeout:fn=>timers.push(fn),clearTimeout(){}
  };
  events.scrollBy=({top})=>{y+=top;};
  const source=readFileSync(new URL('./reading-anchor.mjs',import.meta.url),'utf8').replaceAll('export function','function');
  runInNewContext(source+'\nwatchReadingLine();',ctx);
  const event=(type,sel='',target)=>{
    const e=new Event(type);
    Object.defineProperty(e,'target',{value:target||{closest:q=>sel&&q.includes(sel)}});
    events.dispatchEvent(e);
  };
  return {
    event,lesson,text,
    diagram(open){diagramOpen=open;},
    focusQuestion(){
      const question={open:true,closest:q=>q==='.reader-fold[open]'?lesson:q==='.knowledge-check[open]'};
      const control={
        ...text,
        closest:q=>q==='.ls-check'?question:q.includes('summary')?control:null,
        scrollIntoView:()=>{y=absolute-350;}
      };
      document.activeElement=control;
      event('focusin','',control);
    },
    loadGallery(){absolute+=1000;event('scroll');},
    deliverSize(){onSize?.();},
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

test('late images keep the chosen answer in view even if a scroll sample runs first',()=>{
  for (const gesture of [null,'wheel','touchmove','keydown','pointerdown']) {
    const r=reader();
    r.focusQuestion();
    if(gesture)r.event(gesture);
    r.loadGallery();
    r.settle();
    r.settle();
    r.deliverSize();
    assert.equal(r.top(),gesture?1135:350,gesture??'no gesture');
  }
});

test('closing a diagram immediately after rotation does not realign the old paragraph',()=>{
  const r=reader();
  r.diagram(true);
  r.resize();
  r.diagram(false);
  const position=r.top();
  r.settle();
  assert.equal(r.top(),position);
});
