import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./activity-time.js', import.meta.url), 'utf8');

function clock(page, options = {}) {
  let now = 0, tick;
  const events = {};
  const elements = {};
  const storage = new Map([['ekab.sync.device.v1', 'a'.repeat(32)]]);
  const addEventListener = (name, fn) => { events[name] = fn; };
  const window = { innerHeight: 844, addEventListener, dispatchEvent() {} };
  const document = { querySelector: () => null, addEventListener, visibilityState: 'visible', hasFocus: () => true,
    getElementById: id => elements[id] };
  runInNewContext(source, {
    window, document, Event, location: { pathname: page, ...options }, URLSearchParams,
    localStorage: { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) },
    performance: { now: () => now }, Date: { now: () => now },
    setInterval(fn) { tick = fn; },
  });
  return { elements, document, events, storage, timer:window.EkabActivityTimer,
    advance(ms) { now += ms; tick(); },
    value(suffix) {
      events.pagehide();
      return Number(storage.get('ekab.activity.v1.' + 'a'.repeat(32) + '.' + suffix) || 0);
    },
    seconds() {
      events.pagehide();
      return Number([...storage].find(([k]) => k.startsWith('ekab.activity.'))?.[1] || 0);
    }
  };
}

test('SAEK counts the live exam only, excluding setup, results, sleep, and hidden windows', () => {
  const c = clock('saek-exams.html');
  c.elements.examLive = { hidden: true, querySelector:()=>({}) };
  c.advance(5000);
  assert.equal(c.seconds(), 0);
  c.elements.examLive.hidden = false;
  c.advance(5000);
  c.advance(60000);
  c.document.visibilityState = 'hidden';
  c.advance(5000);
  c.document.visibilityState = 'visible';
  c.elements.examLive.hidden = true;
  c.advance(5000);
  assert.equal(c.seconds(), 5);
});

test('EOPPEP requires both the exam and a visible question', () => {
  const c = clock('theory.html');
  const view = hidden => ({ dataset:{}, querySelector:()=>({}), classList: { contains: () => hidden } });
  c.elements.examView = view(false);
  c.elements.study = view(true);
  c.advance(5000);
  c.elements.study = view(false);
  c.advance(5000);
  c.elements.examView = view(true);
  c.advance(5000);
  assert.equal(c.seconds(), 5);
});

test('idle intervals do not accrue time, and input resumes the clock', () => {
  const c = clock('saek-course-10.html');
  for (let i=0; i<60; i++) c.advance(5000);
  assert.equal(c.seconds(), 120);
  c.events.keydown();
  c.advance(5000);
  assert.equal(c.seconds(), 125);
});

test('EOPPEP reading counts only a displayed answer, not the underlying hidden catalog', () => {
  const c = clock('theory.html');
  c.elements.catalogReaderContent = { hidden: false, getClientRects: () => [{}] };
  c.advance(5000);
  c.elements.catalogReaderContent.getClientRects = () => [];
  c.advance(5000);
  assert.equal(c.seconds(), 5);
});

test('a passive recall suggestion does not claim another lesson’s time', () => {
  const c = clock('farmaka.html');
  c.elements['atlas-recall-window'] = { hidden: false };
  c.advance(5000);
  assert.equal(c.value('pharma.study'), 5);
  c.events.pointerdown({ target: { closest: () => true } });
  c.advance(5000);
  c.events.keydown({ target: { closest: () => false } });
  c.advance(5000);
  assert.equal(c.value('saek.review'), 5);
  assert.equal(c.value('saek.study'), 5);
  assert.equal(c.value('pharma.study'), 10);
});

test('timed simulations accrue practice only while the answer field is active', () => {
  for (const type of ['saek','eoppep','practical']) {
    const c = clock('exam-sim.html', { search: '?type=' + type });
    c.advance(5000);
    c.elements.simA = { getClientRects: () => [{}] };
    c.advance(5000);
    c.elements.simA.readOnly = true;
    c.advance(5000);
    delete c.elements.simA;
    c.advance(5000);
    const subject = type === 'saek' ? type : 'eoppep';
    assert.equal(c.value(subject + '.exam'), 5);
    assert.equal(c.value(subject + '.case'), type === 'practical' ? 5 : 0);
    assert.equal(c.value(subject + '.study'), 0);
  }
});

