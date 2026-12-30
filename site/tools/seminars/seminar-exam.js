/* Διασωστική Σπουδή — seminar practice exam: a timed written test with no feedback until the end,
 * and a step-by-step practical scenario debriefed at the end, as in the real courses.
 * Results stay on this device under their own key; seminar study progress is not touched. */
(function(){
'use strict';
const EXAM=window.EkabSeminarExam||{},MCQ=window.EkabSeminarMCQ||{};
const STORE='ekab.seminar-exam.v1';
const QUESTIONS=20,SECONDS_PER_QUESTION=60,TARGET=80;
const $=id=>document.getElementById(id);
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
const shuffle=items=>{const a=Array.from(items);for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
let course=null,state=null,timer=null;

// The tab retains only indices, choices and the original deadline. Rebuild all
// prompts from this edition's bank, never from storage.
const runKey=()=> 'ekab.seminar.active.erc2025-1.'+course.id;
const writtenBank=()=>[...(MCQ[course.id]||[]),...EXAM[course.id].written];
// The reset token also invalidates a sleeping tab that missed a storage event.
function scope(){
 try{return JSON.stringify([localStorage.getItem('ekab.gs.context.v1'),localStorage.getItem('ekab.seminar.reset.v1.'+course.id)])}
 catch{return null}
}
let openedScope;
function resetView(){
 if(!course)return;
 openedScope=scope();
 home();
}
function changedScope(){
 if(!course||openedScope===scope())return false;
 resetView();
 return true;
}
window.addEventListener('ekab:study-context',resetView);
window.addEventListener('storage',e=>{
 if(e.key===null||e.key==='ekab.gs.context.v1'||e.key==='ekab.seminar.reset.v1.'+course?.id)changedScope();
 if(course&&!state&&e.key===STORE&&$('seminarExam').querySelector('.seminar-exam-intro'))home();
});
function remember(){
 try{
  const {kind,pos,deadline}=state;
  const rows=(state.items||state.steps).map(({index,order,choice})=>({index,order,choice}));
  sessionStorage.setItem(runKey(),JSON.stringify({kind,pos,deadline,rows,scope:openedScope}));
 }catch{
  $('seminarSaveStatus').textContent='Η θέση της εξέτασης δεν αποθηκεύτηκε. Κράτησε ανοιχτή την καρτέλα.';
 }
}
function discard(){
 try{sessionStorage.removeItem(runKey());}catch{/* Storage disabled. */}
}
const validIndex=(i,size)=>Number.isInteger(i)&&i>=0&&i<size;
function validOrder(row,size){
 return Array.isArray(row.order)&&row.order.length===size&&new Set(row.order).size===size&&
  row.order.every(i=>validIndex(i,size))&&(row.choice===null||validIndex(row.choice,size));
}
function restoreWritten({rows,deadline,pos}){
 const bank=writtenBank();
 if(!Number.isFinite(deadline)||deadline>Date.now()+QUESTIONS*SECONDS_PER_QUESTION*1000)return null;
 if(rows.length!==QUESTIONS||new Set(rows.map(row=>row.index)).size!==QUESTIONS)return null;
 if(!rows.every(row=>validIndex(row.index,bank.length)&&validOrder(row,4)))return null;
 const items=rows.map(({index,order,choice})=>({index,order,choice,q:bank[index]}));
 return {kind:'written',pos,items,deadline};
}
function restoreScenario({rows,pos}){
 const bank=EXAM[course.id].scenario.steps;
 if(rows.length!==bank.length||!rows.every((row,i)=>row.index===i&&validOrder(row,bank[i].options.length)&&(i>=pos||row.choice!==null)))return null;
 const steps=rows.map(({index,order,choice})=>({index,order,choice,s:bank[index]}));
 return {kind:'scenario',pos,steps};
}
function restore(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(runKey()));
  if(!openedScope||(saved?.scope??'[null,null]')!==openedScope)return null;
  if(!Array.isArray(saved?.rows)||!validIndex(saved.pos,saved.rows.length))return null;
  if(saved.kind==='written')return restoreWritten(saved);
  if(saved.kind==='scenario')return restoreScenario(saved);
 }catch{/* Stale or unavailable entry. */}
 return null;
}
function expired(){
 if(changedScope())return true;
 if(state?.kind!=='written'||Date.now()<state.deadline)return false;
 finishWritten(true);
 return true;
}
function showWritten(){
 stopTimer();
 if(expired())return;
 timer=setInterval(()=>{if(!expired())paintClock();},1000);
 renderQuestion();
}
window.addEventListener('pageshow',()=>{if(!changedScope()&&state?.kind==='written')showWritten();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)expired();});

