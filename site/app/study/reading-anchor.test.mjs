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

test('an introduction keeps reading space below the last line after late layout changes',()=>{
  const source=readFileSync(new URL('./lesson-sync.js',import.meta.url),'utf8');
  const body=source.slice(source.indexOf('function openReviewPoint()'),source.indexOf('function openDiagram('));
  const timers=[],events=new EventTarget();
  let y=495.5,height=277.1875,bar=0;
  const lesson={id:'lesson-9',open:true,dataset:{},querySelector:s=>s==='.reader-paragraph'?paragraph:{}};
  const paragraph={
    closest:s=>s==='details'?lesson:null,isConnected:true,matches:()=>false,
    getBoundingClientRect:()=>({top:y,bottom:y+height,height}),
    focus:()=>{document.activeElement=paragraph}
  };
  const document={getElementById:()=>lesson,querySelector:s=>({getBoundingClientRect:()=>s==='.b-top'?{bottom:55}:{top:bar}})};
  const context={URL,document,location:{href:'https://example.test/saek-course-17.html?review=intro#lesson-9'},
    history:{replaceState(){}},sync(){},wideState:new Map(),AbortController,innerHeight:800,
    addEventListener:events.addEventListener.bind(events),setTimeout:fn=>timers.push(fn),scrollBy:opts=>{y-=opts.top}};
  runInNewContext(body+'\nopenReviewPoint();',context);
  function visible(bottom){
    assert.equal(document.activeElement,paragraph);
    assert.ok(y>=61&&y+height<=bottom,'intro spans '+y+' to '+(y+height)+' with bottom '+bottom);
  }
  visible(750);
  y=504;
  timers.shift()();
  visible(750);
  bar=714;
  y=460;
  timers.shift()();
  visible(708);
  events.dispatchEvent(new Event('wheel'));
  y=500;
  for(const fire of timers)fire();
  assert.equal(y,500);
});

// A delayed fragment jump can move the chapter back to its heading even
// after the browser has given the requested paragraph focus.
test('a worked example stays visible after a late fragment jump until the first gesture',()=>{
  const text=readFileSync(new URL('./note-return.mjs',import.meta.url),'utf8');
  for(const action of ['none','wheel','touchstart','pointerdown','keydown','hashchange','pagehide','ekab:study-context','expired','other focus','closed']){
    let top=836,scrolls=0;
    const events=new EventTarget(),timers=new Map(),frames=[],microtasks=[];
    const document={body:{},readyState:'complete'};
    const lesson={open:true};
    const target={
      isConnected:true,hasAttribute:()=>true,querySelector:()=>null,
      closest:s=>s==='.reader-fold'||s==='details'?lesson:s==='.ls-acs-core'?{}:null,
      focus(){document.activeElement=this},
      getBoundingClientRect:()=>({height:116,top,bottom:top+116}),
      scrollIntoView(){top=350;scrolls++}
    };
    const env={window:events,document,AbortController,innerHeight:844,target,
      getComputedStyle:()=>({getPropertyValue:()=>''}),
      requestAnimationFrame:cb=>frames.push(cb),queueMicrotask:cb=>microtasks.push(cb),
      setTimeout:(cb,t)=>timers.set(t,cb)};
    runInNewContext(text.replace(/^export /gm,'')+'\nrevealNote(target);',env);
    assert.equal(top,350);
    assert.equal(document.activeElement,target);
    if(action!=='other focus')for(const [ms,cb] of timers)if(ms<=2900)cb();
    if(action==='expired')for(const [ms,cb] of timers)if(ms>2900)cb();
    const before=scrolls;
    if(action==='none'){
      document.activeElement=document.body;
      events.dispatchEvent(new Event('scroll'));
      for(const cb of microtasks.splice(0))cb();
      assert.equal(document.activeElement,target,'restore lost focus without moving visible text');
    }
    events.dispatchEvent(new Event('scroll'));
    for(const cb of microtasks.splice(0))cb();
    for(const cb of frames.splice(0))cb();
    assert.equal(scrolls,before,'already visible');
    top=836;
    document.activeElement=action==='other focus'?{}:document.body;
    events.dispatchEvent(new Event('scroll'));
    if(action==='closed')lesson.open=false;
    else if(!['none','other focus','expired'].includes(action))events.dispatchEvent(new Event(action));
    for(const cb of microtasks.splice(0))cb();
    assert.equal(top,action==='none'?350:836,'before the next frame: '+action);
    for(const cb of frames.splice(0))cb();
    assert.equal(top,action==='none'?350:836,action);
    if(action==='none')assert.equal(document.activeElement,target);
    if(action==='other focus'){
      for(const [ms,cb] of timers)if(ms<=2900)cb();
      assert.equal(top,836,'a later timer must respect a different focused control');
    }
  }
});