test('each seminar separates study, written practice and scenarios and ignores the lobby', () => {
  for (const id of ['bls','pbls','ils','phtls','als']) {
    const c = clock('seminar-prep.html', { hash: '#' + id });
    c.elements.seminarCourse = { hidden: false };
    const tab = { dataset: { seminarTab: 'theory' } };
    let run = null;
    c.document.querySelector = selector => selector.startsWith('[data-seminar') ? tab : run;
    c.advance(5000);
    tab.dataset.seminarTab = 'exam';
    c.advance(5000);
    run = { querySelector: () => ({}) };
    c.advance(5000);
    run = { querySelector: () => null };
    c.advance(5000);
    run = null;
    c.advance(5000);
    assert.equal(c.value(id + '.study'), 5);
    assert.equal(c.value(id + '.exam'), 10);
    assert.equal(c.value(id + '.case'), 5);
  }
});

test('placement and daily review count only active questions in their own route', () => {
  for (const [page,subject,kind] of [['pentalepto','saek','study'],['placement','saek','exam'],['placement','eoppep','exam']]) {
    const c = clock(page+'.html');
    c.advance(5000);
    const panel = { hidden:false, getClientRects:()=>[{}], dataset:{subject} };
    c.elements['pl-question'] = panel;
    c.advance(5000);
    c.elements['pl-next'] = {hidden:false};
    c.advance(5000);
    c.elements['pl-next'].hidden = true;
    panel.hidden = true;
    c.advance(5000);
    panel.hidden = false;
    panel.getClientRects = ()=>[];
    c.advance(5000);
    assert.equal(c.value(subject+'.'+kind), 5);
    assert.equal(c.value(subject+'.review'), page==='pentalepto'?5:0);
  }
});

test('radio pauses activity, then a phone self-check adds review time only once', () => {
  const c = clock('saek-course-10.html');
  c.advance(5000);
  c.elements.channelHub = { hidden: false };
  c.advance(5000);
  c.elements.channelHub.hidden = true;
  c.document.querySelector = selector => selector.includes('.ls-exercise-dialog') ? {} : null;
  c.advance(5000);
  assert.equal(c.value('saek.study'), 10);
  assert.equal(c.value('saek.review'), 5);
  assert.equal(c.value('saek.exam'), 0);
});

test('a desktop self-check below the viewport does not turn reading into review', () => {
  const c = clock('saek-course-10.html');
  let top = 1200;
  c.document.activeElement = { closest: () => ({
    getClientRects: () => [1], getBoundingClientRect: () => ({ top, bottom: top + 300 })
  }) };
  c.advance(5000);
  top = 200;
  c.advance(5000);
  assert.equal(c.value('saek.study'), 10);
  assert.equal(c.value('saek.review'), 5);
});

test('pharmacology separates visible exercises from reading and counts cases once', () => {
  const c = clock('farmaka.html');
  let top = 1200, enabled = true, modal = false;
  const area = { getClientRects: () => [1], getBoundingClientRect: () => ({ top, bottom: top + 60 }) };
  const button = { parentElement: area };
  const panel = { open: false, querySelector: q => {
    if (q.endsWith(':enabled')) return enabled ? button : null;
    return q === '#quizQuestion' || q === '.ph-case-question' ? area : button;
  }};
  c.document.querySelector = q => q === 'dialog[open]' ? modal : { getBoundingClientRect: () => ({ bottom: 160 }) };
  c.elements.quiz = panel;
  c.elements.clinicalThinking = panel;
  c.advance(5000);
  top = 180;
  c.advance(5000);
  c.events.click({target:{closest: q => q.startsWith('#quiz')}});
  top = 20;
  c.advance(5000);
  top = 180;
  c.advance(5000);
  assert.equal(c.value('pharma.study'), 15);
  assert.equal(c.value('pharma.exam'), 5);
  assert.equal(c.value('pharma.case'), 0);
  panel.open = true;
  c.events.click({target:{closest: q => q.startsWith('#clinicalThinking')}});
  c.events.scroll({target:{}});
  c.advance(5000);
  enabled = false;
  c.advance(5000);
  modal = true;
  c.advance(5000);
  assert.equal(c.value('pharma.study'), 20);
  assert.equal(c.value('pharma.exam'), 10);
  assert.equal(c.value('pharma.case'), 5);
});