function history(){
 try{
  const raw=localStorage.getItem(STORE);
  if(raw===null)return {};
  const v=JSON.parse(raw);
  return v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 }catch{return null;}
}
function saveAttempt(kind,result){
 const all=history();
 if(!all)return false;
 const mine=all[course.id]??{};
 if(typeof mine!=='object'||Array.isArray(mine)||Object.hasOwn(mine,kind)&&!Array.isArray(mine[kind]))return false;
 const now=Date.now();
 const attempts=[{...result,at:now},...(Array.isArray(mine[kind])?mine[kind]:[])];
 const successes=attempts.filter(r=>{
  if(r?.total!==result.total||!Number.isInteger(r.score)||r.score>result.total)return false;
  if(!Number.isSafeInteger(r.at)||r.at<Date.UTC(2000,0,1)||r.at>now)return false;
  return kind==='scenario'?r.critical===0&&r.score===r.total:r.score*100>=TARGET*r.total;
 });
 const first=successes.sort((a,b)=>a.at-b.at)[0];
 mine[kind]=attempts.slice(0,10);
 if(first&&!mine[kind].includes(first))mine[kind].push(first);
 all[course.id]=mine;
 try{localStorage.setItem(STORE,JSON.stringify(all));return true;}catch{return false;}
}
function record(kind,result,box){
 if(saveAttempt(kind,result))return;
 const warning=make('p','seminar-save-error','Το αποτέλεσμα δεν αποθηκεύτηκε και δεν θα μετρήσει στη βεβαίωση. Κράτησε αντίγραφο πριν φύγεις.');
 warning.setAttribute('role','alert');
 box.append(warning);
}
function lastLine(kind){
 const data=history();
 if(!data)return 'Το ιστορικό δεν είναι διαθέσιμο.';
 const last=data[course.id]?.[kind]?.[0];
 if(!last)return 'Δεν έχεις δώσει ακόμη.';
 return 'Τελευταία φορά: '+last.score+'/'+last.total+' ('+Math.round(100*last.score/last.total)+'%)'+(kind==='scenario'&&last.critical?' · κρίσιμα λάθη: '+last.critical:'')+'.';
}
function stopTimer(){if(timer){clearInterval(timer);timer=null;}}
let examVisit=new AbortController();
function root(){
 examVisit.abort();
 examVisit=new AbortController();
 const r=$('seminarExam');r.replaceChildren();return r;
}

function home(){
 stopTimer();discard();state=null;
 const exam=EXAM[course.id],r=root();
 const intro=make('div','panel seminar-exam-intro');
 intro.append(make('h3',null,'Δοκιμαστική εξέταση '+course.name),make('p',null,exam.format),
  make('p','small muted','Οι ερωτήσεις γράφτηκαν για την εφαρμογή από τις οδηγίες· δεν είναι οι επίσημες ερωτήσεις του σεμιναρίου και δεν αποτελούν πιστοποίηση. Το όριο επιτυχίας το ορίζει το κέντρο εκπαίδευσης· εδώ στόχος εξάσκησης είναι '+TARGET+'%.'));
 const written=make('section','panel seminar-exam-card');
 const startWritten=make('button','btn','Ξεκίνα γραπτό τεστ');startWritten.type='button';startWritten.dataset.examStart='written';
 startWritten.addEventListener('click',startWrittenExam);
 written.append(make('h4',null,'Γραπτό τεστ'),make('p',null,QUESTIONS+' ερωτήσεις πολλαπλής επιλογής, '+QUESTIONS+' λεπτά. Τα αποτελέσματα φαίνονται μόνο στο τέλος, όπως στην πραγματική εξέταση.'),make('p','small muted',lastLine('written')),startWritten);
 const practical=make('section','panel seminar-exam-card');
 const startScenario=make('button','btn','Ξεκίνα πρακτικό σενάριο');startScenario.type='button';startScenario.dataset.examStart='scenario';
 startScenario.addEventListener('click',startScenarioExam);
 practical.append(make('h4',null,exam.scenario.title),make('p',null,'Βήμα-βήμα αποφάσεις σε πραγματικό χρόνο. Η αξιολόγηση και τα κρίσιμα λάθη φαίνονται στο τέλος.'),make('p','small muted',lastLine('scenario')),startScenario);
 r.append(intro,written,practical);
}

