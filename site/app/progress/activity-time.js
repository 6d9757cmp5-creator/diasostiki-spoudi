/* Diasostiki Spoudi — privacy-first active learning time.
 * Counts only visible, focused, recently interacted educational pages.
 * Monotone per-device counters can be safely merged by the cloud sync.
 */
(()=>{'use strict';
if(window.EkabActivityTimer)return;
const PREFIX='ekab.activity.v1.',DEVICE='ekab.sync.device.v1';
const allowed=/^(saek|eoppep|bls|pbls|ils|phtls|als|pharma|gs|labs)$/;
const MAX=315360000,IDLE_MS=120000,PERIOD=5000;
let device,activity=Date.now(),last=performance.now(),lastPersist=Date.now();
const pending=new Map();
let reviewing=false;
try{
 device=localStorage.getItem(DEVICE);
 if(!/^[a-f0-9]{32}$/.test(device||'')){
  device=crypto.randomUUID().replaceAll('-','');
  localStorage.setItem(DEVICE,device);
 }
}catch{return}
const EPOCH='ekab.gs.context.v1',OWNER='ekab.sync.owner.v1';
let context,owner,awaitInput=false;
try{context=localStorage.getItem(EPOCH);owner=localStorage.getItem(OWNER)}catch{return}
function sameSession(){
 let nextDevice,nextContext,nextOwner;
 try{
  nextDevice=localStorage.getItem(DEVICE);
  nextContext=localStorage.getItem(EPOCH);
  nextOwner=localStorage.getItem(OWNER);
 }catch{pending.clear();awaitInput=true;return false}
 if(device===nextDevice&&context===nextContext&&owner===nextOwner)return Boolean(device);
 // Another tab can clear or replace the account before its storage event arrives.
 pending.clear();
 reviewing=false;
 lessonTimes.clear();
 exercise=null;
 previousResults.clear();
 pharmaTask=null;
 last=performance.now();
 lastPersist=Date.now();
 awaitInput=true;
 context=nextContext;
 owner=nextOwner;
 device=/^[a-f0-9]{32}$/.test(nextDevice||'')?nextDevice:null;
 return false;
}
// Keep a page-local planning balance. No lesson or plan goes into the synced counters.
const lessonTimes=new Map();
function trackLesson(scope,seconds){
 if(scope[0]!=='gs')return;
 const root=document.getElementById('learn');
 const id=root?.dataset.lesson;
 if(!id||root.hidden)return;
 const time=lessonTimes.get(id)||{study:0,exam:0};
 time[scope[1]]+=seconds;
 lessonTimes.set(id,time);
}
function lessonTime(id){
 if(!sameSession())return null;
 const time=lessonTimes.get(id);
 return time?{...time}:null;
}
const page=location.pathname.split('/').pop()||'index.html';
function seminarScope(){
 const panel=document.getElementById('seminarCourse');
 if(!panel||panel.hidden)return null;
 const id=location.hash.slice(1);
 if(!['bls','pbls','ils','phtls','als'].includes(id))return null;
 const tab=document.querySelector('[data-seminar-tab][aria-selected="true"]')?.dataset.seminarTab;
 if(tab==='theory')return [id,'study'];
 if(tab==='exam'){
  const run=document.querySelector('#seminarExam:not([hidden]) .seminar-exam-run');
  if(!run)return null;
  return run.querySelector('#seminarExamClock')?[id,'exam']:[id,'exam','case'];
 }
 if(tab==='quiz'&&document.getElementById('seminarTopicReview')?.hidden===false){
  return document.querySelector('#seminarTopicChoices input:enabled')?[id,'study','review']:null;
 }
 if(tab==='quiz'){
  const mixed=document.querySelector('#seminarQuiz:not([hidden]) #seminarMixedQuestion:not([hidden])');
  // Answered items stay on screen until Next, including when a draft is restored.
  const active=mixed?.querySelector('#seminarMultipleBody:not([hidden]) #seminarMCQChoices input:enabled, #seminarWrittenBody:not([hidden]) #seminarQuestionNotes:enabled:not([readonly])');
  return active?[id,'exam']:null;
 }
 if(tab==='oral'&&document.querySelector('#seminarOral:not([hidden]) #seminarOralQuestion:not([hidden]) #seminarOralNotes:enabled:not([readonly])'))return [id,'exam','case'];
 return null;
}
function simulationScope(){
 const answer=document.getElementById('simA');
 if(!answer||answer.disabled||answer.readOnly||!answer.getClientRects().length)return null;
 const type=new URLSearchParams(location.search).get('type');
 if(type==='practical')return ['eoppep','exam','case'];
 return [type==='saek'?'saek':'eoppep','exam'];
}
function assessmentScope(){
 const panel=document.getElementById('pl-question');
 if(!panel||panel.hidden||!panel.getClientRects().length)return null;
 if(document.getElementById('pl-next')?.hidden===false)return null;
 if(page==='pentalepto.html')return ['saek','study','review'];
 const subject=panel.dataset.subject;
 return subject==='saek'||subject==='eoppep'?[subject,'exam']:null;
}
function courseScope(){
 // A phone opens the exercise in a modal. On desktop an expanded
 // self-check may remain below the reading position for a long time.
 const dialog=document.querySelector('dialog.ls-exercise-dialog[open]');
 if(dialog)return ['saek','study','review'];
 const check=document.activeElement?.closest?.('details.knowledge-check[open],details.atlas-chapter-practice[open]');
 if(check&&check.getClientRects().length){
  const box=check.getBoundingClientRect();
  if(box.bottom>0&&box.top<window.innerHeight)return ['saek','study','review'];
 }
 return ['saek','study'];
}
let pharmaTask=location.hash==='#quiz'?'quiz':null;
if(page==='farmaka.html'){
 // Capture before the next question replaces the clicked control.
 document.addEventListener('click',event=>{
  const node=event.target;
  if(node.closest?.('dialog,.lab-report'))return;
  pharmaTask=node.closest?.('#clinicalThinking,a[href="#phCaseStage"]')?'cases':
   node.closest?.('#quiz,a[href="#quiz"]')?'quiz':null;
 },true);
 document.addEventListener('focusin',event=>{
  const root=event.target.closest?.('#clinicalThinking,#quiz');
  if(root)pharmaTask=root.id==='quiz'?'quiz':'cases';
 });
}
function pharmaScope(){
 if(document.querySelector('dialog[open]'))return null;
 const top=Math.max(0,document.querySelector('.ph-quick-search')?.getBoundingClientRect().bottom||0);
 const visible=el=>{
  if(!el?.getClientRects().length)return false;
  const rect=el.getBoundingClientRect();
  return rect.bottom>top&&rect.top<window.innerHeight;
 };
 // Both quizzes render early, even when the student is reading the catalogue.
 const active=(root,prompt,options)=>root?.querySelector(options+':enabled')&&
  (visible(root.querySelector(prompt))||visible(root.querySelector(options)?.parentElement));
 const cases=document.getElementById('clinicalThinking');
 if(pharmaTask==='cases'&&cases?.open&&active(cases,'.ph-case-question','.ph-case-option'))return ['pharma','exam','case'];
 if(pharmaTask==='quiz'&&active(document.getElementById('quiz'),'#quizQuestion','#quizOptions button'))return ['pharma','exam'];
 return ['pharma','study'];
}
function standardScope(){
 if(document.querySelector('dialog[open]')||document.activeElement?.closest?.('.gs-actions'))return null;
 const exam=document.querySelector('#exam:not([hidden]) .gs-nav');
 if(exam)return exam.parentElement.querySelector('.gs-fb')?null:['gs','exam'];
 const lesson=document.querySelector('#learn:not([hidden]) .gs-reader');
 if(!lesson)return null;
 // A lesson mounts its quiz before the reader reaches it.
 const quiz=lesson.querySelector('[id^="gs-assessment-"]');
 if(quiz && quiz.contains(document.activeElement) && !quiz.querySelector('.gs-fb')){
  const rect=quiz.getBoundingClientRect();
  if(rect.bottom>0 && rect.top<window.innerHeight)return ['gs','exam'];
 }
 return ['gs','study'];
}
const practicePage=/^mentor-(airway|equipment|auscultation|handover|ecg|vitals)\.html$/.test(page);
let exercise=null,previousResults=new Set();
const verdict='.sl-verdict,.hl-verdict,.vs-task-status:not([hidden])';
function trackExercise(event){
 const target=event.target;
 if(!target.closest||target.closest('.lab-report,dialog'))return;
 const root=target.closest('.sl-ex,#hl-exercise,#vs-interaction .vs-task,#vs-choices,#ecg-practice-choices');
 if(target.closest('#ecg-practice-next'))exercise=document.getElementById('ecg-practice-choices');
 else if(target.closest('#vs-next-question'))exercise=document.getElementById('vs-choices');
 else exercise=root;
 if(!exercise){previousResults.clear();return}
 if(target.closest('.vs-task button,.sl-check,.hl-check'))previousResults.clear();
 // A reattempt starts with an edit, not by reading the previous feedback.
 if(event.type==='input'||target.closest('.hl-move,.sl-move'))previousResults=new Set(exercise.querySelectorAll(verdict));
}
if(practicePage){
 for(const type of ['focusin','pointerdown','input','click'])document.addEventListener(type,trackExercise,true);
}
function exerciseScope(){
 if(!exercise?.isConnected||document.querySelector('dialog[open],.ekab-image-viewer:not([hidden]),.ekab-term-pop:not([hidden])'))return null;
 const rect=exercise.getBoundingClientRect();
 if(!rect.width||rect.bottom<=0||rect.top>=window.innerHeight)return null;
 for(const result of exercise.querySelectorAll(verdict))if(!previousResults.has(result))return null;
 if(!exercise.querySelector('button:enabled:not(.lab-report),input:enabled,select:enabled,textarea:enabled'))return null;
 return ['labs','exam'];
}
function inReadingArea(el){
 if(!el?.getClientRects().length)return false;
 const rect=el.getBoundingClientRect();
 return Math.min(rect.bottom,window.innerHeight-64)-Math.max(rect.top,64)>=40;
}
function algorithmScope(){
 if(document.querySelector('dialog[open]'))return null;
 const tab=document.querySelector('#algSeg [role="tab"][aria-selected="true"]');
 const id=tab?.dataset.id;
 if(!['bls','pbls','ils','phtls','als'].includes(id))return null;
 const flow=document.querySelector('#alg .alg-flow');
 return inReadingArea(flow)?[id,'study']:null;
}
function practicalScope(){
 const viewer=document.querySelector('dialog.b-viewer[open] img');
 if(viewer){
  const original=/\/eoppep-page-1[78]\.webp$/.test(viewer.src);
  return original&&viewer.naturalWidth&&inReadingArea(viewer)?['eoppep','study']:null;
 }
 const image=document.getElementById('practical-dialog-image');
 if(document.getElementById('practical-image-dialog')?.open){
  return image?.naturalWidth&&inReadingArea(image)?['eoppep','study']:null;
 }
 if(document.querySelector('dialog[open]'))return null;
 // An open video card alone does not establish that playback has started.
 const lists=document.querySelectorAll('.practical-verified[open] .practical-verified-list');
 return [...lists].some(inReadingArea)?['eoppep','study']:null;
}
function generatedQuizScope(){
 const current=document.querySelector('dialog.ekab-ai-quiz[open] .ekab-ai-q:not([hidden])');
 if(!current||current.querySelector('.quiz-issue[open]'))return null;
 const choices=current.querySelector('.ekab-ai-options');
 return choices?.querySelector('button:enabled')&&inReadingArea(current)?['labs','exam']:null;
}
function saekExamScope(){
 const live=document.getElementById('examLive');
 if(!live||live.hidden||document.querySelector('dialog[open]'))return null;
 const input=live.querySelector('#examOptions:not([hidden]) button:enabled, #examWritten:not([hidden]) #examDraft:enabled:not([readonly])');
 return input?['saek','exam']:null;
}
function eoppepScope(){
 if(document.querySelector('dialog[open]'))return null;
 const catalog=document.getElementById('catalogReaderContent');
 if(catalog&&!catalog.hidden&&catalog.getClientRects().length)return ['eoppep','study'];
 const exam=document.getElementById('examView');
 const question=document.getElementById('study');
 if(!exam||!question||exam.classList.contains('hidden')||question.classList.contains('hidden'))return null;
 // Supplementary items share the panel with a hidden, sometimes still editable, draft.
 const selector=question.dataset.supplementary==='true'?
  '#supplementaryPanel:not([hidden]) .supplementary-mixed-options button:enabled':'#draft:enabled:not([readonly])';
 return question.querySelector(selector)?['eoppep','exam']:null;
}
function locationScope(){
 // The docked sidebar leaves the lesson usable. The mobile drawer covers it.
 const root=document.documentElement;
 const search=document.getElementById('b-q');
 if(root?.classList.contains('b-open')||(search&&document.activeElement===search)||
    document.getElementById('b-res')?.hidden===false||
    root?.querySelector('.b-aa-panel:not([hidden]),dialog.ekab-quick-dialog[open]'))return null;
 const radio=document.getElementById('channelHub');
 if(radio&&!radio.hidden)return null;
 // Reporting is not study, even when a lesson or an exam stays open underneath.
 if(document.getElementById('reportSheet')?.open||document.getElementById('lsNoteSheet')?.open||
    root?.querySelector('.ls-touch-actions'))return null;
 if(page==='protocols.html'||page==='pdf-library.html')return generatedQuizScope();
 if(page==='pentalepto.html'||page==='placement.html')return assessmentScope();
 const review=document.getElementById('atlas-recall-window');
 if(!review || review.hidden)reviewing=false;
 if(reviewing)return ['saek','study','review'];
 if(page==='cases.html'){
  const root=document.getElementById('caseRoot');
  if(root?.querySelector('.cs-choices'))return [root.dataset.subject,'exam','case'];
  return null;
 }
 if(/^saek-course-(0[1-9]|1\d|20)\.html$/.test(page))return courseScope();
 if(page==='saek-exams.html')return saekExamScope();
 if(page==='theory.html')return eoppepScope();
 if(page==='eoppep.html')return null;
 if(practicePage)return exerciseScope();
 if(page==='global-standard.html')return standardScope();
 if(page==='farmaka.html')return pharmaScope();
 if(page==='algorithms.html')return algorithmScope();
 if(page==='practical_exam.html')return practicalScope();
 if(page==='seminar-prep.html')return seminarScope();
 if(page==='exam-sim.html')return simulationScope();
 return null;
}
window.addEventListener('ekab:study-context',sameSession);
window.addEventListener('storage',event=>{
 if([null,DEVICE,EPOCH,OWNER].includes(event.key))sameSession();
});
function mark(event){
 if(event&&event.type!=='scroll'){
  sameSession();
  if(awaitInput){last=performance.now();awaitInput=false}
 }
 if(event)reviewing=Boolean(event.target?.closest?.('#atlas-recall-window'));
 const now=Date.now();
 if(now-activity>IDLE_MS)last=performance.now();
 activity=now;
}
for(const event of ['pointerdown','keydown','touchstart','scroll'])document.addEventListener(event,mark,{passive:true});
window.addEventListener('focus',()=>{mark();last=performance.now()});
document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.visibilityState==='hidden')flush();else mark()});
window.addEventListener('blur',()=>{last=performance.now();flush()});
window.addEventListener('pagehide',flush);
function flush(){
 if(!sameSession()||!pending.size)return;
 let changed=false;
 for(const [key,seconds] of pending){
  try{
   const old=Number(localStorage.getItem(key)||0);
   if(!Number.isSafeInteger(old)||old<0||old>MAX-seconds)continue;
   localStorage.setItem(key,String(old+seconds));changed=true;
  }catch{}
 }
 pending.clear();lastPersist=Date.now();
 if(changed)window.dispatchEvent(new Event('ekab:progress-changed'));
}
function tick(){
 if(!sameSession()||awaitInput)return;
 const now=performance.now(),elapsed=now-last;last=now;
 if(elapsed>PERIOD+1000)return; // A suspended tab is not study time.
 if(document.visibilityState!=='visible'||!document.hasFocus()||Date.now()-activity>IDLE_MS)return;
 const scope=locationScope();if(!scope||!allowed.test(scope[0]))return;
 const seconds=Math.round(elapsed/1000);if(seconds<=0||seconds>6)return;
 trackLesson(scope,seconds);
 const key=PREFIX+device+'.'+scope[0]+'.'+scope[1];
 pending.set(key,(pending.get(key)||0)+seconds);
 // Older sync clients reject unknown activity types. Sync the inclusive
 // totals as before and retain a device-local breakdown for the record.
 if(scope[2]){
  const detail=PREFIX+device+'.'+scope[0]+'.'+scope[2];
  pending.set(detail,(pending.get(detail)||0)+seconds);
 }
 if(Date.now()-lastPersist>=30000)flush();
}
window.EkabActivityTimer={scope:locationScope,lessonTime};
setInterval(tick,PERIOD);
})();