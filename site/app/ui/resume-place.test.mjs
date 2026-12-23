import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync(new URL('./resume-place.mjs',import.meta.url),'utf8').replace('export function watchPlace','function watchPlace');
const page='saek-course-17.html';
function navigate(type,returning,hash='#lesson-9'){
 const positions=[],timers=[];
 const menu={value:'inline',dispatchEvent(){}};
 const more={open:false};
 const lesson={tagName:'DETAILS',matches:()=>true,querySelector:q=>q==='.ls-layout'?menu:more};
 const saved={at:Date.now(),lesson:'lesson-9',mode:'wide',more:true,y:2200};
 const document={addEventListener(){},getElementById:()=>lesson};
 const window={sessionStorage:{getItem:()=>JSON.stringify({[page]:saved})}};
 const context={window,document,AbortController,Event,returning,
  location:{pathname:'/'+page,hash},addEventListener(){},
  performance:{getEntriesByType:()=>[{type}]},
  setTimeout:f=>timers.push(f),scrollTo:opts=>positions.push(opts.top)};
 runInNewContext(source+'\nwatchPlace(returning);',context);
 for(const timer of timers)timer();
 return {positions,layout:menu.value,more:more.open};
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