function startWrittenExam(){
 const bank=writtenBank();
 const items=shuffle(bank.map((_,i)=>i)).slice(0,QUESTIONS).map(index=>({index,q:bank[index],order:shuffle([0,1,2,3]),choice:null}));
 state={kind:'written',items,pos:0,deadline:Date.now()+items.length*SECONDS_PER_QUESTION*1000};
 showWritten();
}
function paintClock(){
 const el=$('seminarExamClock');if(!el)return;
 const left=Math.max(0,Math.round((state.deadline-Date.now())/1000));
 el.textContent='⏱ '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 el.classList.toggle('is-low',left<120);
}
function renderQuestion(){
 remember();
 const r=root(),item=state.items[state.pos],q=item.q;
 const box=make('section','panel seminar-practice seminar-exam-run');
 const head=make('div','seminar-exam-head');
 const clock=make('span','seminar-exam-clock');clock.id='seminarExamClock';clock.setAttribute('role','timer');
 head.append(make('span',null,'Ερώτηση '+(state.pos+1)+' από '+state.items.length),clock);
 const answered=state.items.filter(i=>i.choice!==null).length;
 const bar=make('div','seminar-exam-bar');const fill=make('span');fill.style.width=Math.round(100*answered/state.items.length)+'%';bar.append(fill);
 box.append(head,bar,make('h3',null,q[0]));
 const choices=make('div','seminar-exam-choices');
 item.order.forEach((original,j)=>{
  const label=make('label','seminar-mcq-option');
  const radio=make('input');radio.type='radio';radio.name='seminarExamAnswer';radio.value=String(original);radio.checked=item.choice===original;
  radio.addEventListener('change',()=>{if(expired())return;item.choice=original;remember();fill.style.width=Math.round(100*state.items.filter(i=>i.choice!==null).length/state.items.length)+'%';});
  label.append(radio,make('span','seminar-mcq-label',String.fromCharCode(913+j)+'. '+q[original+1]));
  choices.append(label);
 });
 const nav=make('div','seminar-practice-actions');
 const prev=make('button','btn compact ghost','Προηγούμενη');prev.type='button';prev.disabled=state.pos===0;
 prev.addEventListener('click',()=>{if(expired())return;state.pos--;renderQuestion();});
 const last=state.pos===state.items.length-1;
 const next=make('button','btn compact',last?'Υποβολή τεστ':'Επόμενη');next.type='button';next.dataset.examNext='';
 next.addEventListener('click',()=>{
  if(expired())return;
  if(!last){state.pos++;renderQuestion();return;}
  const blank=state.items.filter(i=>i.choice===null).length;
  if(blank&&!confirm('Έχεις '+blank+' αναπάντητες ερωτήσεις. Υποβολή;'))return;
  if(!expired())finishWritten(false);
 });
 const quit=make('button','btn compact ghost','Διακοπή');quit.type='button';quit.addEventListener('click',()=>{if(!expired()&&confirm('Διακοπή του τεστ χωρίς αποτέλεσμα;')&&!expired())home();});
 nav.append(prev,next,quit);
 box.append(choices,nav);r.append(box);paintClock();
 promptTools(box.querySelector('h3'),course.id,'M',item.index,examVisit.signal);
}
function finishWritten(timeUp){
 discard();
 stopTimer();
 const items=state.items,score=items.filter(i=>i.choice===0).length,total=items.length,pct=Math.round(100*score/total);
 const r=root(),box=make('section','panel seminar-practice seminar-exam-result');
 box.append(make('h3',null,(timeUp?'Τέλος χρόνου. ':'')+'Αποτέλεσμα: '+score+'/'+total+' ('+pct+'%)'),
  make('p','seminar-exam-verdict '+(pct>=TARGET?'is-pass':'is-fail'),pct>=TARGET?'✓ Πάνω από τον στόχο εξάσκησης '+TARGET+'%.':'✗ Κάτω από τον στόχο εξάσκησης '+TARGET+'%. Ξαναδιάβασε τις θεματικές παρακάτω.'));
 record('written',{score,total},box);
 const wrong=items.filter(i=>i.choice!==0);
 if(wrong.length){
  box.append(make('h4',null,'Ερωτήσεις για επανάληψη'));
  const list=make('ol','seminar-exam-review');
  for(const i of wrong){
   const li=make('li');
   li.append(make('strong',null,i.q[0]),make('p',null,'Η απάντησή σου: '+(i.choice===null?'καμία':i.q[i.choice+1])),make('p','is-correct','Σωστή: '+i.q[1]),make('p','small muted',i.q[5]));
   promptTools(li.querySelector('strong'),course.id,'M',i.index,examVisit.signal);
   list.append(li);
  }
  box.append(list);
 }
 const again=make('button','btn','Νέο τεστ');again.type='button';again.addEventListener('click',startWrittenExam);
 const back=make('button','btn secondary','Πίσω στην εξέταση');back.type='button';back.addEventListener('click',home);
 const nav=make('div','seminar-practice-actions');nav.append(again,back);box.append(nav);
 state=null;r.append(box);if(!r.hidden)window.scrollTo({top:0,behavior:'instant'});
}

