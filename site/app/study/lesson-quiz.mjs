// Unscored practice. Only option numbers and display state are kept in this tab.
import {protectAttemptView} from './standard-attempt.mjs';
const prefix='ekab.lesson.quiz.v1.';
const epoch='ekab.gs.context.v1';
const fields='.ls-acs-quiz .ls-check';
const options=check=>[...check.querySelectorAll('fieldset input[type=radio]')];

// Invalidate choices when a question or its option order changes.
function revision(check){
 const text=[check.querySelector('summary'),...check.querySelectorAll('label span')].map(n=>n.textContent).join('\n');
 let value=0;
 for(const letter of text)value=(Math.imul(value,31)+letter.codePointAt(0))|0;
 return value;
}

export function validQuiz(row,context,now,groups){
 if(!row||row.context!==context||!Number.isSafeInteger(row.at)||row.at>now||now-row.at>=12*36e5)return false;
 if(!Array.isArray(row.answers)||row.answers.length!==groups.length||!groups.length)return false;
 if(!Number.isFinite(row.scroll)||row.scroll<0||!Number.isFinite(row.y)||typeof row.panel!=='string')return false;
 return row.answers.every((a,i)=>a?.rev===groups[i].rev&&typeof a.open==='boolean'&&
  Number.isInteger(a.index)&&a.index>=-1&&a.index<groups[i].count);
}

function snapshot(lesson,context){
 const exercise=lesson.querySelector('.knowledge-check');
 if(!exercise)return null;
 const checks=[...exercise.querySelectorAll(fields)];
 const answers=checks.map(check=>({rev:revision(check),open:check.open,index:options(check).findIndex(el=>el.checked)}));
 if(!answers.some(a=>a.open||a.index>=0))return null;
 const dialog=exercise.closest('.ls-exercise-dialog[open]');
 const aside=exercise.closest('.ls-exercise-aside');
 const layout=lesson.querySelector('.ls-layout')?.value;
 let panel='';
 if(dialog)panel='dialog';
 else if(aside&&layout==='wide'&&aside.classList.contains('ls-aside-on'))panel='aside';
 else if(exercise.open&&exercise.getClientRects().length&&layout!=='wide')panel='inline';
 const scroll=dialog?.scrollTop??aside?.scrollTop??0;
 return {at:Date.now(),context,answers,panel,scroll:Math.max(0,scroll),y:scrollY,lesson:lesson.id,layout};
}

function apply(lesson,row,context){
 const checks=[...lesson.querySelectorAll(fields)];
 const groups=checks.map(check=>({rev:revision(check),count:options(check).length}));
 if(!validQuiz(row,context,Date.now(),groups))return false;
 checks.forEach((check,i)=>{
  const answer=row.answers[i];
  check.open=answer.open;
  options(check).forEach((el,j)=>{el.checked=j===answer.index});
 });
 return true;
}

export function watchQuiz(file,resume){
 const key=prefix+file;
 let context,saved;
 try{
  context=localStorage.getItem(epoch);
  saved=JSON.parse(sessionStorage.getItem(key));
 }catch{return}
 const reset=()=>{
  for(const check of document.querySelectorAll(fields)){
   check.open=false;
   for(const option of options(check))option.checked=false;
  }
 };
 protectAttemptView(reset);
 function remember(){
  try{
   if(localStorage.getItem(epoch)!==context)return;
   const chapter=document.querySelector('details.reader-fold[open] .ls-exercise-dialog[open]')?.closest('.reader-fold')||
    document.querySelector('details.reader-fold[open][id^="lesson-"]');
   const row=chapter&&snapshot(chapter,context);
   if(row)sessionStorage.setItem(key,JSON.stringify(row));
   else sessionStorage.removeItem(key);
  }catch{ /* Practice still works without storage. */ }
 }
 addEventListener('pagehide',remember);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
 const nav=performance.getEntriesByType('navigation')[0]?.type;
 if(!saved||!['reload','back_forward'].includes(nav)||new URL(location.href).searchParams.has('review'))return;
 if(!/^lesson-\d+$/.test(saved.lesson)||location.hash&&location.hash!=='#'+saved.lesson)return;
 const lesson=document.getElementById(saved.lesson);
 if(!lesson||!apply(lesson,saved,context)){sessionStorage.removeItem(key);return}
 if(saved.panel)resume(lesson,saved);
}
