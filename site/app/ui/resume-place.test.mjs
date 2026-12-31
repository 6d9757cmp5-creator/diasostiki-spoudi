import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync(new URL('./resume-place.mjs',import.meta.url),'utf8').replace('export function watchPlace','function watchPlace');
const page='saek-course-17.html';
function navigate(type,returning,hash='#lesson-9', narrow=false,entries=null){
 const positions=[],timers=[];
 const menu={value:'inline',dispatchEvent(){}};
 const more={open:false};
 const lesson={dataset:{},tagName:'DETAILS',matches:()=>true,querySelector:q=>q==='.ls-layout'?(narrow?null:menu):more};
 const saved={at:Date.now(),lesson:'lesson-9',mode:'wide',more:true,y:2200};
 const document={addEventListener(){},getElementById:()=>lesson};
 const window={sessionStorage:{getItem:()=>JSON.stringify(entries||{[page]:saved})}};
 const context={window,document,AbortController,Event,returning,
  location:{pathname:'/'+page,hash},addEventListener(){},
  performance:{getEntriesByType:()=>[{type}]},
  setTimeout:f=>timers.push(f),scrollTo:opts=>positions.push(opts.top)};
 runInNewContext(source+'\nwatchPlace(returning);',context);
 for(const timer of timers)timer();
 return {positions,layout:narrow?lesson.dataset.readingLayout:menu.value,more:more.open};
}

test('returning from practice restores layout without overriding the paragraph',()=>{
 assert.deepEqual(navigate('back_forward',true),{positions:[],layout:'wide',more:true});
});
test('regular back and reload restore the saved position only for the same chapter',()=>{
 for(const type of ['back_forward','reload']){
  const restored=navigate(type,false);
  assert.equal(restored.positions.at(-1),2200);
  assert.deepEqual(navigate(type,false,'#lesson-8').positions,[]);
 }
 assert.deepEqual(navigate('navigate',false).positions,[]);
});

test('expanded reading follows the visible paragraph across widths without storing text',()=>{
 const api=runInNewContext(source+'\n({rememberPassage,passageOffset})',{location:{pathname:page},scrollY:80,innerHeight:844});
 const nodes=[-100,105,410].map(top=>({offsetHeight:180,textContent:'private',getBoundingClientRect(){return {top,height:180,bottom:top+180}}}));
 const more={open:true,querySelectorAll:()=>nodes};
 const saved={};
 api.rememberPassage(saved,more);
 assert.deepEqual(saved,{passage:1,passageTop:105,passageCount:3});
 nodes[1].getBoundingClientRect=()=>({top:625,height:330});
 assert.equal(api.passageOffset(saved,more),600);
 more.open=false;
 assert.equal(api.passageOffset(saved,more),null);
 more.open=true;
 nodes.pop();
 assert.equal(api.passageOffset(saved,more),null);
});

test('an inserted example preserves the older passage index only for the known three elements',()=>{
 const api=runInNewContext(source+'\n({passageOffset})',{location:{pathname:page},scrollY:80,innerHeight:844});
 const node=(selector,top)=>({matches:s=>s===selector,offsetHeight:160,getBoundingClientRect:()=>({top,height:160})});
 const nodes=[node('p',120),node('h3[data-study-example]',200),node('p[data-example-part="1"]',300),node('p[data-example-part="2"]',400),node('p',600)];
 const more={open:true,querySelectorAll:()=>nodes};
 const saved={passage:1,passageTop:100,passageCount:2};
 assert.equal(api.passageOffset(saved,more),580);
 assert.equal(api.passageOffset({...saved,passage:0},more),100);
 assert.equal(api.passageOffset({...saved,passageCount:5},more),180);
 assert.equal(api.passageOffset({...saved,passageCount:3},more),null);
 nodes[2]=node('p',300);
 assert.equal(api.passageOffset(saved,more),null);
});

test('a narrow reload keeps a wide choice for the menu when it returns',()=>{
 assert.equal(navigate('reload',false,'#lesson-9',true).layout,'wide');
 assert.equal(navigate('reload',false,'#lesson-8',true).layout,undefined);
});

test('main reading tracks a paragraph within the core, independently of expanded theory',()=>{
 const api=runInNewContext(source+'\n({rememberPassage,passageOffset,mainText})',{location:{pathname:page},scrollY:80,innerHeight:844});
 const nodes=[-190,105,410].map(top=>({offsetHeight:180,textContent:'private',getBoundingClientRect(){return {top,height:180,bottom:top+180}}}));
 const lesson={open:true,querySelectorAll:s=>s===api.mainText?nodes:[]};
 const saved={};
 api.rememberPassage(saved,lesson,api.mainText);
 assert.deepEqual(saved,{passage:1,passageTop:105,passageCount:3});
 nodes[1].getBoundingClientRect=()=>({top:500,height:90});
 assert.equal(api.passageOffset(saved,lesson,api.mainText),475);
 nodes.pop();
 assert.equal(api.passageOffset(saved,lesson,api.mainText),null);
});

