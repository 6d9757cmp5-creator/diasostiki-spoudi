import {practicalPoint, practicalReport} from './practical-points.mjs?v=1';
import { answerPosition, clearPosition } from './answer-position.mjs?v=1';
import { validAttempt, shouldResume, practicalMinutes as MINUTES } from './resume.mjs?v=1';
import { storeAttempt, saveProgress } from './history.mjs?v=4';
/* Practice mode. The learner writes an answer to a drawn scenario and
   checks it against the steps of practical_exam.html. */
import {remaining,clock} from './core.mjs';
import {shareButton} from './share.mjs?v=1';
const $=s=>document.querySelector(s);
const KEY='ekab.examsim.practical.v1';
let unreadable=false;
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{unreadable=true;return null}};
const save=s=>saveProgress(KEY,s);
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let state=load(),timer=null,cursor;
const root=$('#sim');

export function verdict(checked,total){return {covered:checked,total,passed:total>0&&checked===total}}

async function scenarios(){return (await fetch(new URL('practical.json',import.meta.url),{cache:'force-cache'})).json()}
let review;
function setup(){
 review?.abort();
 clearInterval(timer);
 root.innerHTML=`<div class="sim-card">
  <div class="sim-row"><span>Σενάριο</span><b>1 με κλήρωση από τα 6</b></div>
  <div class="sim-row"><span>Χρόνος</span><b>${MINUTES/60} ώρες</b></div>
  <div class="sim-row"><span>Αποτέλεσμα</span><b>Επιτυχών ή Αποτυχών</b></div>
 </div>
 <div class="sim-actions">${state&&!state.done?'<button type="button" class="sim-2" id="simResume">Συνέχεια</button>':''}<button type="button" class="sim-1" id="simStart">Έναρξη</button></div>`;
 $('#simResume')?.addEventListener('click',exam);
 $('#simStart').onclick=async()=>{
  if(unreadable&&!confirm('Η προηγούμενη εξέταση δεν ανοίγει. Να αντικατασταθεί με νέα;'))return;
  if(state&&!state.done&&!confirm('Να ξεκινήσει νέα εξέταση; Η τρέχουσα θα χαθεί.'))return;
  const list=await scenarios(),sc=list[Math.floor(Math.random()*list.length)];
  state={type:'practical',startedAt:Date.now(),scenario:sc,answer:'',done:false,checked:[]};unreadable=false;save(state);exam();
 };
}
function addScenarioReport(scenario, submitted=false){
 review?.abort();
 const point=practicalPoint(scenario.id);
 if(!point)return;
 const report=practicalReport(point);
 const tools=document.createElement('div');
 tools.className='review-tools';
 tools.append(report);
 root.querySelector('.sim-q .sim-qt').after(tools);
 if(!submitted)return;
 review=new AbortController();
 const {signal}=review;
 import('./practical-notes.mjs?v=1').then(m=>m.reviewPractical(root,point.id,report,signal)).catch(()=>{});
}
function prompt(scenario){
 return `<p class="sim-qt" data-practical-slot="0">${esc(scenario.title)}: ${esc(scenario.focus)}</p>`;
}
function exam(){
 const s=state;
 try{history.replaceState({...history.state,examStart:s.startedAt},'');}catch{/* Storage may be disabled. */}
 root.innerHTML=`<div class="sim-top"><span>Σενάριο ${esc(s.scenario.id.split('-').pop())}</span><span class="sim-time" id="simTime" role="timer" aria-live="off"></span></div>
 <div class="sim-card sim-q"><p class="sim-qt">${esc(s.scenario.title)}: ${esc(s.scenario.focus)}</p>
 <p class="sim-lbl">Περιέγραψε με τη σειρά τι κάνεις, από την άφιξη ως την παράδοση του ασθενή.</p>
 <label class="sim-sr" for="simA">Απάντηση</label><textarea id="simA" rows="12" placeholder="1. …"></textarea></div>
 <div class="sim-actions"><button type="button" class="sim-1" id="simEnd">Παράδοση</button></div>`;
 addScenarioReport(s.scenario);
 const area=$('#simA');area.value=s.answer||'';
 cursor=answerPosition(KEY,s,area);
 cursor.restore();
 area.addEventListener('input',()=>{if(expire())return;s.answer=area.value;save(s);cursor.remember()});
 $('#simEnd').onclick=()=>{if(!area.value.trim()&&!confirm('Δεν έγραψες τίποτα. Παράδοση;'))return;finish()};
 const tick=()=>{const left=remaining(s.startedAt,MINUTES);$('#simTime').textContent=clock(left);if(!left)finish()};
 clearInterval(timer);timer=setInterval(tick,1000);tick();
}
function expire(){
 if(!state||state.done||remaining(state.startedAt,MINUTES)>0)return false;
 finish();
 return true;
}
window.addEventListener('pageshow',expire);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)expire();});
function finish(){
 if(!state||state.done)return;
 clearInterval(timer);
 state.done=true;
 cursor?.stop();
 clearPosition(KEY);
 state.endedAt=Math.min(Date.now(),state.startedAt+MINUTES*60000);
 save(state);
 sheet();
}
// Grading sheet: the student marks each reviewed step their answer covers; then the verdict.
function sheet(){
 const s=state,steps=s.scenario.steps;
 if(s.graded)return result();
 root.innerHTML=`<div class="sim-card sim-q">${prompt(s.scenario)}
 <p class="sim-lbl">Η απάντησή σου</p><p class="sim-ans">${esc(s.answer||'Χωρίς απάντηση')}</p></div>
 <p class="sim-lbl sim-sheet-h">Φύλλο βαθμολόγησης: σημείωσε κάθε βήμα που καλύπτει η απάντησή σου.</p>
 <div class="sim-card"><ul class="sim-sheet">${steps.map((t,i)=>`<li><label><input type="checkbox" data-i="${i}"${s.checked.includes(i)?' checked':''}><span data-practical-slot="${i+1}">${esc(t)}</span></label></li>`).join('')}</ul></div>
 <p class="sim-wait" id="simAiMsg" role="status" aria-live="polite"></p>
 <div class="sim-actions">${window.EkabAIGrade?.available()&&(s.answer||'').trim().length>=3?'<button type="button" class="sim-2" id="simAi">Έλεγχος με AI</button>':''}<button type="button" class="sim-1" id="simGrade">Αποτέλεσμα</button></div>`;
 addScenarioReport(s.scenario,true);
 let revision=0;
 root.querySelector('.sim-sheet').addEventListener('change',e=>{revision++;const i=+e.target.dataset.i;s.checked=e.target.checked?[...new Set([...s.checked,i])]:s.checked.filter(x=>x!==i);save(s)});
 $('#simGrade').onclick=()=>{s.graded=true;save(s);result()};
 // AI check: marks the steps the answer covers (one point per step of the sheet); the student can still change any box.
 $('#simAi')?.addEventListener('click',async e=>{
  if(!confirm('Θα σταλούν η απάντησή σου και ο κωδικός του σεναρίου για αξιολόγηση με AI. Μην στείλεις προσωπικά δεδομένα ή στοιχεία ασθενών. Συνέχεια;'))return;
  const before=revision;
  const btn=e.currentTarget,msg=$('#simAiMsg');btn.disabled=true;msg.textContent='Έλεγχος…';
  try{
   const r=await window.EkabAIGrade.evaluate({section:'eoppep_practical',questionId:s.scenario.id,answer:(s.answer||'').slice(0,3500)});
   if(!btn.isConnected||s!==state||s.graded)return;
   if(before!==revision){
    msg.textContent='Κράτησα τις επιλογές που άλλαξες όσο περίμενες.';
    btn.disabled=false;
    return;
   }
   if(!Array.isArray(r.steps)||r.steps.length!==steps.length){msg.textContent='Δεν έγινε έλεγχος ανά βήμα. Μπορείς να σημειώσεις τα βήματα μόνος σου.';btn.disabled=false;return}
   s.checked=r.steps.map((v,i)=>v==='present'?i:-1).filter(i=>i>=0);s.ai=r.steps;save(s);
   for(const box of root.querySelectorAll('.sim-sheet input'))box.checked=s.checked.includes(+box.dataset.i);
   const wrong=r.steps.filter(v=>v==='wrong').length;
   msg.textContent=`Η αυτόματη αξιολόγηση εντόπισε ${s.checked.length} από τα ${steps.length} βήματα${wrong?` και ${wrong} με λάθος`:''}. Έλεγξε τα κουτιά και πάτα «Αποτέλεσμα».`+(r.explanation?' '+r.explanation:'');
  }catch(err){msg.textContent=err?.userMessage||'Ο έλεγχος δεν ολοκληρώθηκε.';btn.disabled=false}
 });
}
function result(){
 const s=state,steps=s.scenario.steps,v=verdict(s.checked.length,steps.length);
 const shouldReport=!s.saved;
 if(!s.saved){s.saved=storeAttempt({type:'practical',date:s.endedAt,passed:v.passed,covered:v.covered,total:v.total});save(s);}
 if(s.saved&&!s.reported&&shouldReport){s.reported=true;save(s);(window.__ekabLearnQ||=[]).push({e:'practical_finish',p:{scenario:String(s.scenario.id||s.scenario.title||'').slice(0,90),covered:v.covered,total:v.total,passed:v.passed?1:0}})}
 const point=practicalPoint(s.scenario.id);
 const missed=steps.flatMap((text,i)=>s.checked.includes(i)?[]:[{text,slot:i+1}]);
 root.innerHTML=`${!s.saved?'<p role="status">Το αποτέλεσμα δεν αποθηκεύτηκε στο ιστορικό αυτής της συσκευής.</p>':''}<div class="sim-card sim-score"><b class="sim-grade">${v.covered}<small>/${v.total}</small></b><span>${v.passed?'Επιτυχών':'Αποτυχών'} · κάλυψες ${v.covered} από τα ${v.total} βήματα</span></div>
 <div class="sim-actions"><button type="button" class="sim-2" id="simRegrade">Διόρθωση φύλλου</button><button type="button" class="sim-2" id="simShare">Κοινοποίηση</button><button type="button" class="sim-1" id="simNew">Νέα εξέταση</button></div>
 <div class="sim-card sim-q">${prompt(s.scenario)}</div>
 ${missed.length?`<div class="sim-card sim-q sim-miss"><p class="sim-qt">Τι έλειπε</p><ul class="sim-missed">${missed.map(t=>`<li><span data-practical-slot="${t.slot}">${esc(t.text)}</span></li>`).join('')}</ul>
 ${point?`<a class="sim-link" href="${point.video}">Δες το σενάριο με βίντεο</a>`:''}</div>`:''}
 <div class="sim-card sim-q"><p class="sim-lbl">Η απάντησή σου</p><p class="sim-ans">${esc(s.answer||'Χωρίς απάντηση')}</p></div>`;
 addScenarioReport(s.scenario,true);
 shareButton($('#simShare'),`Κάλυψα ${v.covered} από τα ${v.total} βήματα στην προσομοίωση πρακτικής ΕΟΠΠΕΠ στο Διασωστική Σπουδή.`);
 $('#simNew').onclick=()=>{
  if(!s.saved&&!confirm('Το αποτέλεσμα δεν αποθηκεύτηκε στο ιστορικό. Αν ξεκινήσεις νέα εξέταση, θα χαθεί η τρέχουσα προσπάθεια. Συνέχεια;'))return;
  state=null;try{localStorage.removeItem(KEY)}catch{}setup()};
 $('#simRegrade').onclick=()=>{s.graded=false;s.reported=Boolean(s.reported||s.saved);s.saved=false;save(s);sheet()};
}
export function start(){
 $('#simTitle').textContent='Προσομοίωση πρακτικής εξέτασης ΕΟΠΠΕΠ';
 document.title='Προσομοίωση πρακτικής εξέτασης ΕΟΠΠΕΠ — Διασωστική Σπουδή';
 const info=document.getElementById('simGuidance');
 if(info)info.textContent='Γράψε τις ενέργειές σου με τη σειρά. Μετά την παράδοση, σύγκρινέ τες με το φύλλο αυτοαξιολόγησης.';
 if(state?.done)sheet();
 else{
  if(state&&!validAttempt(state,'practical')){unreadable=true;state=null;}
  if(!expire()){
   if(state && shouldResume(state))exam();
   else setup();
  }
 }
}
