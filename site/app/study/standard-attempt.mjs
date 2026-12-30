// One unfinished attempt per set, local to the current tab. No analytics or sync.
export const PREFIX='ekab.gs.attempt.v1.';
const epoch='ekab.gs.context.v1';
const maxAge=12*60*60*1000;
const keyFor=id=>PREFIX+id;

export function clearAttempts(){
 try{
  const prefixes=[PREFIX,'ekab.seminar.active.','ekab.lesson.quiz.v1.','ekab.pharma.round.v1.','ekab.skills.draft.v1.','ekab.lab.draft.v1.','ekab.video.position.v1.'];
  for(const key of Object.keys(sessionStorage)){
   if(key==='ekab.cases.session.v1'||key==='ekab.study.reading.v1'||key==='ekab.practice.seminar.v1'||key==='ekab.return-to-lesson.v1'||key==='ekab.hub.view.v1'||key==='ekab.pharma.reader.v1'||prefixes.some(prefix=>key.startsWith(prefix)))sessionStorage.removeItem(key);
  }
 }catch{/* Storage is optional. */}
}
export function changeStudyContext(){
 clearAttempts();
 try{
  for(const key of Object.keys(localStorage)){
   if(key.startsWith('ekab.saek.practice.v1.'))localStorage.removeItem(key);
  }
 }catch{/* Local progress is optional. */}
 try{localStorage.setItem(epoch,crypto.randomUUID())}catch{/* Storage is optional. */}
 window.dispatchEvent(new Event('ekab:study-context'));
}
export function protectAttemptView(reset){
 let current;
 try{current=localStorage.getItem(epoch)}catch{return}
 const clear=()=>{clearAttempts();reset()};
 window.addEventListener('ekab:study-context',clear);
 window.addEventListener('storage',e=>{
  if(e.key===epoch||e.key===null||e.key==='ekab.sync.owner.v1')clear();
 });
 window.addEventListener('pageshow',e=>{
  if(e.persisted && current!==localStorage.getItem(epoch))clear();
 });
}

export function validAttempt(row,questions,context,now){
 return row?.context===context && Number.isSafeInteger(row.at) && row.at<=now && now-row.at<maxAge &&
  Array.isArray(row.ids) && row.ids.length===questions.length && questions.every((q,i)=>q.id===row.ids[i]) &&
  Array.isArray(row.results) && row.results.length<questions.length && row.results.every(v=>typeof v==='boolean') &&
  Number.isSafeInteger(row.previous) && row.previous>=0;
}
export function attempt(id,questions){
 const key=keyFor(id);
 const ids=questions.map(q=>q.id);
 let context=null,saved=null;
 const discard=()=>{try{sessionStorage.removeItem(key)}catch{/* optional */}};
 try{
  context=localStorage.getItem(epoch);
  const row=JSON.parse(sessionStorage.getItem(key));
  if(validAttempt(row,questions,context,Date.now()))saved=row;
  else discard();
 }catch{discard()}
 function save(results,previous,answer){
  try{
   if(localStorage.getItem(epoch)!==context)return false;
   sessionStorage.setItem(key,JSON.stringify({ids,context,at:Date.now(),results,previous,answer}));
   return true;
  }catch{discard();return false}
 }
 return {saved,save,discard};
}

const checked=(card,selector)=>[...card.querySelectorAll(selector)].flatMap((box,i)=>box.checked?[i]:[]);
export function captureAnswer(card,choice){
 const input=card.querySelector('.gs-num,.gs-answer');
 return {choice,value:input?.value,selected:checked(card,'.gs-opts input'),
  rubric:checked(card,'.gs-check input'),resolved:!!card.querySelector('.gs-fb')};
}
function restoreChecks(card,selector,indices){
 if(!Array.isArray(indices))return;
 card.querySelectorAll(selector).forEach((box,i)=>{
  if(indices.includes(i)){box.checked=true;box.dispatchEvent(new Event('change'))}
 });
}
// Replay only local question controls. Navigation and score recording are outside the card.
export function restoreAnswer(card,saved){
 if(!saved)return;
 const input=card.querySelector('.gs-answer,.gs-num');
 if(input&&typeof saved.value==='string')input.value=saved.value;
 restoreChecks(card,'.gs-opts input',saved.selected);
 if(!saved.resolved)return;
 const buttons=card.querySelectorAll('button.gs-opt');
 if(buttons.length){
  if(Number.isSafeInteger(saved.choice))buttons[saved.choice]?.click();
 }else{
  card.querySelector(':scope > button.b-btn')?.click();
  restoreChecks(card,'.gs-check input',saved.rubric);
 }
}
