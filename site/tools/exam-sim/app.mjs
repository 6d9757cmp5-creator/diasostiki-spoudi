import { validAttempt, shouldResume } from './resume.mjs?v=1';
import { chapterReview, reviewDestination, scheduleReviews } from './review.mjs';
import { storeAttempt, saveProgress } from './history.mjs?v=4';
/* Exam simulation page (exam-sim.html?type=eoppep|saek). Practice format: all topics at once,
   move freely between them, change answers until «Παράδοση» or until time runs out.
   Answers, grade and AI feedback appear only at the end. Answers are kept on this device. */
import {FORMATS,drawEoppep,drawSaek,grade,remaining,clock} from './core.mjs';
import {shareButton} from './share.mjs?v=1';
const $=s=>document.querySelector(s);
const type=new URLSearchParams(location.search).get('type')==='saek'?'saek':'eoppep';
const F=FORMATS[type],KEY='ekab.examsim.'+type+'.v1';
let unreadable=false;
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{unreadable=true;return null}};
const save=s=>saveProgress(KEY,s);
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let state=load(),timer=null,semester='';
const root=$('#sim');
const LABEL={correct:'Σωστή',partial:'Μερικώς σωστή',incorrect:'Λάθος',uncertain:'Χωρίς βαθμό'};

async function bank(){
 const url=type==='eoppep'?'official_questions.json':'saek-exams-bank.json';
 const d=await (await fetch(url,{cache:'force-cache'})).json();return type==='eoppep'?d:d.items;
}
function seg(){
 const sems=['','Α','Β','Γ','Δ'];
 return '<div class="sim-seg" role="radiogroup" aria-label="Εξάμηνο">'+sems.map(v=>
  `<button type="button" role="radio" data-sem="${v}" aria-checked="${v===semester}">${v||'Όλα'}</button>`).join('')+'</div>';
}
function setup(){
 clearInterval(timer);
 const total=type==='eoppep'?F.groups.A+F.groups.B:F.count;
 root.innerHTML=`<div class="sim-card">
  ${type==='saek'?`<div class="sim-row"><span>Εξάμηνο</span>${seg()}</div>`:''}
  <div class="sim-row"><span>Θέματα</span><b>${total}${type==='eoppep'?' · '+F.groups.A+' γενικά (Α), '+F.groups.B+' ειδικά (Β)':''}</b></div>
  <div class="sim-row"><span>Χρόνος</span><b>${F.minutes/60} ώρες</b></div>
  <div class="sim-row"><span>Βαθμός</span><b>1–20 · βάση ${F.pass}</b></div>
 </div>
 <div class="sim-actions">${state&&!state.done?'<button type="button" class="sim-2" id="simResume">Συνέχεια</button>':''}<button type="button" class="sim-1" id="simStart">Έναρξη</button></div>`;
 root.querySelector('.sim-seg')?.addEventListener('click',e=>{const b=e.target.closest('[data-sem]');if(!b)return;semester=b.dataset.sem;
  for(const x of root.querySelectorAll('[data-sem]'))x.setAttribute('aria-checked',String(x===b))});
 $('#simResume')?.addEventListener('click',exam);
 $('#simStart').onclick=async()=>{
  if(unreadable&&!confirm('Η προηγούμενη εξέταση δεν ανοίγει. Να αντικατασταθεί με νέα;'))return;
  if(state&&!state.done&&!confirm('Να ξεκινήσει νέα εξέταση; Η τρέχουσα θα χαθεί.'))return;
  const selected=semester;
  const b=await bank();
  const topics=type==='eoppep'?drawEoppep(b):drawSaek(b,selected);
  state={type,semester:type==='saek'?(selected||'all'):undefined,startedAt:Date.now(),topics,answers:topics.map(()=>''),at:0,done:false};unreadable=false;save(state);exam();
 };
}
function reportButton(question,index){
 const b=document.createElement('button');
 b.type='button';
 b.className='sim-link btn compact ghost sim-report';
 b.textContent='Λάθος εδώ;';
 b.setAttribute('aria-label','Λάθος εδώ; Αναφορά για το θέμα '+(index+1));
 b.onclick=async()=>{
  try{
   const {openReport}=await import('../../services/report/report.mjs?v=4');
   if(b.isConnected&&b.getClientRects().length)openReport('Θέμα '+(index+1),{question});
  }catch{b.textContent='Δεν φορτώθηκε. Δοκίμασε ξανά.'}
 };
 return b;
}
function exam(){
 const s=state;
 try{history.replaceState({...history.state,examStart:s.startedAt},'');}catch{/* Storage may be disabled. */}
 if(expire())return;
 root.innerHTML=`<div class="sim-top"><span id="simCount"></span><span class="sim-time" id="simTime" role="timer" aria-live="off"></span></div>
 <div class="sim-card sim-q"><p class="sim-qt" id="simQ"></p>
 <label class="sim-sr" for="simA">Απάντηση</label><textarea id="simA" rows="9" placeholder="Γράψε την απάντησή σου"></textarea><div id="simReport"></div></div>
 <nav class="sim-nums" id="simNums" aria-label="Θέματα"></nav>
 <div class="sim-actions"><button type="button" class="sim-2" id="simPrev">Προηγούμενο</button><button type="button" class="sim-2" id="simNext">Επόμενο</button><button type="button" class="sim-1" id="simEnd">Παράδοση</button></div>`;
 const area=$('#simA');
 // Per-tab cursor coordinates only. Do not copy answers into another store.
 const cursorKey=KEY+'.positions';
 let positions={};
 try{
  const snapshot=JSON.parse(sessionStorage.getItem(cursorKey));
  if(snapshot?.start===s.startedAt && snapshot.positions && typeof snapshot.positions==='object')positions=snapshot.positions;
 }catch{/* Continue with an empty position map. */}
 function remember(){
  if(s.done||!area.isConnected)return;
  positions[s.at]=[area.selectionStart,area.selectionEnd,area.selectionDirection,area.scrollTop,area.value.length];
  try{sessionStorage.setItem(cursorKey,JSON.stringify({start:s.startedAt,positions}));}catch{/* Optional tab state. */}
 }
 function restore(){
  const row=positions[s.at];
  if(!Array.isArray(row)||row[4]!==area.value.length){
   area.setSelectionRange(0,0);area.scrollTop=0;return;
  }
  const [start,end,direction,top]=row;
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||start>end||end>area.value.length)return;
  area.setSelectionRange(start,end,direction==='backward'?'backward':'forward');
  if(Number.isFinite(top))area.scrollTop=top;
 }
 area.addEventListener('blur',remember);
 area.addEventListener('select',remember);
 area.addEventListener('keyup',remember);
 area.addEventListener('pointerup',remember);
 area.addEventListener('scroll',remember);
 window.addEventListener('pagehide',remember);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
 const show=()=>{
  $('#simCount').textContent='Θέμα '+(s.at+1)+' από '+s.topics.length;
  $('#simQ').textContent=s.topics[s.at].question;area.value=s.answers[s.at]||'';
  $('#simQ').dataset.reportQuestion=s.topics[s.at].id;
  $('#simReport').replaceChildren(reportButton(s.topics[s.at].id,s.at));
  $('#simNums').innerHTML=s.topics.map((_,i)=>`<button type="button" data-i="${i}" aria-label="Θέμα ${i+1}${s.answers[i].trim()?', απαντημένο':''}"${i===s.at?' aria-current="true"':''} class="${s.answers[i].trim()?'done':''}">${i+1}</button>`).join('');
  $('#simPrev').disabled=s.at===0;$('#simNext').disabled=s.at===s.topics.length-1;
  restore();
 };
 area.addEventListener('input',()=>{if(expire())return;s.answers[s.at]=area.value;save(s);remember();
  const number=$('#simNums').children[s.at],answered=!!area.value.trim();
  number.classList.toggle('done',answered);
  number.setAttribute('aria-label','Θέμα '+(s.at+1)+(answered?', απαντημένο':''));});
 function move(index,numbered=false){
  if(expire())return;
  remember();
  s.at=index;
  save(s);
  show();
  if(numbered||area.value){
   area.focus({preventScroll:!numbered});
   restore();
  }
 }
 $('#simNums').addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(button)move(Number(button.dataset.i),true);
 });
 $('#simPrev').onclick=()=>move(s.at-1);
 $('#simNext').onclick=()=>move(s.at+1);
 $('#simEnd').onclick=()=>{const empty=s.answers.filter(a=>!a.trim()).length;if(empty&&!confirm('Έχεις '+empty+' θέματα χωρίς απάντηση. Παράδοση;'))return;void finish()};
 const tick=()=>{const left=remaining(s.startedAt,F.minutes);$('#simTime').textContent=clock(left);if(!left)expire()};
 clearInterval(timer);timer=setInterval(tick,1000);show();tick();
}
function expire(){
 if(!state||state.done||remaining(state.startedAt,F.minutes)>0)return false;
 finish();
 return true;
}
window.addEventListener('pageshow',expire);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)expire();});
function finish(){
 if(!state||state.done)return;
 clearInterval(timer);
 state.done=true;
 try{sessionStorage.removeItem(KEY+'.positions');}catch{/* Optional tab state. */}
 state.endedAt=Math.min(Date.now(),state.startedAt+F.minutes*60000);
 save(state);
 result();
}
function hasMark(r){
 return r?.ok===true&&['correct','partial','incorrect'].includes(r.verdict);
}
function pendingAnswers(s){
 return s.topics.map((t,i)=>({section:t.section,questionId:t.id,answer:(s.answers[i]||'').trim()}))
  .filter(x=>x.answer.length>=3&&!hasMark(s.results?.[x.questionId]));
}
async function requestAssessment(items){
 const s=state;
 root.innerHTML='<div class="sim-card"><p class="sim-wait" role="status">Αξιολόγηση απαντήσεων…</p></div>';
 try{
  const ai=window.EkabAIGrade;if(!ai?.evaluateBatch)throw new Error('unavailable');
  const reviewed={...s.results};
  for(let i=0;i<items.length;i+=12){
   const part=items.slice(i,i+12);
   const results=await ai.evaluateBatch(part);
   for(const [index,item] of part.entries()){
    const response=results?.[index];
    if(hasMark(response)||response?.ok&&response.verdict==='uncertain')reviewed[item.questionId]=response;
    if(response?.code==='all_ai_limits')s.error='busy';
   }
   scheduleReviews(s,reviewed);
   s.results=reviewed;
   if(s.error)break;
  }
 }catch(err){s.error=err?.message||'failed'}
 save(s);result();
}
function assessmentMessage(s,answered,tooShort){
 if(tooShort)return 'Υπάρχουν απαντήσεις με λιγότερους από 3 χαρακτήρες. Μπορείς να τις συγκρίνεις με τις λύσεις παρακάτω. Δεν καταχωρίστηκε βαθμός.';
 if(!answered)return 'Δεν απάντησες σε κανένα θέμα.';
 if(s.error==='login')return 'Συνδέσου στον λογαριασμό σου για να βαθμολογηθούν οι απαντήσεις.';
 if(s.error==='subscription')return 'Οι δωρεάν αξιολογήσεις AI για σήμερα εξαντλήθηκαν.';
 if(s.error||s.results)return 'Η αξιολόγηση είναι ελλιπής. Δεν καταχωρίστηκε βαθμός. Μπορείς να ξαναδοκιμάσεις.';
 return 'Η εξέταση έκλεισε. Σύγκρινε τις απαντήσεις σου με τις λύσεις ή επίλεξε βαθμολόγηση με AI.';
}
function result(){
 const s=state,res=s.results||{};
 const assessed=t=>hasMark(res[t.id]);
 const verdicts=s.topics.map(t=>assessed(t)?res[t.id].verdict:'incorrect');
 const graded=s.topics.filter(assessed).length,answered=s.answers.filter(a=>a.trim().length>=3).length;
 const tooShort=s.answers.some(a=>a.trim().length>0&&a.trim().length<3);
 const complete=!tooShort&&answered>0&&graded===answered,g=grade(verdicts,s.topics.length,F.pass);
 const shouldReport=!s.saved;
 if(complete&&!s.saved){s.saved=storeAttempt({type:s.type,semester:s.semester,date:s.endedAt,grade:g.grade});save(s);}
 if(complete&&s.saved&&!s.reported&&shouldReport){s.reported=true;save(s);
  (window.__ekabLearnQ||=[]).push({e:'exam_finish',p:{exam_type:s.type,grade:g.grade,passed:g.passed?1:0}});
  s.topics.forEach((t,i)=>(window.__ekabLearnQ||=[]).push({e:'question_result',p:{q_id:String(t.id),verdict:(s.answers[i]||'').trim()?verdicts[i]:'unanswered',source:'exam_sim'}}))}
 const why=assessmentMessage(s,answered,tooShort);
 root.innerHTML=`${complete&&!s.saved?'<p role="status">Το αποτέλεσμα δεν αποθηκεύτηκε στο ιστορικό αυτής της συσκευής.</p>':''}<div class="sim-card sim-score">${complete?`<b class="sim-grade">${g.grade}<small>/20</small></b><span>${g.passed?'Πέρασες':'Δεν πέρασες'} · βάση ${F.pass}</span>`:`<span>${why||'Δεν απάντησες σε κανένα θέμα.'}</span>`}</div>
 <div class="sim-actions">${!complete&&answered&&graded<answered?'<button type="button" class="sim-2" id="simRetry">'+(graded?'Αξιολόγηση μόνο των εκκρεμών απαντήσεων':'Αποστολή για βαθμολόγηση AI')+'</button>':''}${complete?'<button type="button" class="sim-2" id="simShare">Κοινοποίηση</button><button type="button" class="sim-2" id="simDebrief">Λήψη αναφοράς</button>':''}<button type="button" class="sim-1" id="simNew">Νέα εξέταση</button></div>
 <ol class="sim-review">${s.topics.map((t,i)=>{const r=res[t.id],none=!(s.answers[i]||'').trim(),v=none?'none':r?.ok&&r.verdict!=='uncertain'?r.verdict:'';return `<li class="sim-card"${v?` data-v="${v}"`:''}><p class="sim-qt">${i+1}. ${esc(t.question)}</p>
  <p class="sim-lbl">Η απάντησή σου${none?' · <b>Χωρίς απάντηση · Λάθος</b>':r?.ok?' · <b>'+LABEL[r.verdict]+'</b>':''}</p>${none?'':`<p class="sim-ans">${esc(s.answers[i])}</p>`}
  ${r?.ok?`<div class="sim-ai" data-ai="${i}"></div>`:''}
  <details class="sim-ref"><summary>Σωστή απάντηση</summary><p>${esc(t.answer)}</p></details></li>`}).join('')}</ol>`;
 root.querySelectorAll('.sim-review > li').forEach((li,i)=>{
  const topic=s.topics[i],review=reviewDestination(topic);
  if(review){
   const link=document.createElement('a');
   link.className='sim-link sim-study';
   link.href=review.href;
   link.textContent=review.label;
   li.append(link);
  }
  li.append(reportButton(topic.id,i));
 });
 s.topics.forEach((t,i)=>{const box=root.querySelector(`[data-ai="${i}"]`);if(box&&window.EkabAIGrade?.render)try{window.EkabAIGrade.render(box,chapterReview(t)?{...res[t.id],studySource:null}:res[t.id])}catch{}});
 if(complete)shareButton($('#simShare'),`Πήρα ${g.grade}/20 στην προσομοίωση εξέτασης ${type==='saek'?'ΣΑΕΚ':'ΕΟΠΠΕΠ'} στο Διασωστική Σπουδή.`);
 $('#simDebrief')?.addEventListener('click',()=>{
  const lines=[`Διασωστική Σπουδή — Αναφορά εξέτασης`,`Τύπος: ${type==='saek'?'ΣΑΕΚ':'ΕΟΠΠΕΠ'}`,`Ημερομηνία: ${new Date(s.endedAt||Date.now()).toLocaleString('el-GR')}`,`Βαθμός: ${g.grade}/20 · ${g.passed?'Επιτυχία':'Χρειάζεται επανάληψη'}`,'','Ανασκόπηση ανά θέμα:'];
  s.topics.forEach((t,i)=>{const r=res[t.id];lines.push(`${i+1}. ${t.question}`,`Απάντηση: ${s.answers[i]||'Χωρίς απάντηση'}`,`Αξιολόγηση: ${r?.ok?LABEL[r.verdict]:'Δεν αξιολογήθηκε'}`,...(r?.missingPoints?.length?[`Ελλείψεις: ${r.missingPoints.join(' · ')}`]:[]),...(r?.takeaway?[`Να θυμάμαι: ${r.takeaway}`]:[]),'');});
  const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ekab-debrief-'+type+'-'+new Date().toISOString().slice(0,10)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
 });
 $('#simNew').onclick=()=>{
  if(!s.saved&&!confirm('Το αποτέλεσμα δεν αποθηκεύτηκε στο ιστορικό. Αν ξεκινήσεις νέα εξέταση, θα χαθεί η τρέχουσα προσπάθεια. Συνέχεια;'))return;
  state=null;try{localStorage.removeItem(KEY)}catch{}setup()};
 $('#simRetry')?.addEventListener('click',()=>{
  const items=pendingAnswers(s);
  if(!items.length)return;
  const count=items.length===1?'η μία απάντηση που εκκρεμεί':'οι '+items.length+' απαντήσεις που εκκρεμούν';
  if(!confirm('Για αξιολόγηση με τεχνητή νοημοσύνη θα σταλούν μόνο '+count+', οι αντίστοιχοι κωδικοί ερωτήσεων και το επίπεδο σπουδών. Μη στέλνεις στοιχεία ασθενών. Συνέχεια;'))return;
  delete s.error;
  void requestAssessment(items);
 });
}
// The practical exam has its own flow (practical.mjs).
if(new URLSearchParams(location.search).get('type')==='practical')void import('./practical.mjs?v=rules-628').then(m=>m.start());
else{
 document.querySelector('#simTitle').textContent='Προσομοίωση εξέτασης '+F.label;
 document.title='Προσομοίωση εξέτασης '+F.label+' — Διασωστική Σπουδή';
 // A finished exam opens on its results; an exam in progress continues (its time keeps running).
 if(state?.done)result();
 else{
  if(state&&!validAttempt(state,type)){unreadable=true;state=null;}
  if(!expire()){
   if(state && shouldResume(state))exam();
   else setup();
  }
 }
}
