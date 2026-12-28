import {attachStudyPoint} from '../../../app/study/standard-actions.mjs?v=17';
import {watchNoteScope,takeReturn,revealNote} from '../../../app/study/note-return.mjs?v=2';
import {methodLocation,stripPoint} from '../../../services/report/method-points.mjs';
/* Guided QRS-counting exercise on the synthetic ECG strip. Local, own storage namespace, no network, no AI. */
import {toSvgPoints} from '../core/ecg-synthetic.mjs';
import {ITEMS,SECONDS,expectedCount,stripFor,qrsTimes,answer,debrief,load,save,clear} from '../core/ecg-practice.mjs';
const $=id=>document.getElementById(id);
const NS='http://www.w3.org/2000/svg';
let state,visitStart,answered=false,feedbackSaved=false;
function announce(label){
 // The floating MENTOR shows only which step is open (never the answer).
 window.dispatchEvent(new CustomEvent('mentor:context',{detail:{kind:'study-mode',id:'ecg-practice',label}}));
}
function clearMarks(){
 $('ecg-practice-marks').replaceChildren();
 $('ecg-practice-svg').setAttribute('viewBox','0 0 960 250');
}
function mark(bpm){
 // Reserve room above the trace. Even the densest strip has 80 units per peak.
 $('ecg-practice-svg').setAttribute('viewBox','0 -44 960 294');
 const g=$('ecg-practice-marks');g.replaceChildren();
 for(const t of qrsTimes(bpm)){
  const x=(t/SECONDS*960).toFixed(1);
  const c=document.createElementNS(NS,'circle');
  c.setAttribute('cx',x);c.setAttribute('cy','-6');c.setAttribute('r','29');c.setAttribute('fill','#b3261e');
  const n=document.createElementNS(NS,'text');
  n.setAttribute('x',x);n.setAttribute('y','-6');n.setAttribute('dy','.35em');n.setAttribute('text-anchor','middle');n.setAttribute('font-size','32');n.setAttribute('font-weight','600');n.setAttribute('fill','#fff');
  n.textContent=String(g.childElementCount/2+1);
  g.append(c,n);
 }
}
function rememberFeedback(pending){
 try{
  const qrsReview=pending?{at:Date.now(),counts:state.answers.map(a=>a.count),context:localStorage.getItem('ekab.gs.context.v1')}:null;
  history.replaceState({...history.state,qrsReview},'');
 }catch{/* The practice remains usable without history storage. */}
}
function pendingFeedback(){
 try{
  if(!['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type))return false;
  const saved=history.state?.qrsReview;
  if(!saved||!state.answers.length||saved.context!==localStorage.getItem('ekab.gs.context.v1'))return false;
  const age=Date.now()-saved.at;
  return age>=0&&age<43200000&&Array.isArray(saved.counts)&&saved.counts.length===state.answers.length&&
   state.answers.every((a,i)=>saved.counts[i]===a.count);
 }catch{return false}
}
// Only the synthetic prompt and its fixed calculation may become a note.
// Keep the learner's estimate outside both selectable passages.
const step=$('ecg-practice-step');
const feedback=$('ecg-practice-feedback');
const next=$('ecg-practice-next');
let controller,viewer;
function clearPassages(){
 controller?.abort();
 controller=new AbortController();
 for(const row of [step,feedback]){
  row.replaceChildren();
  row.classList.remove('training-text');
 }
}
function passage(row,point,text,label){
 const part=document.createElement('span');
 part.textContent=text;
 row.classList.add('training-text');
 row.append(part);
 attachStudyPoint(part,point.id,label,{section:'ΗΚΓ',actionsHost:row,signal:controller.signal});
 return part.querySelector('.gs-passage');
}
function promptStrip(item){
 const number=ITEMS.indexOf(item)+1;
 const title='Λωρίδα '+number+' από '+ITEMS.length;
 $('ecg-practice-curve').setAttribute('points',toSvgPoints(stripFor(item)));
 return passage(step,stripPoint(item.id),title+' · Πόσα QRS βλέπεις;','Μέτρηση QRS · '+title);
}
function explain(item){
 mark(item.bpm);
 const count=expectedCount(item.bpm);
 const text='Η λωρίδα έχει '+count+' QRS (κόκκινοι αριθμοί). Ρυθμός = '+count+' × 10 = '+item.bpm+' /λεπτό.';
 return passage(feedback,stripPoint(item.id,true),text,'Εξήγηση · Λωρίδα '+(ITEMS.indexOf(item)+1));
}
function requestedStrip(){
 const point=methodLocation(location.hash.slice(1));
 return point?.exercise && point.page==='mentor-ecg.html' ? point : undefined;
}
// A deep link is a read-only visit. It never advances the current attempt,
// including when opened during feedback or after the last strip.
function inspect(point){
 const item=ITEMS.find(row=>row.id===point.exercise);
 if(!item)return;
 viewer=point;
 clearPassages();
 $('ecg-practice-choices').replaceChildren();
 clearMarks();
 $('ecg-practice-debrief').hidden=true;
 $('ecg-practice-storage').hidden=true;
 $('ecg-practice-reset').hidden=true;
 const question=promptStrip(item);
 const target=point.explanation?explain(item):question;
 if(!point.explanation)feedback.textContent='Προβολή λωρίδας χωρίς βαθμολογία.';
 next.textContent='Επιστροφή στην άσκηση';
 next.hidden=false;
 announce('ΗΚΓ · Προβολή λωρίδας '+(ITEMS.indexOf(item)+1));
 takeReturn(point.href);
 revealNote(target);
}
function resume(){
 viewer=undefined;
 $('ecg-practice-storage').hidden=false;
 $('ecg-practice-reset').hidden=false;
 render(answered);
}
function follow(){
 const point=requestedStrip();
 if(point)inspect(point);
 else if(viewer)resume();
}
function render(review=false){
 const index=state.answers.length-(review?1:0);
 const done=state.completed&&!review;
 clearPassages();
 $('ecg-practice-debrief').hidden=!done;
 $('ecg-practice-next').hidden=true;
 $('ecg-practice-choices').replaceChildren();
 clearMarks();
 if(done){
  answered=false;
  const d=debrief(state);
  $('ecg-practice-step').textContent='Ολοκληρώθηκε';
  $('ecg-debrief-text').textContent='Σωστά '+d.right+' από '+d.total+'. Μέσο σφάλμα εκτίμησης ρυθμού: '+d.meanAbsError+' /λεπτό (υποεκτίμηση '+d.under+' φορές, υπερεκτίμηση '+d.over+'). '+d.hint;
  $('ecg-practice-curve').setAttribute('points','');
  announce('ΕΚΓ — ανασκόπηση άσκησης μέτρησης ρυθμού');
  return;
 }
 const item=ITEMS[index];
 answered=false;
 promptStrip(item);
 for(const count of [4,5,6,7,8,9,10,11,12,13,14]){
  const b=document.createElement('button');b.type='button';b.textContent=String(count);
  b.addEventListener('click',()=>choose(count));$('ecg-practice-choices').append(b);
 }
 if(review)showFeedback(item,feedbackSaved);
 announce('ΕΚΓ — άσκηση μέτρησης ρυθμού, λωρίδα '+(index+1)+' από '+ITEMS.length);
}
function choose(count){
 if(viewer||answered||state.completed)return;
 answered=true;
 const item=ITEMS[state.answers.length];
 state=answer(state,count);
 const visit=state.answers.slice(visitStart);
 window.dispatchEvent(new CustomEvent('ekab:lab-progress',{detail:{tool:'mentor-ecg.html',goal:'qrs',points:[Number(visit.at(-1).correct),1],correct:visit.filter(a=>a.correct).length,total:visit.length}}));
 const saved=save(localStorage,state);
 rememberFeedback(saved);
 showFeedback(item,saved);
 $('ecg-practice-next').focus();
}
function showFeedback(item,saved){
 feedbackSaved=saved;
 answered=true;
 const entry=state.answers.at(-1);
 explain(item);
 const result=document.createElement('span');
 result.textContent=(entry.correct?' Σωστά. ':' Όχι ακριβώς. ')+'Μέτρησες '+entry.count+' QRS. Η εκτίμησή σου ήταν '+entry.estimate+' /λεπτό.';
 feedback.append(result);
 $('ecg-practice-storage').textContent=saved?'Η πρόοδος αυτής της άσκησης αποθηκεύτηκε μόνο στη συσκευή σου.':'Η πρόοδος δεν αποθηκεύτηκε. Μπορείς να συνεχίσεις μέχρι να κλείσεις τη σελίδα.';
 for(const b of $('ecg-practice-choices').children)b.disabled=true;
 $('ecg-practice-next').textContent=state.completed?'Δες την ανασκόπηση':'Επόμενη λωρίδα';
 $('ecg-practice-next').hidden=false;
}
next.addEventListener('click',()=>{
 if(viewer){
  const url=new URL(location.href);
  url.hash='';
  history.replaceState(history.state,'',url);
  resume();
  revealNote(step.querySelector('.gs-passage')||step);
  return;
 }
 rememberFeedback(false);
 render();
});
$('ecg-practice-reset').addEventListener('click',()=>{
 if(viewer)return;
 if(state.answers.length&&!confirm('Να ξεκινήσει νέα προσπάθεια; Θα σβηστεί μόνο η πρόοδος αυτής της άσκησης.'))return;
 rememberFeedback(false);clear(localStorage);state=load(localStorage);visitStart=0;window.dispatchEvent(new CustomEvent('ekab:lab-progress',{detail:{tool:'mentor-ecg.html',goal:'qrs',reset:true,correct:0,total:0}}));$('ecg-practice-storage').textContent='';render();
});
window.addEventListener('load',()=>{
 if(viewer)return;
 if(state.completed&&!answered)announce('ΕΚΓ — ανασκόπηση άσκησης μέτρησης ρυθμού');
 else announce('ΕΚΓ — άσκηση μέτρησης ρυθμού, λωρίδα '+(state.answers.length+(answered?0:1))+' από '+ITEMS.length);
});
function restore(){
 state=load(localStorage);
 visitStart=state.answers.length;
 $('ecg-practice-storage').textContent='';
 feedbackSaved=pendingFeedback();
 render(feedbackSaved);
 follow();
}
watchNoteScope(restore);
window.addEventListener('hashchange',follow);
restore();