test('another chapter in the same course cannot displace the tab bookmark',()=>{
 const key=page+'#lesson-9';
 const entry={lesson:'lesson-9',at:Date.now(),y:1234};
 const data={[key]:entry,[page]:{...entry,lesson:'lesson-8',y:55}};
 const back=()=>navigate('back_forward',false,'#lesson-9',false,data).positions;
 assert.equal(back().at(-1),1234);
 for(const invalid of [{at:Date.now()-13*36e5},{at:Date.now()+36e5},{context:'other'},{lesson:'lesson-1'}]){
  data[key]={...entry,...invalid};
  assert.deepEqual(back(),[]);
 }
});

test('search owns its result anchor without delayed pixel restoration',()=>{
 for(const type of ['back_forward','reload']){
  const timers=[];
  const storage={getItem:()=>JSON.stringify({'search.html':{at:Date.now(),y:6500}})};
  runInNewContext(source+'\nwatchPlace()',{
   location:{pathname:'/search.html',hash:''},
   performance:{getEntriesByType:()=>[{type}]},
   window:{sessionStorage:storage,localStorage:storage},
   document:{addEventListener(){}},addEventListener(){},
   setTimeout:(_,ms)=>timers.push(ms)
  });
  assert.deepEqual(timers,[]);
 }
});

test('return from ECG keeps the selected link instead of replaying the old scroll position', () => {
 for (const returning of [false, true]) {
  const timers = [], positions = [];
  const saved = JSON.stringify({ 'theory.html': { at: Date.now(), y: 120 } });
  const document = { addEventListener(){}, documentElement: { hasAttribute: key => returning && key === 'data-ecg-return' } };
  runInNewContext(source + '\nwatchPlace()', {
   window: { sessionStorage: { getItem: () => saved } }, document, AbortController,
   location: { pathname: '/theory.html', hash: '' }, performance: { getEntriesByType: () => [{ type: 'back_forward' }] },
   addEventListener(){}, setTimeout: fn => timers.push(fn), scrollTo: opts => positions.push(opts.top)
  });
  for (const fn of timers) fn();
  assert.equal(positions.at(-1), returning ? undefined : 120);
 }
});

test('a pair of core explanations keeps the previous reading position inside the case',()=>{
 const api=runInNewContext(source+'\n({passageOffset,mainText})',{location:{pathname:page},scrollY:80,innerHeight:844});
 const node=(selector,top)=>({matches:s=>s===selector,offsetHeight:160,getBoundingClientRect:()=>({top,height:160})});
 const nodes=[node('p',120),node('p[data-core-part="1"]',200),node('p[data-core-part="2"]',400),node('p',600)];
 const lesson={open:true,querySelectorAll:()=>nodes};
 const saved={passage:1,passageTop:100,passageCount:2};
 const offset=place=>api.passageOffset(place,lesson,api.mainText);
 assert.equal(offset(saved),580);
 assert.equal(offset({...saved,passage:0}),100);
 assert.equal(offset({...saved,passageCount:4}),180);
 assert.equal(api.passageOffset(saved,lesson),null);
 nodes[2]=node('p',400);
 assert.equal(offset(saved),null);
});

// The chapter hash may settle after a direct link has already opened a passage.
test('a late chapter reset yields to an active review and to the reader',()=>{
 const shell=readFileSync(new URL('./shell.js',import.meta.url),'utf8');
 const block=shell.match(/const firstView=new AbortController\(\);[\s\S]*?addEventListener\('load',finish,\{once:true\}\);/)?.[0];
 assert.ok(block);
 function loadChapter({review,gesture=false,alreadyOpen=false}){
  const events=new EventTarget(),calls=[],timers=[],start={open:true,dataset:{}};
  if(alreadyOpen)start.dataset.reasonReview='1';
  const context={start,document:{readyState:'loading'},AbortController,
   addEventListener:events.addEventListener.bind(events),requestAnimationFrame:f=>f(),
   setTimeout:f=>timers.push(f),scrollTo:(x,y)=>calls.push(y)};
  runInNewContext(block,context);
  assert.deepEqual(calls,alreadyOpen?[]:[0]);
  events.dispatchEvent(new Event('load'));
  if(review)start.dataset.reasonReview='1';
  if(gesture)events.dispatchEvent(new Event('wheel'));
  for(const fire of timers)fire();
  return calls;
 }
 assert.deepEqual(loadChapter({review:false}),[0,0]);
 assert.deepEqual(loadChapter({review:true}),[0]);
 assert.deepEqual(loadChapter({review:true,alreadyOpen:true}),[]);
 assert.deepEqual(loadChapter({review:false,gesture:true}),[0]);
});
