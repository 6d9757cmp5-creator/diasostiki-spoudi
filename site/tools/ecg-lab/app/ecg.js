/* Illustrative ECG shape study. Local math only. Never accepts patient input or interprets ECGs. */
import {createSyntheticEcg,toSvgPoints} from '../core/ecg-synthetic.mjs';
import {attachStudyPoint} from '../../../app/study/standard-actions.mjs?v=17';
import {watchNoteScope,takeReturn,revealNote} from '../../../app/study/note-return.mjs?v=2';
import {methodLocation} from '../../../services/report/method-points.mjs';
const $=id=>document.getElementById(id);
const caption=$('ecg-caption');
const hint=$('ecg-hint');
const intro=$('ecg-practice-intro');
const hintText=hint.textContent;
const introText=intro.textContent;
let captionEvents,staticEvents;
function attach(row,id,title,signal){
 row.classList.add('training-text');
 attachStudyPoint(row,id,title,{section:'ΗΚΓ',signal});
}
function explain(){
 staticEvents?.abort();
 staticEvents=new AbortController();
 hint.textContent=hintText;
 intro.textContent=introText;
 attach(hint,'L-ecg-hint','Παράμετρος συχνότητας',staticEvents.signal);
 attach(intro,'L-ecg-count','Μέτρηση QRS',staticEvents.signal);
}
function visit(){
 const point=methodLocation(location.hash.slice(1));
 if(point?.rate){
  $('ecg-rate').value=point.rate;
  render();
 }
 const target=point?.rate?caption:point?.id==='L-ecg-hint'?hint:point?.id==='L-ecg-count'?intro:null;
 if(!target)return;
 takeReturn(point.href);
 revealNote(target.querySelector('.gs-passage'));
}
function change(){
 if(methodLocation(location.hash.slice(1))?.rate){
  const next=new URL(location.href);
  next.hash='';
  history.replaceState(history.state,'',next);
 }
 render();
}
function render(){
 const bpm=Number($('ecg-rate').value);
 const signal=createSyntheticEcg({bpm,seconds:4,samples:720});
 $('ecg-curve').setAttribute('points',toSvgPoints(signal));
 $('ecg-rate-out').textContent=bpm+' /λεπτό';
 $('ecg-rate').setAttribute('aria-valuetext','Σχηματικός ρυθμός '+bpm+' επαναλήψεις ανά λεπτό, όχι πραγματική μέτρηση');
 captionEvents?.abort();
 captionEvents=new AbortController();
 caption.textContent='Συνθετικό παράδειγμα τεσσάρων δευτερολέπτων με περίπου '+signal.beatsEstimated+' επαναλήψεις της τεχνητής καμπύλης. Καμία κλινική μέτρηση ή διάγνωση.';
 attach(caption,'L-rate-'+bpm,'Συνθετικό παράδειγμα · '+bpm+' /λεπτό',captionEvents.signal);
}
$('ecg-rate').addEventListener('input',change);
for(const btn of document.querySelectorAll('[data-ecg-rate]')){
 btn.addEventListener('click',()=>{$('ecg-rate').value=btn.dataset.ecgRate;change();});
}
$('ecg-toggle-key').addEventListener('click',()=>{
 const next=$('ecg-key').hidden;
 $('ecg-key').hidden=!next;
 $('ecg-toggle-key').setAttribute('aria-expanded',String(next));
});
explain();
render();
visit();
window.addEventListener('hashchange',visit);
watchNoteScope(()=>{explain();render();});