test('reporting pauses both a live exam and a lesson until the sheet closes', () => {
 for (const [page, metric] of [['saek-course-10.html','study'], ['saek-exams.html','exam']]) {
  const c = clock(page);
  c.elements.examLive = {hidden:false,querySelector:()=>({})};
  c.elements.reportSheet = {open:false};
  c.advance(5000);
  c.elements.reportSheet.open = true;
  c.advance(5000);
  c.advance(5000);
  assert.equal(c.value('saek.'+metric),5);
  c.elements.reportSheet.open = false;
  c.advance(5000);
  assert.equal(c.value('saek.'+metric),10);
 }
});

test('standard ignores menus and feedback and never counts a lesson and an exam twice',()=>{
 const c=clock('global-standard.html');
 c.advance(5000);
 let focused=false, feedback=false;
 const panel={contains:()=>focused,getBoundingClientRect:()=>({bottom:700,top:200}),querySelector:()=>feedback};
 c.document.querySelector=q=>q.startsWith('#learn')?{querySelector:()=>panel}:null;
 c.advance(5000);focused=true;c.advance(5000);
 c.document.querySelector=q=>q.startsWith('#exam')?{parentElement:panel}:null;
 c.advance(5000);feedback=true;c.advance(5000);
 assert.equal(c.value('gs.exam'),10);
 assert.equal(c.value('gs.study'),5);
});

test('tool exercise time needs a visible active task and stops at feedback',()=>{
 for (const name of ['vitals','ecg','airway','equipment','auscultation','handover']){
  const c=clock('mentor-'+name+'.html');
  c.advance(5000);
  assert.equal(c.seconds(),0);
  let verdict=null;
  const exercise={isConnected:true,getBoundingClientRect:()=>({width:200,top:10,bottom:400}),
    querySelectorAll:()=>verdict?[verdict]:[],querySelector:()=>({})};
  const target={closest:sel=>sel.startsWith('.sl-ex')?exercise:null};
  c.events.focusin({target,type:'focusin'});
  c.advance(5000);
  assert.equal(c.value('labs.exam'),5);
  verdict={}; c.advance(5000);
  assert.equal(c.seconds(),5);
  c.events.input({target,type:'input'});c.advance(5000);
  assert.equal(c.seconds(),10);
  exercise.querySelectorAll=()=>[verdict,{}];
  c.advance(5000);
  assert.equal(c.seconds(),10);
  exercise.isConnected=false;c.advance(5000);
  assert.equal(c.seconds(),10);
 }
});

test('navigation and settings pause learning without blocking a docked sidebar',()=>{
 const c=clock('saek-course-10.html');
 const query={};
 c.elements['b-q']=query;
 c.elements['b-res']={hidden:true};
 let drawer=false,options=false;
 c.document.documentElement={classList:{contains:cls=>cls==='b-open'&&drawer}};
 c.document.documentElement.querySelector=selector=>options&&selector.includes('.b-aa-panel')?{}:null;
 c.advance(5000);
 assert.equal(c.seconds(),5);
 drawer=true;c.advance(5000);
 drawer=false;c.document.activeElement=query;c.advance(5000);
 c.document.activeElement=null;c.elements['b-res'].hidden=false;c.advance(5000);
 c.elements['b-res'].hidden=true;options=true;c.advance(5000);
 assert.equal(c.seconds(),5);
 options=false;c.advance(5000);
 assert.equal(c.seconds(),10);
});