function startScenarioExam(){
 stopTimer();
 state={kind:'scenario',steps:EXAM[course.id].scenario.steps.map((s,index)=>({s,index,order:shuffle(s.options.map((_,i)=>i)),choice:null})),pos:0};
 renderStep();
}
function renderStep(){
 remember();
 const sc=EXAM[course.id].scenario,item=state.steps[state.pos],r=root();
 const box=make('section','panel seminar-practice seminar-exam-run');
 const head=make('div','seminar-exam-head');head.append(make('span',null,'Βήμα '+(state.pos+1)+' από '+state.steps.length));
 box.append(head,make('h3',null,sc.title));
 if(state.pos===0)box.append(make('p','seminar-exam-scene',sc.intro));
 box.append(make('p','seminar-exam-situation',item.s.situation));
 const choices=make('div','seminar-exam-choices');
 const next=make('button','btn compact',state.pos===state.steps.length-1?'Τέλος σεναρίου':'Επόμενο βήμα');next.type='button';next.disabled=item.choice===null;next.dataset.examNext='';
 item.order.forEach((original,j)=>{
  const label=make('label','seminar-mcq-option');
  const radio=make('input');radio.type='radio';radio.name='seminarExamStep';radio.value=String(original);radio.checked=item.choice===original;
  radio.addEventListener('change',()=>{if(changedScope())return;item.choice=original;remember();next.disabled=false;});
  label.append(radio,make('span','seminar-mcq-label',String.fromCharCode(913+j)+'. '+item.s.options[original][0]));
  choices.append(label);
 });
 next.addEventListener('click',()=>{if(changedScope()||item.choice===null)return;if(state.pos<state.steps.length-1){state.pos++;renderStep();}else finishScenario();});
 const quit=make('button','btn compact ghost','Διακοπή');quit.type='button';quit.addEventListener('click',()=>{if(confirm('Διακοπή του σεναρίου χωρίς αποτέλεσμα;'))home();});
 const nav=make('div','seminar-practice-actions');nav.append(next,quit);
 box.append(choices,nav);r.append(box);
 promptTools(box.querySelector('.seminar-exam-situation'),course.id,'P',item.index,examVisit.signal);
}
function finishScenario(){
 discard();
 const steps=state.steps,total=steps.length;
 const picked=steps.map(i=>i.s.options[i.choice]);
 const score=picked.filter(o=>o[1]).length,critical=picked.filter(o=>!o[1]&&o[3]).length;
 const r=root(),box=make('section','panel seminar-practice seminar-exam-result');
 const passed=!critical&&score===total;
 box.append(make('h3',null,'Αξιολόγηση σεναρίου: '+score+'/'+total+' σωστά βήματα'),
  make('p','seminar-exam-verdict '+(passed?'is-pass':'is-fail'),passed?'✓ Όλα τα βήματα σωστά, χωρίς κρίσιμο λάθος.':critical?'✗ '+critical+' κρίσιμα λάθη: στην πραγματική αξιολόγηση ένα κρίσιμο λάθος συνήθως σημαίνει επανάληψη.':'Χωρίς κρίσιμο λάθος, αλλά με βήματα για βελτίωση.'));
 record('scenario',{score,total,critical},box);
 const list=make('ol','seminar-exam-review');
 steps.forEach((i,n)=>{
  const o=picked[n],li=make('li',o[1]?'is-right':'is-wrong');
  li.append(make('strong',null,i.s.situation),make('p',null,(o[1]?'✓ ':(o[3]?'✗ Κρίσιμο λάθος: ':'✗ '))+o[0]),make('p','small muted',o[2]));
  if(!o[1])li.append(make('p','is-correct','Σωστή ενέργεια: '+i.s.options.find(x=>x[1])[0]));
  promptTools(li.querySelector('strong'),course.id,'P',i.index,examVisit.signal);
  list.append(li);
 });
 box.append(list);
 const again=make('button','btn','Ξανά το σενάριο');again.type='button';again.addEventListener('click',startScenarioExam);
 const back=make('button','btn secondary','Πίσω στην εξέταση');back.type='button';back.addEventListener('click',home);
 const nav=make('div','seminar-practice-actions');nav.append(again,back);box.append(nav);
 state=null;r.append(box);if(!r.hidden)window.scrollTo({top:0,behavior:'instant'});
}

