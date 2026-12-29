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
 const prompt=checks.find(check=>check.open)?.querySelector('summary')?.getBoundingClientRect();
 const bounds=(dialog||aside)?.getBoundingClientRect();
 const visible=!!prompt&&prompt.height>0&&prompt.bottom>Math.max(64,bounds?.top??0)&&
  prompt.top<Math.min(innerHeight-64,bounds?.bottom??innerHeight);
 return {at:Date.now(),context,answers,panel,width:innerWidth,visible,scroll:Math.max(0,scroll),y:scrollY,lesson:lesson.id,layout};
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

// Keep the other answers available for review without stacking open questions.
function groupQuestions(){
 document.querySelectorAll('.ls-acs-quiz').forEach((quiz,i)=>{
  const checks=quiz.querySelectorAll('details.ls-check');
  for(const check of checks){
   check.setAttribute('name','lesson-question-'+i);
   check.addEventListener('toggle',()=>{
    if(!check.open)return;
    // Older browsers ignore the name attribute on details.
    for(const other of checks)if(other!==check&&other.open)other.open=false;
   });
   const summary=check.querySelector('summary');
   summary?.addEventListener('click',()=>requestAnimationFrame(()=>{
    if(!check.open||!summary.isConnected)return;
    const rect=summary.getBoundingClientRect();
    const panel=summary.closest('.ls-exercise-dialog,.ls-exercise-aside');
    const bar=panel?.querySelector('.ls-exercise-head')||document.querySelector('.b-top');
    const top=Math.max(panel?.getBoundingClientRect().top||0,bar?.getBoundingClientRect().bottom||0);
    if(rect.top<top+8||rect.bottom>innerHeight-60){
     summary.scrollIntoView({block:'center',behavior:'instant'});
    }
   }));
  }
 });
}

// Each self-check has its own due date. A second miss must
// not postpone an existing review or replace the exam's retry state.
export function queueChapter(history,id,now){
 if(!history||typeof history!=='object'||Array.isArray(history))return null;
 const last=history[id];
 if(last?.at>now||(last?.ok===false&&Number.isFinite(last.at)))return null;
 return {...history,[id]:{at:now,ok:false}};
}
function installReview(file,context){
 const course=/^saek-course-(\d{2})\.html$/.exec(file)?.[1];
 if(!course)return;
 for(const quiz of document.querySelectorAll('.ls-acs-quiz')){
  const lesson=quiz.closest('.reader-fold');
  const chapter=/^lesson-(\d+)$/.exec(lesson?.id)?.[1];
  if(!chapter)continue;
  const id='saek-'+course+'-'+chapter;
  for(const reason of quiz.querySelectorAll('.ls-reason[data-retry]')){
   const button=document.createElement('button');
   button.type='button';button.className='ls-theory-link';button.textContent='Δες τη θεωρία';
   button.addEventListener('click',()=>{
    const paragraphs=lesson.querySelectorAll('.reader-paragraph');
    const question=[...quiz.querySelectorAll('.ls-check')].indexOf(reason.closest('.ls-check'))+1;
    const second=(id==='saek-10-6'&&question===2)||(id==='saek-12-1'&&[1,3].includes(question));
    const target=paragraphs[second?1:0]||paragraphs[0];
    if(!target)return;
    if(!target.hasAttribute('tabindex'))target.tabIndex=-1;
    const dialog=quiz.closest('.ls-exercise-dialog[open]');
    if(dialog)dialog.dispatchEvent(new CustomEvent('lesson:theory',{detail:target}));
    else{
     target.focus({preventScroll:true});
     target.scrollIntoView({block:'center',behavior:'instant'});
    }
   });
   reason.append(button);
  }
  quiz.addEventListener('change',event=>{
   const input=event.target;
   if(input.matches('input[type=radio]'))delete lesson.dataset.reasonReview;
   if(!input.matches('input[type=radio]:checked')||!input.closest('label')?.nextElementSibling?.hasAttribute('data-retry'))return;
   try{
    if(localStorage.getItem(epoch)!==context)return;
    const key='ekab.pentalepto.v1';
    const number=[...quiz.querySelectorAll('.ls-check')].indexOf(input.closest('.ls-check'))+1;
    if(number<1||number>6)return;
    const updated=queueChapter(JSON.parse(localStorage.getItem(key)||'{}'),id+'-check-'+number,Date.now());
    if(updated)localStorage.setItem(key,JSON.stringify(updated));
   }catch{ /* The explanation and link also work without storage. */ }
  });
 }
}

// The old course record is also the fallback for links without a chapter.
export function readQuiz(storage,key,id,context,now){
 const read=name=>{
  try{return JSON.parse(storage.getItem(name))}catch{return null}
 };
 const latest=read(key);
 const recent=row=>row?.context===context&&Number.isSafeInteger(row?.at)&&
  row.at<=now&&now-row.at<12*36e5&&/^lesson-\d+$/.test(row.lesson);
 const chapter=/^lesson-\d+$/.test(id)?key+'#'+id:key;
 const selected=read(chapter);
 if(recent(latest)&&latest.lesson!==id){
  const legacy=key+'#'+latest.lesson;
  if(storage.getItem(legacy)===null){
   try{storage.setItem(legacy,JSON.stringify(latest))}catch{/* Optional migration. */}
  }
 }
 if(recent(selected)&&(!id||selected.lesson===id))return {source:chapter,saved:selected};
 return {source:key,saved:recent(latest)&&(!id||latest.lesson===id)?latest:null};
}

export function watchQuiz(file,resume){
 groupQuestions();
 const key=prefix+file;
 let context,saved;
 const chapterKey=id=>key+'#'+id;
 let source=key;
 try{
  context=localStorage.getItem(epoch);
  ({source,saved}=readQuiz(sessionStorage,key,location.hash.slice(1),context,Date.now()));
 }catch{ /* Allow practice without storage. */ }
 installReview(file,context);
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
   // Following a public explanation or a private note must not replace
   // the last attempt in this tab. Resume saving on an actual answer.
   if(chapter?.dataset.reasonReview)return;
   const row=chapter&&snapshot(chapter,context);
   if(row){
    const value=JSON.stringify(row);
    sessionStorage.setItem(chapterKey(row.lesson),value);
    sessionStorage.setItem(key,value);
   }else{
    if(chapter)sessionStorage.removeItem(chapterKey(chapter.id));
    sessionStorage.removeItem(key);
   }
  }catch{ /* Practice still works without storage. */ }
 }
 addEventListener('pagehide',remember);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
 const nav=performance.getEntriesByType('navigation')[0]?.type;
 if(!saved||!['reload','back_forward'].includes(nav)||new URL(location.href).searchParams.has('review'))return;
 if(!/^lesson-\d+$/.test(saved.lesson)||location.hash&&location.hash!=='#'+saved.lesson)return;
 const lesson=document.getElementById(saved.lesson);
 if(!lesson||!apply(lesson,saved,context)){
  try{sessionStorage.removeItem(source)}catch{/* Optional tab storage. */}
  return;
 }
 if(saved.panel)resume(lesson,saved);
}