test('algorithm reading follows the selected tab and stops off screen or under a dialog',()=>{
 const c=clock('algorithms.html',{hash:'#bls'});
 const tab={dataset:{id:'bls'}};
 let covered=false,top=90;
 const flow={getClientRects:()=>[1],getBoundingClientRect:()=>({top,bottom:top+600})};
 c.document.querySelector=s=>s.startsWith('#algSeg')?tab:s==='#alg .alg-flow'?flow:covered;
 for(const id of ['bls','pbls','ils','phtls','als']){
  tab.dataset.id=id;c.advance(5000);assert.equal(c.value(id+'.study'),5);
 }
 covered=true;c.advance(5000);covered=false;top=830;c.advance(5000);
 assert.equal(c.value('als.study'),5);
});
test('practical EOPPEP counts visible reading and loaded pages, not video containers or missing images',()=>{
 const c=clock('practical_exam.html');
 let lists=[];
 c.document.querySelectorAll=()=>lists;
 c.advance(5000);assert.equal(c.seconds(),0);
 const visible={getClientRects:()=>[1],getBoundingClientRect:()=>({top:100,bottom:700})};
 lists=[visible,visible];c.advance(5000);assert.equal(c.value('eoppep.study'),5);
 c.elements['practical-image-dialog']={open:true};
 c.elements['practical-dialog-image']={...visible,naturalWidth:0};
 c.advance(5000);assert.equal(c.value('eoppep.study'),5);
 c.elements['practical-dialog-image'].naturalWidth=500;
 c.advance(5000);assert.equal(c.value('eoppep.study'),10);
 assert.equal(c.value('eoppep.exam'),0);
});

test('the practical page viewer records just the two original pages',()=>{
 const c=clock('practical_exam.html');
 const image={src:'https://example.org/media/other.webp',naturalWidth:480,getClientRects:()=>[1],
  getBoundingClientRect:()=>({top:120,bottom:690})};
 c.document.querySelector=s=>s==='dialog.b-viewer[open] img'?image:null;
 c.advance(5000);assert.equal(c.seconds(),0);
 for(const page of [17,18]){
  image.src='https://example.org/media/eoppep-page-'+page+'.webp';c.advance(5000);
 }
 assert.equal(c.value('eoppep.study'),10);
});

for(const page of ['protocols.html','pdf-library.html']){
 test(page+' counts only an unanswered visible quiz outside reporting',()=>{
  const c=clock(page);
  let current=null,report=false,enabled=true,visible=true;
  c.document.querySelector=selector=>selector.includes('ekab-ai-quiz')?current:null;
  c.advance(5000);
  current={
   querySelector:q=>q.includes('quiz-issue')?report:{querySelector:()=>enabled},
   getClientRects:()=>visible?[{}]:[],
   getBoundingClientRect:()=>({top:100,bottom:400})
  };
  c.advance(5000);
  report=true;c.advance(5000);
  report=false;visible=false;c.advance(5000);
  visible=true;enabled=false;c.advance(5000);
  assert.equal(c.value('labs.exam'),5);
 });
}

test('pending seconds and review detail cannot cross a study context change before flush',()=>{
 for(const key of ['ekab.gs.context.v1','ekab.sync.owner.v1']){
  const c=clock('pentalepto.html');
  c.elements['pl-question']={hidden:false,getClientRects:()=>[1]};
  c.advance(5000);
  c.storage.set(key,'changed');
  assert.equal(c.value('saek.study'),0);
  assert.equal(c.value('saek.review'),0);
  c.advance(5000);
  assert.equal(c.seconds(),0);
  c.events.pointerdown({});
  c.advance(5000);
  assert.equal(c.value('saek.study'),5);
  assert.equal(c.value('saek.review'),5);
 }
});
test('a device reset discards the old batch and cannot recreate deleted counters',()=>{
 const c=clock('saek-exams.html');
 c.elements.examLive={hidden:false,querySelector:()=>({})};
 c.advance(5000);
 c.storage.clear();
 c.events.pagehide();
 assert.equal(c.storage.size,0);
 c.storage.set('ekab.sync.device.v1','b'.repeat(32));
 c.advance(5000);
 c.events.keydown({});
 c.advance(5000);
 c.events.pagehide();
 assert.equal(c.value('saek.exam'),0);
 assert.equal(c.storage.get('ekab.activity.v1.'+'b'.repeat(32)+'.saek.exam'),'5');
});

