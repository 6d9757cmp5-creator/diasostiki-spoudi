/* Διασωστική Σπουδή — independent educational revision, not ERC certification.
 * One continuous mixed practice run: 7 multiple-choice + 3 written questions.
 * The 70/30 split is an editorial rule of this app, NOT an ERC requirement.
 */
(function(){
'use strict';
const COURSES=window.EkabSeminarTracks||[];
const MCQ=window.EkabSeminarMCQ||{};
const STORE='ekab.seminar-prep.local.v1';
const sectionMode=new URLSearchParams(location.search).get('section');
const TOTAL=10, MULTIPLE=7, WRITTEN=3;
const $=id=>document.getElementById(id);
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
const qPrompts=[
 title=>'Ποια είναι η βασική γνώση που πρέπει να θυμάσαι για «'+title+'»;',
 title=>'Ποια είναι η κύρια προτεραιότητα στο θέμα «'+title+'»;',
 title=>'Ποιο σφάλμα πρέπει να αποφεύγεται κατά το «'+title+'»;',
 title=>'Πώς θα αντιμετώπιζες ένα ενδεικτικό σενάριο για «'+title+'»;'
];
const shuffle=items=>{
 const arr=Array.from(items);
 for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}
 return arr;
};
function createRun(){
 const units=shuffle(Array.from({length:12},(_,i)=>i)).slice(0,TOTAL);
 const questions=units.map((unit,index)=>index<MULTIPLE?
  {type:'multiple',unit,order:shuffle([0,1,2,3])}:
  {type:'written',unit,prompt:Math.floor(Math.random()*4)});
 return {items:shuffle(questions),responses:{},pos:0};
}
function validRun(raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length!==TOTAL)return null;
 let mcCount=0,writeCount=0;const seen=new Set(),items=[];
 for(const item of raw.items){
  if(!item||!Number.isInteger(item.unit)||item.unit<0||item.unit>=12||seen.has(item.unit))return null;
  seen.add(item.unit);
  if(item.type==='multiple'){
   const a=item.order;
   if(!Array.isArray(a)||a.length!==4||new Set(a).size!==4||a.some(n=>!Number.isInteger(n)||n<0||n>3))return null;
   items.push({type:'multiple',unit:item.unit,order:[...a]});mcCount++;
  }else if(item.type==='written'){
   if(!Number.isInteger(item.prompt)||item.prompt<0||item.prompt>3)return null;
   items.push({type:'written',unit:item.unit,prompt:item.prompt});writeCount++;
  }else return null;
 }
 if(mcCount!==MULTIPLE||writeCount!==WRITTEN)return null;
 const responses={};
 if(raw.responses&&typeof raw.responses==='object'&&!Array.isArray(raw.responses)){
  for(const [key,result] of Object.entries(raw.responses)){
   const i=Number(key),item=items[i];
   if(!Number.isInteger(i)||i<0||i>=TOTAL||!item||!result||typeof result!=='object')continue;
   if(item.type==='multiple'&&Number.isInteger(result.choice)&&result.choice>=0&&result.choice<4){
    responses[i]={grade:result.choice===0?'right':'needs',choice:result.choice};
   }else if(item.type==='written'&&['right','needs','skipped'].includes(result.grade)){
    responses[i]={grade:result.grade};
   }
  }
 }
 let pos=Number.isInteger(raw.pos)?Math.max(0,Math.min(TOTAL,raw.pos)):0;
 return {items,responses,pos};
}
function validHistory(history=[]){
 if(!Array.isArray(history)||history.length>20)return false;
 const validItem=item=>Number.isInteger(item?.index)&&item.index>=0&&item.index<12;
 return history.every(entry=>{
  if(!entry||typeof entry!=='object'||Array.isArray(entry))return false;
  if(entry.kind!=='incorrect_retry')return Number.isInteger(entry.completed)&&Array.isArray(entry.grades);
  return typeof entry.at==='string' && Array.isArray(entry.before) && entry.before.every(validItem)
   && (entry.after==null || Array.isArray(entry.after)&&entry.after.every(validItem));
 });
}
async function seminarBackup(file){
 const data=JSON.parse(await file.text());
 if(data?.type!=='ekab-seminar-prep'||data.version!==1||!data.progress||typeof data.progress!=='object'||Array.isArray(data.progress))return null;
 const {validSeminarCourse,SEMINAR_COURSES}=await import('../../app/seminars/seminar-sync.js');
 const incoming={};
 for(const [id,row] of Object.entries(data.progress)){
  if(!SEMINAR_COURSES.includes(id)||!row||typeof row!=='object'||Array.isArray(row))return null;
  // A local export can contain longer retry history than a cloud update.
  const {scenarioHistory,...course}=row;
  if(!validSeminarCourse(course)||!validHistory(scenarioHistory))return null;
  if(Object.values(row).some(v=>v&&Object.keys(v).length))incoming[id]=row;
 }
 return Object.keys(incoming).length?incoming:null;
}
function pendingSeminarEdits(status){
 if(!unsaved.size)return false;
 status.textContent='Υπάρχουν αλλαγές που δεν αποθηκεύτηκαν. Κράτησε πρώτα αντίγραφο και μετά ανανέωσε τη σελίδα.';
 return true;
}
async function importSeminars(e){
 const input=e.target,file=input.files?.[0],status=$('seminarSaveStatus');
 input.value='';
 if(!file||scenarioSubmitting||pendingSeminarEdits(status))return;
 if(file.size>3000000){status.textContent='Το αντίγραφο ξεπερνά τα 3 MB.';return}
 input.disabled=true;
 let failure='Δεν διαβάστηκε το αντίγραφο σεμιναρίων. Η πρόοδός σου έμεινε όπως ήταν.';
 try{
  const previous=localStorage.getItem(STORE);
  const incoming=await seminarBackup(file);
  if(changedVisit())return;
  if(!incoming){status.textContent=failure;return}
  if(pendingSeminarEdits(status))return;
  const names=Object.keys(incoming).map(id=>id.toUpperCase()).join(', ');
  if(!confirm('Να αντικατασταθούν η πρόοδος, οι απαντήσεις και οι σημειώσεις στα '+names+'; Με ενεργό συγχρονισμό η αλλαγή μπορεί να περάσει και σε άλλες συσκευές. Όσα πεδία λείπουν από το αντίγραφο και τα υπόλοιπα σεμινάρια διατηρούνται.'))return;
  if(scenarioSubmitting||localStorage.getItem(STORE)!==previous){
   status.textContent='Η πρόοδος άλλαξε. Έλεγξέ την και δοκίμασε ξανά.';return;
  }
  const currentData=JSON.parse(previous||'{}');
  if(!currentData||typeof currentData!=='object'||Array.isArray(currentData)){status.textContent=failure;return}
  // Older v1 exports can predate a field such as oralNotes. Explicit empty fields still reset it.
  const combined={...progress,...currentData};
  for(const [id,row] of Object.entries(incoming))combined[id]={...combined[id],...row};
  const next=cleanRecord(combined);
  failure='Δεν αποθηκεύτηκε το αντίγραφο. Έλεγξε τον χώρο στη συσκευή.';
  const merged={...currentData};
  for(const id of Object.keys(incoming))merged[id]=next[id];
  localStorage.setItem(STORE,JSON.stringify(merged));
  progress=next;baseline=JSON.parse(JSON.stringify(merged));unsaved.clear();
  failure='Το αντίγραφο αποθηκεύτηκε. Ανανέωσε τη σελίδα για να δεις τις αλλαγές.';
  scenarioEpoch++;scenarioError='';visibleOralDrafts.clear();
  window.dispatchEvent(new Event('ekab:progress-changed'));
  if(selected)switchView(view);else showHome();
  status.textContent='Έγινε επαναφορά στα '+names+'.';
 }catch{status.textContent=failure}
 finally{input.disabled=false}
}
function cleanRecord(raw){
 const obj={};for(const c of COURSES){
  const p=raw&&typeof raw==='object'?raw[c.id]||{}:{};
  const indices=(arr,max)=>Array.isArray(arr)?[...new Set(arr.filter(x=>Number.isInteger(x)&&x>=0&&x<max))]:[];
  const strings=(data,max)=>{
   const out={};
   if(data&&typeof data==='object'&&!Array.isArray(data))
    for(const [key,value] of Object.entries(data)){
     const i=Number(key);if(Number.isInteger(i)&&i>=0&&i<max&&typeof value==='string')out[i]=value.slice(0,max===12?3500:2000);
    }
   return out;
  };
  const mcAnswers={};
  if(p.mcAnswers&&typeof p.mcAnswers==='object'&&!Array.isArray(p.mcAnswers))
   for(const [key,value] of Object.entries(p.mcAnswers)){
    const i=Number(key);
    if(Number.isInteger(i)&&i>=0&&i<12&&Number.isInteger(value)&&value>=0&&value<4)mcAnswers[i]=value;
   }
  obj[c.id]={
   studied:indices(p.studied,12),
   right:indices(p.right,48),
   needs:indices(p.needs,48),
   oral:indices(p.oral,12),
   qNotes:strings(p.qNotes,48),
   oralNotes:strings(p.oralNotes,12),
   scenarioFeedback:Object.fromEntries(Object.entries(p.scenarioFeedback&&typeof p.scenarioFeedback==='object'&&!Array.isArray(p.scenarioFeedback)?p.scenarioFeedback:{}).filter(([key,val])=>
    Number.isInteger(Number(key))&&Number(key)>=0&&Number(key)<12&&val&&typeof val==='object'
   ).map(([key,val])=>[key,{
    verdict:['correct','partial','incorrect','uncertain'].includes(val.verdict)?val.verdict:'uncertain',
    criticalError:!!val.criticalError,
    explanation:typeof val.explanation==='string'?val.explanation.slice(0,1100):'',
    takeaway:typeof val.takeaway==='string'?val.takeaway.slice(0,350):'',
    modelAnswer:typeof val.modelAnswer==='string'?val.modelAnswer.slice(0,700):''
   }])),
   scenarioGrades:Object.fromEntries(Object.entries(p.scenarioGrades&&typeof p.scenarioGrades==='object'&&!Array.isArray(p.scenarioGrades)?p.scenarioGrades:{}).filter(([key,val])=>
    Number.isInteger(Number(key))&&Number(key)>=0&&Number(key)<12&&val&&['correct','partial','incorrect','uncertain'].includes(val.verdict)
   ).map(([key,val])=>[key,{verdict:val.verdict,criticalError:!!val.criticalError}])),
   mcAnswers,mcRight:indices(p.mcRight,12),mcNeeds:indices(p.mcNeeds,12),
   scenarioHistory:Array.isArray(p.scenarioHistory)?JSON.parse(JSON.stringify(p.scenarioHistory.slice(-20))):[],
   retryIndices:indices(p.retryIndices,12),
   mixedRun:validRun(p.mixedRun)
  };
  obj[c.id].needs=obj[c.id].needs.filter(i=>!obj[c.id].right.includes(i));
 }
 return obj;
}
let progress,baseline={};
const unsaved=new Set();
function storedSeminars(){
 const value=JSON.parse(localStorage.getItem(STORE)||'{}');
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('invalid seminar record');
 return value;
}
try{baseline=storedSeminars()}catch{/* A broken record must never be overwritten by save(). */}
progress=cleanRecord(baseline);
let selected=null,unit=0,oral=0,view='theory',scenarioEpoch=0;
let scenarioSubmitting=false,scenarioError='';
// Only drafts written or explicitly restored during this page visit appear in editable fields.
// Previously saved drafts remain in localStorage until the learner chooses to restore them.
const visibleOralDrafts=new Set();
const oralDraftKey=(courseId,index)=>courseId+':'+index;
const current=()=>selected?progress[selected.id]:null;
function save(){
 try{
  if(!selected||changedVisit())return;
  const latest=storedSeminars(),id=selected.id;
  if(JSON.stringify(latest[id])!==JSON.stringify(baseline[id])){
   unsaved.add(id);
   $('seminarSaveStatus').textContent='Η πρόοδος άλλαξε αλλού. Η νέα απάντηση δεν αποθηκεύτηκε. Κράτησε αντίγραφο πριν ανανεώσεις τη σελίδα.';
   return;
  }
  const next=JSON.stringify({...latest,[id]:progress[id]});
  localStorage.setItem(STORE,next);
  baseline[id]=JSON.parse(next)[id];
  unsaved.delete(id);
  window.dispatchEvent(new Event('ekab:progress-changed'));
  $('seminarSaveStatus').textContent='Αποθηκεύτηκε στη συσκευή.';
 }catch{
  unsaved.add(selected.id);
  $('seminarSaveStatus').textContent='Αδυναμία αποθήκευσης στη συσκευή· χρησιμοποίησε αντίγραφο.';
 }
}
function toggleIn(arr,i){const k=arr.indexOf(i);if(k<0)arr.push(i);else arr.splice(k,1);}
function completedCount(run){return run?Object.keys(run.responses).length:0;}
function updateCourseProgress(){
 if(!selected)return;
 const p=current();
 $('seminarCourseProgress').textContent=p.studied.length+'/12 θεματικές · '+completedCount(p.mixedRun)+'/10 τεστ · '+Object.keys(p.scenarioGrades).length+'/12 σενάρια';
}
// A suspended tab can miss the storage event. Recheck before writing or
// consuming an asynchronous result. Neither token identifies the learner.
function seminarTokens(id){
 try{return {context:localStorage.getItem('ekab.gs.context.v1'),reset:localStorage.getItem('ekab.seminar.reset.v1.'+id)}}
 catch{return {context:null,reset:null}}
}
let opened=seminarTokens(''),closed=false;
function sameVisit(place,id){
 const now=seminarTokens(id);
 return (place.context??null)===now.context&&(place.reset??null)===now.reset;
}
function endVisit(){
 if(closed)return;
 closed=true;
 for(const anchor of promptVisits.keys())clearPrompt(anchor);
 scenarioEpoch++;
 visibleOralDrafts.clear();
 resetReview();
 window.EkabSeminarExamUI?.close();
 selected=null;
 const course=$('seminarCourse');
 course.hidden=true;
 $('seminarHome').hidden=true;
 $('seminarQuestionNotes').value='';
 $('seminarOralNotes').value='';
 document.querySelector('.seminar-backup').hidden=true;
 const message=make('p','seminar-hint','Η πρόοδος άλλαξε. ');
 const back=make('a','link-inline','Άνοιξε ξανά τα σεμινάρια');
 back.href=(sectionMode==='practice'?'practice':'study')+'.html?type=seminars';
 message.setAttribute('role','status');
 message.append(back);
 course.before(message);
 if(!document.querySelector('dialog[open]'))back.focus();
}
function changedVisit(){
 if(!closed&&!sameVisit(opened,selected?.id||''))endVisit();
 return closed;
}
window.addEventListener('ekab:study-context',endVisit);
window.addEventListener('pageshow',changedVisit);
document.addEventListener('visibilitychange',changedVisit);
for(const type of ['click','input','change']){
 document.addEventListener(type,event=>{
  if(event.target.closest?.('#seminarCourse,#seminarHome,.seminar-backup')&&changedVisit()){
   event.preventDefault();
   event.stopImmediatePropagation();
  }
 },true);
}
function rememberView(){
 if(!selected)return;
 const place={id:selected.id,view,unit,oral,...opened};
 try{history.replaceState({...history.state,seminar:place},'');}catch{/* Optional navigation metadata. */}
 if(sectionMode==='practice'){
  try{sessionStorage.setItem('ekab.practice.seminar.v1',JSON.stringify(place));}catch{/* Optional shortcut. */}
 }
}
function initialView(id,fromLink){
 const params=new URLSearchParams(location.search);
 const fallback=sectionMode==='practice'?'quiz':'theory';
 const place=history.state?.seminar;
 if(place?.id===id&&sameVisit(place,id)&&['theory','quiz','oral','exam'].includes(place.view)){
  if(Number.isInteger(place.unit)&&place.unit>=0&&place.unit<12)unit=place.unit;
  if(Number.isInteger(place.oral)&&place.oral>=0&&place.oral<12)oral=place.oral;
  return place.view;
 }
 if(fromLink && sectionMode==='study' && /^(?:[1-9]|1[0-2])$/.test(params.get('unit')) && location.hash==='#'+id){
  unit=Number(params.get('unit'))-1;
 }
 if(sectionMode!=='practice')return fallback;
 if(params.get('mode')==='exam')return 'exam';
 if(params.get('mode')==='oral'){
  const pos=Number(params.get('step'));
  if(params.has('step')&&Number.isInteger(pos)&&pos>=0&&pos<12)oral=pos;
  return 'oral';
 }
 return fallback;
}
let reviewController;
function resetReview(){
 if(!reviewController)return;
 reviewController.abort();
 reviewController=null;
 $('seminarCorrection')?.remove();
 document.querySelector('#seminarCourse .seminar-tabs').hidden=false;
 $('seminarCourseProgress').hidden=false;
}
async function openReview(course,point){
 view='review';
 reviewController=new AbortController();
 const {signal}=reviewController;
 document.querySelector('#seminarCourse .seminar-tabs').hidden=true;
 $('seminarCourseProgress').hidden=true;
 for(const id of ['seminarTheory','seminarQuiz','seminarOral','seminarExam'])$(id).hidden=true;
 const panel=make('article','panel seminar-lesson');
 panel.id='seminarCorrection';
 $('seminarTheory').before(panel);
 try{
  const {seminarReview}=await import('../../app/study/seminar-review.mjs?v=2');
  if(signal.aborted||seminarReview(panel,point,course,MCQ[course.id],window.EkabSeminarExam[course.id],qPrompts,signal))return;
 }catch{
  if(signal.aborted)return;
 }
 resetReview();
 switchView('theory');
 $('seminarSaveStatus').textContent='Δεν άνοιξε το συγκεκριμένο σημείο. Μπορείς να διαβάσεις τη θεωρία.';
}
function showHome(){
 if(scenarioSubmitting||closed)return;
 opened=seminarTokens('');
 for(const anchor of promptVisits.keys())clearPrompt(anchor);
 resetReview();
 window.EkabSeminarExamUI?.close();
 selected=null;
 $('seminarHome').hidden=false;$('seminarCourse').hidden=true;
 $('seminarReferences').open=false;
 $('seminarCourseBasis').replaceChildren();
 $('seminarCourseBasis').hidden=true;
 const host=$('seminarCards');host.replaceChildren();
 for(const c of COURSES){
  const p=progress[c.id];
  const card=make('article','seminar-card'),info=make('div','seminar-card-text');
  const heading=make('h2',null,c.name);
  const subtitle=make('p','seminar-card-sub',c.subtitle);
  const stats=make('p','seminar-card-stats',p.studied.length+'/12 θεματικές · '+completedCount(p.mixedRun)+'/10 τεστ · '+Object.keys(p.scenarioGrades).length+'/12 σενάρια');
  info.append(heading,subtitle,stats);
  const btn=make('button','btn seminar-start',p.studied.length||completedCount(p.mixedRun)||p.right.length||p.mcRight.length||Object.keys(p.scenarioGrades).length||p.oral.length?'Συνέχεια':'Έναρξη');
  btn.type='button';btn.addEventListener('click',()=>openCourse(c.id));
  card.append(info,btn);host.append(card);
 }
 if(/^#(bls|pbls|ils|phtls|als)$/.test(location.hash))openCourse(location.hash.slice(1),false);
}
function openCourse(id,updateHash=true){
 if(scenarioSubmitting||changedVisit())return;
 const course=COURSES.find(c=>c.id===id);if(!course)return;
 resetReview();
 if(selected?.id!==course.id)window.EkabSeminarExamUI?.close();
 selected=course;unit=0;opened=seminarTokens(id);
 prepareTopics();
 // Opening a course is a fresh visit: prior editable drafts require explicit restoration.
 for(let i=0;i<12;i++)visibleOralDrafts.delete(oralDraftKey(id,i));
 // Resume at the first unassessed case; reviewing assessed cases keeps their answer read-only.
 oral=progress[id].retryIndices.find(i=>!progress[id].scenarioGrades[i])??
  (Array.from({length:12},(_,i)=>i).find(i=>!progress[id].scenarioGrades[i])??11);
 view='theory';
 $('seminarHome').hidden=true;$('seminarCourse').hidden=false;
 $('seminarCourseTitle').textContent=course.name;
 $('seminarCourseSub').textContent=course.subtitle;
 // Show which guidelines the content follows; web sources open as links so learners can check them.
 const basis=$('seminarCourseBasis');
 if(basis){
  const references=basis.closest('details.compact-sources');
  if(references)references.open=false;
  basis.hidden=!course.sources?.length;
  basis.replaceChildren();
  if(course.sources?.length){
   basis.append('Πηγές: ');
   course.sources.forEach((source,i)=>{
    if(i)basis.append(' · ');
    if(/^https:\/\//.test(source)){const a=make('a',null,/first-aid/.test(source)?'Οδηγίες Πρώτων Βοηθειών 2025 (resus.org.uk)':'Οδηγίες ERC 2025 (resus.org.uk)');a.href=source;a.target='_blank';a.rel='noopener noreferrer';basis.append(a);}
    else basis.append(source);
   });
  }
 }
 if(updateHash){
  const destination=new URL(location.href);
  destination.searchParams.delete('unit');
  destination.searchParams.delete('notice');
  destination.searchParams.delete('review');
  destination.hash=id;
  history.replaceState(null,'',destination);
 }
 const point=!updateHash&&sectionMode==='study'&&new URL(location.href).searchParams.get('review');
 if(point)void openReview(course,point);
 else switchView(initialView(id,!updateHash));
 window.scrollTo({top:0,behavior:'instant'});
 window.dispatchEvent(new Event('ekab:seminar-course'));
}
function switchView(target){
 if(sectionMode==='study')target='theory';
 if(sectionMode==='practice'&&target==='theory')target='quiz';
 if(scenarioSubmitting&&target!=='oral')return;
 
 view=target;rememberView();
 for(const b of document.querySelectorAll('[data-seminar-tab]')){
  const active=b.dataset.seminarTab===view;
  b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));
 }
 $('seminarTheory').hidden=view!=='theory';
 $('seminarQuiz').hidden=view!=='quiz';
 $('seminarOral').hidden=view!=='oral';
 $('seminarExam').hidden=view!=='exam';
 if(target==='quiz'&&!current().mixedRun){current().mixedRun=createRun();save();}
 updateCourseProgress();
 if(target==='theory')renderTheory();
 else if(target==='quiz')renderMixed();
 else if(target==='exam')window.EkabSeminarExamUI?.open(selected);
 else renderOral();
}
let theoryVisit=0;
function renderTheory(){
 rememberView();
 const list=$('seminarUnits'),p=current();list.replaceChildren();
 selected.units.forEach((u,i)=>{
  const b=make('button','seminar-unit'+(unit===i?' active':''),(p.studied.includes(i)?'✓ ':'')+(i+1)+'. '+u[0]);
  b.type='button';b.addEventListener('click',()=>{unit=i;renderTheory();});list.append(b);
 });
 const u=selected.units[unit];
 $('seminarUnitNumber').textContent='Θεματική '+(unit+1)+' / 12';
 $('seminarUnitTitle').textContent=u[0];$('seminarUnitTheory').textContent=u[1];
 $('seminarUnitPriority').textContent=u[2];$('seminarUnitAvoid').textContent=u[3];
 $('seminarUnitCase').textContent=u[4];
 const visit=++theoryVisit,course=selected.id;
 import('../../app/study/standard-actions.mjs?v=22').then(({seminarPassages})=>{
  if(visit!==theoryVisit||selected?.id!==course||view!=='theory')return;
  seminarPassages(course,unit);
  return import('../../app/study/study-reading.mjs?v=1').then(({watchStudyReading})=>{
   if(visit===theoryVisit&&selected?.id===course&&view==='theory')watchStudyReading($('seminarTheory'),course+'-'+unit);
  });
 }).catch(()=>{});
 $('seminarMarkStudied').textContent=p.studied.includes(unit)?'✓ Μελετημένη':'Σημείωσε ως μελετημένη';
 $('seminarPrevUnit').disabled=unit===0;$('seminarNextUnit').disabled=unit===11;
}
const promptVisits=new Map();
function clearPrompt(anchor){
 promptVisits.get(anchor)?.abort();
 promptVisits.delete(anchor);
}
function showReport(anchor,kind,index,solution=false){
 clearPrompt(anchor);
 const visit=new AbortController();
 promptVisits.set(anchor,visit);
 window.EkabSeminarExamUI?.promptTools($(anchor),selected.id,kind,index,visit.signal,solution);
}
// Standalone topic review leaves the graded mixed run and its written draft intact.
function prepareTopics(){
 const picker=$('seminarTopic');
 picker.replaceChildren(new Option('Μεικτό τεστ',''));
 selected.units.forEach(([title],i)=>picker.add(new Option((i+1)+'. '+title,String(i))));
 showTopic();
}
function showTopic(){
 const value=$('seminarTopic').value;
 const review=$('seminarTopicReview');
 review.hidden=value==='';
 $('seminarMixedRun').hidden=!review.hidden;
 if(review.hidden){clearPrompt('seminarTopicTitle');return;}
 const index=Number(value);
 const q=MCQ[selected.id][index];
 $('seminarTopicTitle').textContent=q[0];
 showReport('seminarTopicTitle','M',index);
 const feedback=$('seminarTopicFeedback');
 feedback.textContent='';
 const host=$('seminarTopicChoices');
 host.replaceChildren();
 shuffle([0,1,2,3]).forEach((original,j)=>{
  const label=make('label','seminar-mcq-option');
  const input=make('input');
  input.type='radio';input.name='seminarTopicAnswer';input.value=String(original);
  label.append(input,make('span','seminar-mcq-label',String.fromCharCode(913+j)+'. '+q[original+1]));
  input.addEventListener('change',()=>{
   for(const option of host.querySelectorAll('input')){
    option.disabled=true;
    if(option.value==='0')option.parentElement.classList.add('is-correct');
    else if(option.checked)option.parentElement.classList.add('is-incorrect');
   }
   feedback.textContent=(original===0?'Σωστό. ':'Σωστή απάντηση · '+q[1]+'. ')+q[5];
  });
  host.append(label);
 });
}
function renderMixed(){
 clearPrompt('seminarQuestionTitle');
 clearPrompt('seminarQuestionSolution');
 const run=current()?.mixedRun;if(!run)return;
 
 // Do not advance completed questions until Next is pressed.
 const finished=run.pos===TOTAL;
 $('seminarMixedQuestion').hidden=finished;
 $('seminarMixedResults').hidden=!finished;
 if(finished){renderResults();save();return;}
 const item=run.items[run.pos];
 $('seminarQuestionCounter').textContent='Ερώτηση '+(run.pos+1)+' / '+TOTAL+' · '+(item.type==='multiple'?'Πολλαπλής επιλογής':'Ανάπτυξης')+' · Θεματική '+(item.unit+1);
 $('seminarMultipleBody').hidden=item.type!=='multiple';
 $('seminarWrittenBody').hidden=item.type!=='written';
 $('seminarNextQuestion').hidden=true;
 $('seminarPrevQuestion').hidden=true;
 $('seminarQuestionState').textContent='';
 const multiple=item.type==='multiple';
 if(multiple)renderMultiple(item);
 else renderWritten(item);
 showReport('seminarQuestionTitle',multiple?'M':'W',multiple?item.unit:item.unit*4+item.prompt);
 if(!multiple)showReport('seminarQuestionSolution','W',item.unit*4+item.prompt,true);
}
function renderMultiple(item){
 const run=current().mixedRun,pos=run.pos,q=MCQ[selected.id][item.unit];
 $('seminarQuestionTitle').textContent=q[0];
 const host=$('seminarMCQChoices');host.replaceChildren();
 const feedback=$('seminarMCQFeedback');feedback.hidden=true;
 function showFeedback(){
  const saved=run.responses[pos];if(!saved)return;
  const correct=saved.choice===0;
  for(const label of host.querySelectorAll('.seminar-mcq-option')){
   const input=label.querySelector('input'),value=Number(input.value);
   input.checked=value===saved.choice;input.disabled=true;
   label.classList.remove('is-correct','is-incorrect');
   if(value===saved.choice)label.classList.add(correct?'is-correct':'is-incorrect');
   else if(value===0)label.classList.add('is-correct');
  }
  feedback.className='seminar-mcq-feedback '+(correct?'is-correct':'is-incorrect');
  feedback.textContent=(correct?'✓ Σωστό. ':'✗ Λάθος. Σωστή απάντηση: '+q[1]+' ')+q[5];
  feedback.hidden=false;
  $('seminarQuestionState').textContent=correct?
   '✓ Σωστή απάντηση. Μελέτησε την εξήγηση και συνέχισε όταν είσαι έτοιμος.':
   '✗ Λάθος απάντηση. Διάβασε την επεξήγηση και συνέχισε όταν είσαι έτοιμος.';
  const next=$('seminarNextQuestion');
  next.hidden=false;next.disabled=false;
  next.textContent=pos===TOTAL-1?'Δες αποτελέσματα':'Επόμενη ερώτηση';
 }
 item.order.forEach((original,j)=>{
  const label=make('label','seminar-mcq-option');
  const radio=make('input');radio.type='radio';radio.name='seminarMCQAnswer';radio.value=String(original);
  label.append(radio,make('span','seminar-mcq-label',String.fromCharCode(913+j)+'. '+q[original+1]));
  radio.addEventListener('change',()=>{
   if(!selected||view!=='quiz'||current().mixedRun!==run||run.pos!==pos||run.responses[pos])return;
   const correct=original===0;
   run.responses[pos]={grade:correct?'right':'needs',choice:original};
   const p=current(),index=item.unit;
   p.mcAnswers[index]=original;
   p.mcRight=p.mcRight.filter(n=>n!==index);
   p.mcNeeds=p.mcNeeds.filter(n=>n!==index);
   p[correct?'mcRight':'mcNeeds'].push(index);
   save();updateCourseProgress();showFeedback();
  });
  host.append(label);
 });
 // Support refresh and revisiting this tab before manually pressing Next.
 if(run.responses[pos])showFeedback();
}
function renderWritten(item){
 const run=current().mixedRun,prior=run.responses[run.pos];
 const index=item.unit*4+item.prompt,u=selected.units[item.unit],p=current();
 $('seminarQuestionTitle').textContent=qPrompts[item.prompt](u[0]);
 $('seminarQuestionNotes').value=p.qNotes[index]||'';
 $('seminarQuestionNotes').readOnly=!!prior;
 $('seminarQuestionSolution').textContent=u[item.prompt+1];
 $('seminarQuestionSolution').hidden=!prior;
 $('seminarQuizReveal').hidden=!!prior;$('seminarQuizReveal').disabled=!!prior;
 $('seminarNextQuestion').disabled=false;
 $('seminarAIResult').hidden=true;
 $('seminarAIResult').className='ai-grading-result';
 $('seminarGradeAI').disabled=!!prior;
 $('seminarGradeAI').textContent=prior?'Ολοκληρώθηκε':'Υποβολή αξιολόγησης';
 $('seminarNextQuestion').hidden=false;
 $('seminarNextQuestion').textContent=prior?(run.pos===TOTAL-1?'Δες αποτελέσματα':'Επόμενη ερώτηση'):'Παράλειψη (χωρίς βαθμό)';
 $('seminarQuestionState').textContent=prior?'Η απάντηση καταχωρίστηκε. Διάβασε τη λύση και πάτησε Επόμενη όταν είσαι έτοιμος.':
  window.EkabAIGrade?.available()?'Γράψε την απάντησή σου και πάτησε «Υποβολή αξιολόγησης».':'Η υπηρεσία αξιολόγησης δεν είναι διαθέσιμη. Η απάντησή σου διατηρείται.';
}
function renderResults(){
 const run=current().mixedRun,items=Object.entries(run.responses);
 const correct=items.filter(([,r])=>r.grade==='right').length;
 const wrong=items.filter(([,r])=>r.grade==='needs').length;
 const skip=items.filter(([,r])=>r.grade==='skipped').length;
 const mcCorrect=items.filter(([k,r])=>run.items[Number(k)].type==='multiple'&&r.grade==='right').length;
 const writtenCorrect=items.filter(([k,r])=>run.items[Number(k)].type==='written'&&r.grade==='right').length;
 $('seminarMixedScore').textContent='Σωστές: '+correct+'/10 · Λάθος: '+wrong+' · Παραλείψεις: '+skip;
 $('seminarMixedBreakdown').textContent='Πολλαπλής επιλογής: '+mcCorrect+'/7 · Ανάπτυξης: '+writtenCorrect+'/3';
}
function nextMixed(){
 
 const run=current()?.mixedRun;if(!run)return;
 run.pos=Math.min(TOTAL,run.pos+1);
 save();renderMixed();
}
function gradeWritten(kind){
 const p=current(),run=p?.mixedRun,item=run?.items[run.pos];
 if(!item||item.type!=='written'||run.responses[run.pos]||!['right','needs','skipped'].includes(kind))return;
 run.responses[run.pos]={grade:kind,checkedBy:kind==='skipped'?'no_grade':'service'};
 const index=item.unit*4+item.prompt;
 if(kind!=='skipped'){
  p.right=p.right.filter(i=>i!==index);p.needs=p.needs.filter(i=>i!==index);
  p[kind==='right'?'right':'needs'].push(index);
 }
 save();updateCourseProgress();
 $('seminarQuestionState').textContent=kind==='skipped'?'Δεν καταχωρίστηκε βαθμολογία. Συνέχισε στην επόμενη.':
  kind==='right'?'✓ Σωστή απάντηση.':'Χρειάζεται διόρθωση. Δες τη σωστή απάντηση.';
 $('seminarGradeAI').disabled=true;$('seminarQuizReveal').hidden=true;
 $('seminarQuestionNotes').readOnly=true;
 $('seminarNextQuestion').textContent=run.pos===TOTAL-1?'Αποτελέσματα':'Επόμενη ερώτηση';
 $('seminarNextQuestion').hidden=false;
}
function repeatMixed(){
 if(!selected)return;
 const p=current(),run=p.mixedRun;
 if(run&&run.pos<TOTAL&&completedCount(run)<TOTAL){
  if(!confirm('Νέο τεστ; Η τρέχουσα προσπάθεια θα αντικατασταθεί. Η πρόοδος της τρέχουσας προσπάθειας θα μηδενιστεί. Το ιστορικό άλλων ενοτήτων δεν επηρεάζεται.'))return;
 }
 p.mixedRun=createRun();save();updateCourseProgress();renderMixed();
}
function restartOralCycle(){
 if(!selected||scenarioSubmitting)return;
 if(!confirm('Νέος κύκλος 12 κλινικών σεναρίων για '+selected.name+'; Οι απαντήσεις και η πρόοδος του προηγούμενου κύκλου θα μηδενιστούν. Η θεωρία και τα τεστ δεν επηρεάζονται.'))return;
 const p=current();
 p.scenarioHistory.push({completed:Object.keys(p.scenarioGrades).length,grades:Object.values(p.scenarioGrades).map(x=>x.verdict)});
 p.scenarioHistory=p.scenarioHistory.slice(-20);
 scenarioEpoch++;scenarioError='';
 for(let i=0;i<12;i++)visibleOralDrafts.delete(oralDraftKey(selected.id,i));
 p.scenarioGrades={};p.scenarioFeedback={};p.oralNotes={};p.oral=[];p.retryIndices=[];
 oral=0;save();updateCourseProgress();renderOral();
}
const activeOralIndices=p=>p.retryIndices.length?p.retryIndices:Array.from({length:12},(_,i)=>i);
function startIncorrectRetry(){
 if(!selected||scenarioSubmitting)return;
 const p=current();
 if(p.retryIndices.length||!selected.units.every((_,i)=>!!p.scenarioGrades[i]))return;
 const incorrect=Array.from({length:12},(_,i)=>i).filter(i=>p.scenarioGrades[i].verdict==='incorrect');
 if(!incorrect.length)return;
 if(!confirm('Να επαναλάβεις '+incorrect.length+' λανθασμένα σενάρια; Οι υπόλοιπες βαθμολογίες δεν θα αλλάξουν.'))return;
 p.scenarioHistory.push({kind:'incorrect_retry',at:new Date().toISOString(),before:incorrect.map(index=>({
  index,answer:p.oralNotes[index]||'',grade:{...p.scenarioGrades[index]},
  feedback:p.scenarioFeedback[index]?{...p.scenarioFeedback[index]}:null
 }))});
 p.scenarioHistory=p.scenarioHistory.slice(-20);p.retryIndices=incorrect;
 scenarioEpoch++;scenarioError='';
 for(const i of incorrect){
  delete p.scenarioGrades[i];delete p.scenarioFeedback[i];delete p.oralNotes[i];
  visibleOralDrafts.delete(oralDraftKey(selected.id,i));
 }
 oral=incorrect[0];save();updateCourseProgress();renderOral();
}
function finishIncorrectRetry(p){
 if(!p.retryIndices.length||!p.retryIndices.every(i=>!!p.scenarioGrades[i]))return;
 const attempt=[...p.scenarioHistory].reverse().find(x=>x?.kind==='incorrect_retry'&&!x.after);
 if(attempt)attempt.after=p.retryIndices.map(index=>({index,verdict:p.scenarioGrades[index].verdict}));
 p.retryIndices=[];save();updateCourseProgress();
}
const oralAnswerReady=(p,i)=>!!p.scenarioGrades[i]||
 (visibleOralDrafts.has(oralDraftKey(selected.id,i))&&(p.oralNotes[i]||'').trim().length>=20);