function promptTools(title,id,kind,index,signal,solution=false,returning=null){
 const button=reportButton(id,kind,index,solution);
 const tools=make('span','seminar-prompt-tools');
 tools.dataset.point='S1-'+id+'-'+kind+String(index+1).padStart(2,'0');
 tools.append(button);
 title.after(tools);
 signal.addEventListener('abort',()=>tools.remove(),{once:true});
 import('../../app/study/seminar-prompt.mjs?v=1').then(({attachPrompt})=>{
  attachPrompt(title,button,tools.dataset.point,signal,solution,returning);
 }).catch(()=>{ /* The report stays available on an older offline copy. */ });
}
function reportButton(id,kind,index,passage=false){
 const point='S1-'+id+'-'+kind+String(index+1).padStart(2,'0');
 const button=make('button','btn compact ghost seminar-report','Λάθος εδώ;');
 button.type='button';
 button.title='Αναφορά λάθους';
 button.setAttribute('aria-label','Λάθος εδώ; Αναφορά για '+point);
 button.onclick=async()=>{
  try{
   const {openReport}=await import('../../services/report/report.mjs?v=38');
   delete button.dataset.reportRetry;
   if(button.isConnected&&button.getClientRects().length)openReport('',{question:point,passage});
  }catch{button.dataset.reportRetry='1';button.textContent='Δεν φορτώθηκε. Δοκίμασε ξανά.'}
 };
 return button;
}
window.EkabSeminarExamUI={
 reportButton,promptTools,
 // Called by the seminar page when the exam tab opens; an exam in progress for the same course is kept.
 open(selected){
  if(!selected||!EXAM[selected.id]||!$('seminarExam'))return;
  if(course?.id===selected.id&&(state||$('seminarExam').querySelector('.seminar-exam-result'))){expired();return;}
  stopTimer();
  course=selected;openedScope=scope();
  state=restore();
  if(!changedScope()&&state?.kind==='written')showWritten();
  else if(state?.kind==='scenario')renderStep();
  else home();
 },
 close(){examVisit.abort();stopTimer();state=null;course=null;}
};
})();