test('seminar feedback and read-only answers do not prolong an attempt',()=>{
 const c=clock('seminar-prep.html',{hash:'#pbls'});
 c.elements.seminarCourse={hidden:false};
 const topic=c.elements.seminarTopicReview={hidden:false};
 const tab={dataset:{seminarTab:'quiz'}};
 let editing=true;
 const field=()=>editing?{}:null;
 c.document.querySelector=s=>{
  if(s.startsWith('[data-seminar'))return tab;
  if(s.startsWith('#seminarQuiz'))return {querySelector:field};
  return field();
 };
 for(const stage of ['review','quiz','oral']){
  topic.hidden=stage!=='review';
  tab.dataset.seminarTab=stage==='oral'?'oral':'quiz';
  editing=true;c.advance(5000);
  editing=false;c.advance(5000);
 }
 assert.equal(c.value('pbls.review'),5);
 assert.equal(c.value('pbls.study'),5);
 assert.equal(c.value('pbls.exam'),10);
 assert.equal(c.value('pbls.case'),5);
});

test('the text action menu and note controls never count as answering a question',()=>{
 const c=clock('global-standard.html');
 c.document.querySelector=s=>s.startsWith('#exam')?{parentElement:{querySelector:()=>null}}:null;
 c.advance(5000);
 c.document.documentElement={classList:{contains:()=>false},querySelector:s=>s==='.ls-touch-actions'?{}:null};
 c.advance(5000);
 c.document.documentElement.querySelector=()=>null;
 c.document.activeElement={closest:s=>s==='.gs-actions'?{}:null};
 c.advance(5000);
 c.document.activeElement=null;
 c.elements.lsNoteSheet={open:true};
 c.advance(5000);
 c.elements.lsNoteSheet.open=false;
 c.advance(5000);
 assert.equal(c.value('gs.exam'),10);
});

test('SAEK excludes locked choices, revealed answers and open dialogs',()=>{
 const c=clock('saek-exams.html');
 let editable=false;
 c.elements.examLive={hidden:false,querySelector:s=>editable&&s.includes('button:enabled')&&s.includes('#examDraft:enabled:not([readonly])')};
 c.advance(5000);
 editable=true;
 c.advance(5000);
 c.document.querySelector=s=>s==='dialog[open]';
 c.advance(5000);
 assert.equal(c.value('saek.exam'),5);
});

test('EOPPEP counts only the active format even when the previous input stays enabled',()=>{
 const c=clock('theory.html');
 c.elements.examView={classList:{contains:()=>false}};
 let draft=true, choices=false;
 const panel=c.elements.study={...c.elements.examView,dataset:{},
  querySelector:s=>s.includes('.supplementary-mixed-options button:enabled')?choices:draft};
 c.advance(5000);
 panel.dataset.supplementary='true';
 c.advance(5000);
 choices=true;
 c.advance(5000);
 draft=false;
 delete panel.dataset.supplementary;
 c.advance(5000);
 assert.equal(c.value('eoppep.exam'),10);
});

test('planning subtracts active time for the matching lesson only, without changing totals',()=>{
 const c=clock('global-standard.html');
 const panel=c.elements.learn={dataset:{lesson:'L1-01'},hidden:false};
 let practice=false;
 const quiz={contains:()=>practice,querySelector:()=>null,getBoundingClientRect:()=>({bottom:400,top:100})};
 c.document.querySelector=s=>s.startsWith('#learn')?{querySelector:()=>quiz}:null;
 c.advance(5000);
 practice=true;
 c.advance(5000);
 c.elements.reportSheet={open:true};
 c.advance(5000);
 c.elements.reportSheet.open=false;
 panel.dataset.lesson='L1-02';
 c.advance(5000);
 assert.equal(c.timer.lessonTime('L1-01').study,5);
 assert.equal(c.timer.lessonTime('L1-01').exam,5);
 assert.equal(c.timer.lessonTime('L1-02').study,0);
 assert.equal(c.timer.lessonTime('L1-02').exam,5);
 assert.equal(c.value('gs.exam'),10);
 assert.equal(c.value('gs.study'),5);
 c.storage.set('ekab.gs.context.v1','next');
 assert.equal(c.timer.lessonTime('L1-01'),null);
 assert.equal(c.timer.lessonTime('L1-02'),null);
});