function renderOralDraftProgress(){
 const p=current(),active=activeOralIndices(p),ready=active.filter(i=>oralAnswerReady(p,i)).length;
 $('seminarDraftProgress').textContent='Απαντημένα: '+ready+'/'+active.length+(p.retryIndices.length?' · Επανάληψη λανθασμένων σεναρίων.':' · Μπορείς να διορθώσεις τις απαντήσεις πριν από την τελική υποβολή.');
 const submit=$('seminarScenarioSubmit');
 submit.disabled=scenarioSubmitting||ready!==active.length;
 submit.textContent=scenarioSubmitting?'Αξιολογούνται τα σενάρια…':
  p.retryIndices.length?'Υποβολή επανάληψης ('+active.length+' σενάρια)':
  Object.keys(p.scenarioGrades).length?'Συνέχεια τελικής αξιολόγησης':'Τελική υποβολή και αξιολόγηση (12 σενάρια)';
}
function renderOralResults(){
 const p=current(),host=$('seminarOralResultsList');
 $('seminarOralQuestion').hidden=true;$('seminarOralResults').hidden=false;
 host.replaceChildren();
 const counts={correct:0,incorrect:0,partial:0,uncertain:0};
 const labels={correct:'Σωστό',incorrect:'Λάθος',partial:'Μερικώς σωστό',uncertain:'Χρειάζεται επανέλεγχο'};
 for(let i=0;i<12;i++){
  const u=selected.units[i],grade=p.scenarioGrades[i],verdict=grade?.verdict||'uncertain';
  counts[verdict]++;
  const item=make('details','seminar-result-item seminar-result-'+verdict);
  const heading=make('summary','seminar-result-heading');
  const name=make('span','seminar-result-name',(i+1)+'. '+u[0]);
  const flag=make('span','seminar-result-flag',labels[verdict]||labels.uncertain);
  heading.append(name,flag);item.append(heading);
  const body=make('div','seminar-result-detail');
  const caseTitle=make('strong',null,'Σενάριο');
  const caseText=make('p',null,u[4]);
  body.append(caseTitle,caseText);
  const result=make('div','ai-grading-result');
  const feedback=p.scenarioFeedback[i];
  if(window.EkabAIGrade&&feedback)
   window.EkabAIGrade.render(result,{...feedback,studentAnswer:p.oralNotes[i]||'',referenceAnswer:u[2]});
  else{
   result.textContent='Η απάντησή σου: '+(p.oralNotes[i]||'')+' · Εκπαιδευτική προτεραιότητα: '+u[2];
  }
  body.append(result);item.append(body);host.append(item);
 }
 $('seminarOralSummary').textContent=
  '✓ '+counts.correct+' σωστά · ✗ '+counts.incorrect+' λάθη · '+counts.partial+' μερικώς σωστά · '+counts.uncertain+' για επανέλεγχο';
 $('seminarScenarioStatus').textContent='';
 const retry=$('seminarRetryIncorrect');retry.hidden=!counts.incorrect;
 retry.textContent='Επανάληψη '+counts.incorrect+' λανθασμένων σεναρίων';
 const archive=$('seminarRetryHistoryList');archive.replaceChildren();
 const history=p.scenarioHistory.filter(x=>x?.kind==='incorrect_retry').slice(-10).reverse();
 $('seminarRetryHistory').hidden=history.length===0;
 for(const attempt of history){
  const details=make('details','seminar-retry-history-item');
  details.append(make('summary',null,'Επανάληψη · '+(attempt.at||'').slice(0,10)));
  for(const before of (Array.isArray(attempt.before)?attempt.before:[]).slice(0,12)){
   if(!Number.isInteger(before.index)||before.index<0||before.index>=12)continue;
   const after=attempt.after?.find(x=>x.index===before.index);
   const entry=make('div','seminar-retry-archive');
   entry.append(make('strong',null,(before.index+1)+'. '+selected.units[before.index][0]+
    ' · Πριν: '+(before.grade?.verdict||'χωρίς βαθμό')+' · Μετά: '+(after?.verdict||'εκκρεμεί')));
   if(before.answer)entry.append(make('p',null,'Προηγούμενη απάντηση: '+before.answer));
   if(before.feedback?.explanation)entry.append(make('p',null,'Παλαιότερη αξιολόγηση: '+before.feedback.explanation));
   details.append(entry);
  }
  archive.append(details);
 }
}
function renderOral(){
 if(!selected)return;
 const p=current();finishIncorrectRetry(p);
 const active=activeOralIndices(p),finished=selected.units.every((_,i)=>Boolean(p.scenarioGrades[i]));
 $('seminarRestartOral').hidden=false;
 $('seminarRestartOral').disabled=scenarioSubmitting;
 if(finished){renderOralResults();return;}
 $('seminarOralQuestion').hidden=false;$('seminarOralResults').hidden=true;
 if(!active.includes(oral))oral=active[0];
 rememberView();
 const step=active.indexOf(oral),u=selected.units[oral],prior=p.scenarioGrades[oral];
 $('seminarOralCounter').textContent=(p.retryIndices.length?'Επανάληψη ':'Κλινικό σενάριο ')+(step+1)+' / '+active.length+(p.retryIndices.length?' · Αρχικό '+(oral+1):'');
 $('seminarOralTitle').textContent='Περιέγραψε τις ενέργειές σου, με σωστή σειρά: '+u[0];
 $('seminarOralCase').textContent=u[4];
 showReport('seminarOralCase','C',oral);
 const savedDraft=p.oralNotes[oral]||'',isVisible=!!prior||visibleOralDrafts.has(oralDraftKey(selected.id,oral));
 $('seminarOralNotes').value=isVisible?savedDraft:'';
 $('seminarOralNotes').readOnly=!!prior||scenarioSubmitting;
 $('seminarRestoreOralDraft').hidden=!!prior||!savedDraft||isVisible;
 $('seminarRestoreOralDraft').disabled=scenarioSubmitting;
 $('seminarScenarioResult').hidden=true;$('seminarScenarioResult').replaceChildren();
 $('seminarScenarioStatus').textContent=scenarioError||(prior?
  'Η απάντηση καταχωρίστηκε. Η αξιολόγηση θα εμφανιστεί συγκεντρωτικά όταν ολοκληρωθούν και τα 12.':
  'Συμπλήρωσε το σενάριο και προχώρησε στο επόμενο.');
 $('seminarPrevOral').disabled=scenarioSubmitting||step===0;
 $('seminarNextOral').disabled=scenarioSubmitting||step===active.length-1;
 $('seminarNextOral').textContent=step===active.length-1?'Τελευταίο σενάριο':'Επόμενο';
 renderOralDraftProgress();
}
async function submitOralBatch(){
 if(!selected||scenarioSubmitting)return;
 const p=current(),courseId=selected.id,epoch=scenarioEpoch;
 const active=activeOralIndices(p),missing=active.find(i=>!oralAnswerReady(p,i))??-1;
 if(missing!==-1){
  oral=missing;renderOral();$('seminarScenarioStatus').textContent='Χρειάζονται απαντήσεις σε όλα τα σενάρια αυτής της προσπάθειας (τουλάχιστον 20 χαρακτήρες το καθένα).';
  return;
 }
 const ai=window.EkabAIGrade;
 if(!ai||!ai.available()){
  scenarioError='Η υπηρεσία αξιολόγησης δεν είναι διαθέσιμη. Όλες οι απαντήσεις σου παραμένουν αποθηκευμένες.';
  renderOral();return;
 }
 if(!confirm('Να υποβληθούν τώρα τα σενάρια της προσπάθειας; Οι απαντήσεις που αξιολογούνται κλειδώνουν. Οι βαθμολογίες θα εμφανιστούν όλες μαζί στο τέλος.'))return;
 scenarioSubmitting=true;scenarioError='';
 $('seminarOralNotes').readOnly=true;
 $('seminarPrevOral').disabled=true;$('seminarNextOral').disabled=true;
 $('seminarRestartOral').disabled=true;
 renderOralDraftProgress();
 try{
  for(const caseId of active){
   if(changedVisit()||scenarioEpoch!==epoch)return;
   // A previous interrupted run can resume without spending requests on already graded cases.
   if(p.scenarioGrades[caseId])continue;
   $('seminarScenarioStatus').textContent='Αξιολογείται το σενάριο '+(active.indexOf(caseId)+1)+'/'+active.length+'. Τα αποτελέσματα θα εμφανιστούν μαζί στο τέλος.';
   const answer=(p.oralNotes[caseId]||'').trim();
   const result=await ai.evaluate({section:'seminar_case',courseId,caseIndex:caseId,answer});
   if(changedVisit()||scenarioEpoch!==epoch||!selected||selected.id!==courseId)return;
   current().scenarioGrades[caseId]={verdict:result.verdict,criticalError:!!result.criticalError};
   current().scenarioFeedback[caseId]={
    verdict:result.verdict,criticalError:!!result.criticalError,
    explanation:typeof result.explanation==='string'?result.explanation.slice(0,1100):'',
    takeaway:typeof result.takeaway==='string'?result.takeaway.slice(0,350):'',
    modelAnswer:typeof result.modelAnswer==='string'?result.modelAnswer.slice(0,700):''
   };
   save();updateCourseProgress();
  }
 }catch(err){
  scenarioError='Η αξιολόγηση διακόπηκε: '+(err?.userMessage||'Δοκίμασε ξανά σε λίγο.')+
   ' Οι ήδη αξιολογημένες απαντήσεις αποθηκεύτηκαν. Μπορείς να συνεχίσεις χωρίς να τις επαναυποβάλεις.';
 }finally{
  scenarioSubmitting=false;
  if(selected?.id===courseId&&scenarioEpoch===epoch)renderOral();
 }
}
function bind(){
 $('seminarTopic').addEventListener('change',showTopic);
 $('seminarTopicReturn').addEventListener('click',()=>{
  $('seminarTopic').value='';
  showTopic();
  $('seminarTopic').focus();
 });
 $('seminarBack').addEventListener('click',()=>{if(scenarioSubmitting)return;const url=new URL(location.href);url.hash='';url.searchParams.delete('review');history.replaceState(null,'',url);showHome();});
 document.querySelectorAll('[data-seminar-tab]').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.seminarTab)));
 $('seminarRestartQuiz').addEventListener('click',repeatMixed);
 $('seminarRestartOral').addEventListener('click',restartOralCycle);
 $('seminarRepeatQuiz').addEventListener('click',repeatMixed);
 $('seminarMarkStudied').addEventListener('click',()=>{toggleIn(current().studied,unit);save();switchView('theory');});
 $('seminarPrevUnit').addEventListener('click',()=>{unit=Math.max(0,unit-1);renderTheory();});
 $('seminarNextUnit').addEventListener('click',()=>{unit=Math.min(11,unit+1);renderTheory();});
 $('seminarNextQuestion').addEventListener('click',()=>{
  const run=current()?.mixedRun,item=run?.items[run.pos];
  if(!item)return;
  if(item.type==='multiple'){
   if(!run.responses[run.pos])return;
  }else if(!run.responses[run.pos]){
   run.responses[run.pos]={grade:'skipped'};save();updateCourseProgress();
  }
  nextMixed();
 });
 $('seminarQuestionNotes').addEventListener('input',event=>{
  const run=current()?.mixedRun,item=run?.items[run.pos];
  if(!item||item.type!=='written'||run.responses[run.pos])return;
  current().qNotes[item.unit*4+item.prompt]=event.target.value.slice(0,2000);save();
 });
 $('seminarGradeAI').addEventListener('click',async()=>{
  const run=current()?.mixedRun,item=run?.items[run.pos],ai=window.EkabAIGrade,status=$('seminarAIResult');
  if(!run||!item||item.type!=='written'||run.responses[run.pos])return;
  const answer=$('seminarQuestionNotes').value.trim();
  if(!ai){status.hidden=false;status.textContent='Η υπηρεσία αξιολόγησης δεν είναι διαθέσιμη.';return;}
  if(answer.length<3){status.hidden=false;status.textContent='Γράψε πρώτα τη δική σου απάντηση.';return;}
  if(!$('seminarQuestionSolution').hidden){status.hidden=false;status.textContent='Η ενδεικτική λύση έχει ήδη εμφανιστεί. Αυτή η απάντηση παραμένει χωρίς βαθμό.';return;}
  const courseId=selected.id,pos=run.pos,index=item.unit*4+item.prompt,button=$('seminarGradeAI');
  button.disabled=true;button.textContent='Γίνεται αξιολόγηση…';
  $('seminarQuestionNotes').readOnly=true;$('seminarQuizReveal').disabled=true;$('seminarNextQuestion').disabled=true;
  status.hidden=false;status.textContent='Έλεγχος γραπτής απάντησης…';
  try{
   const result=await ai.evaluate({section:'seminar',courseId,questionIndex:index,answer});
   if(changedVisit()||selected?.id!==courseId||view!=='quiz'||current().mixedRun!==run||run.pos!==pos)return;
   if(!$('seminarQuestionSolution').hidden){status.textContent='Δεν καταχωρίστηκε αποτέλεσμα επειδή εμφανίστηκε η λύση.';return;}
   ai.render(status,result);
   if(result.verdict==='correct')gradeWritten('right');
   else if(result.verdict==='partial'||result.verdict==='incorrect')gradeWritten('needs');
   else gradeWritten('skipped');
  }catch(error){
   if(changedVisit()||selected?.id!==courseId||view!=='quiz'||current().mixedRun!==run||run.pos!==pos)return;
   status.className='ai-grading-result ai-grading-unavailable';
   status.textContent=error?.userMessage||'Η αξιολόγηση δεν ολοκληρώθηκε.';
  }finally{
   if(selected?.id===courseId&&view==='quiz'&&current().mixedRun===run&&run.pos===pos){
    button.disabled=!!run.responses[pos];button.textContent=run.responses[pos]?'Ολοκληρώθηκε':'Υποβολή αξιολόγησης';
    $('seminarQuestionNotes').readOnly=!!run.responses[pos];
    $('seminarQuizReveal').disabled=!!run.responses[pos];$('seminarNextQuestion').disabled=false;
   }
  }
 });
 $('seminarQuizReveal').addEventListener('click',()=>{
  $('seminarQuestionSolution').hidden=false;
  gradeWritten('skipped');
 });
 $('seminarPrevOral').addEventListener('click',()=>{if(scenarioSubmitting)return;const a=activeOralIndices(current()),i=a.indexOf(oral);oral=a[Math.max(0,i-1)]??oral;renderOral();});
 $('seminarNextOral').addEventListener('click',()=>{if(scenarioSubmitting)return;const a=activeOralIndices(current()),i=a.indexOf(oral);oral=a[Math.min(a.length-1,i+1)]??oral;renderOral();});
 $('seminarRestoreOralDraft').addEventListener('click',()=>{
  const p=current();if(!p||scenarioSubmitting||p.scenarioGrades[oral])return;
  visibleOralDrafts.add(oralDraftKey(selected.id,oral));
  $('seminarOralNotes').value=p.oralNotes[oral]||'';
  $('seminarRestoreOralDraft').hidden=true;
  renderOralDraftProgress();$('seminarOralNotes').focus();
 });
 $('seminarOralNotes').addEventListener('input',e=>{
  const p=current();if(!p||scenarioSubmitting||p.scenarioGrades[oral])return;
  scenarioError='';
  visibleOralDrafts.add(oralDraftKey(selected.id,oral));
  $('seminarRestoreOralDraft').hidden=true;
  p.oralNotes[oral]=e.target.value.slice(0,3500);save();
  $('seminarScenarioStatus').textContent=unsaved.has(selected.id)?'Η απάντηση δεν αποθηκεύτηκε.':'Η απάντηση αποθηκεύτηκε. Συνέχισε όταν είσαι έτοιμος.';
  renderOralDraftProgress();
 });
 $('seminarScenarioSubmit').addEventListener('click',submitOralBatch);
 $('seminarRetryIncorrect').addEventListener('click',startIncorrectRetry);
 $('seminarExport').addEventListener('click',()=>{
  const payload={type:'ekab-seminar-prep',version:1,exportedAt:new Date().toISOString(),progress};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=make('a');
  a.href=url;a.download='ekab-seminars-progress.json';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 $('seminarImport').addEventListener('change',importSeminars);
 window.addEventListener('hashchange',()=>{
  if(scenarioSubmitting)return;
  const id=location.hash.slice(1),next=COURSES.find(c=>c.id===id);
  if(next&&(!selected||selected.id!==id))openCourse(id,false);
  else if(!next&&selected)showHome();
 });
}
// Keep an active draft intact when another tab changes a different seminar.
function refreshProgress(){
 if(changedVisit()||scenarioSubmitting||unsaved.size)return;
 try{
  const fresh=storedSeminars();
  const next=cleanRecord(fresh);
  if(selected&&JSON.stringify(fresh[selected.id])===JSON.stringify(baseline[selected.id])){
   next[selected.id]=current();progress=next;baseline=fresh;
   return;
  }
  progress=next;baseline=fresh;
  visibleOralDrafts.clear();
  if(!selected){showHome();return;}
  updateCourseProgress();
  if(view==='theory')renderTheory();
  else if(view==='quiz')renderMixed();
  else if(view==='oral')renderOral();
 }catch{
  $('seminarSaveStatus').textContent='Η πρόοδος δεν ανανεώθηκε στην οθόνη. Ανανέωσε τη σελίδα πριν συνεχίσεις.';
 }
}
window.addEventListener('ekab:cloud-applied',refreshProgress);
window.addEventListener('storage',event=>{
 if(changedVisit())return;
 if(event.key===STORE||event.key===null)refreshProgress();
});
if(COURSES.length!==5||COURSES.some(c=>c.units?.length!==12||c.units.some(u=>u.length!==5)||MCQ[c.id]?.length!==12||MCQ[c.id].some(q=>q.length!==6||new Set(q.slice(1,5)).size!==4))){
 $('seminarCards').textContent='Το εκπαιδευτικό υλικό δεν φορτώθηκε πλήρως.';
}else{
 bind();
 if(sectionMode==='study')document.querySelectorAll('[data-seminar-tab]').forEach(b=>{b.hidden=b.dataset.seminarTab!=='theory';});
 if(sectionMode==='practice')document.querySelectorAll('[data-seminar-tab="theory"]').forEach(b=>{b.hidden=true;});
 showHome();
}
})();
