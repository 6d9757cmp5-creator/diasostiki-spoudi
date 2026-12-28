// A history entry contains only a random token. The matching short-lived
// bookmark stays in this tab, never in the exam list or in a link.
const KEY='ekab.plan.return.v1';
const CONTEXT='ekab.gs.context.v1';
const lifetime=12*60*60*1000;
const scope=()=>localStorage.getItem(CONTEXT);

export function validBookmark(item,visit,context,now){
 return Boolean(visit&&item?.visit===visit&&item.context===context&&
  Number.isSafeInteger(item.time)&&now>=item.time&&now-item.time<lifetime&&
  typeof item.exam==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.date)&&
  typeof item.task==='string'&&['add','review','overdue'].includes(item.group)&&
  Number.isFinite(item.top)&&['add','review','overdue'].every(k=>
   Number.isInteger(item.counts?.[k])&&item.counts[k]>=0&&item.counts[k]<=314));
}

export function taskReturn(list,selections){
 let saved=null;
 let clicked=null;
 function save(link){
  if(!link){
   try{
    if(history.state?.planVisit)sessionStorage.removeItem(KEY);
   }catch{/* optional */}
   return;
  }
  const card=link.closest('.plan-exam');
  const box=card.querySelector('.plan-calendar');
  const counts={add:0,review:0,overdue:0};
  for(const ul of card.querySelectorAll('ul[data-group]')){
   counts[ul.dataset.group]=ul.querySelectorAll('a[data-task]').length;
  }
  try{
   const visit=crypto.randomUUID();
   const record={visit,time:Date.now(),context:scope(),exam:card.id.slice(5),
    date:box.dataset.date,group:link.closest('ul').dataset.group,
    task:link.dataset.task,top:link.getBoundingClientRect().top,counts};
   sessionStorage.setItem(KEY,JSON.stringify(record));
   history.replaceState({...history.state,planVisit:visit},'');
  }catch{/* Navigation still works with storage disabled. */}
 }
 function read(){
  clicked=null;
  saved=null;
  try{
   const record=JSON.parse(sessionStorage.getItem(KEY));
   if(validBookmark(record,history.state?.planVisit,scope(),Date.now())){
    saved=record;
    selections.set(saved.exam,saved.date);
   }
  }catch{/* No bookmark for this visit. */}
 }
 function position(){
  if(!saved)return;
  const card=document.getElementById('exam-'+saved.exam);
  if(!card||card.querySelector('.plan-calendar')?.dataset.date!==saved.date)return;
  const rows=card.querySelectorAll('ul[data-group="'+saved.group+'"] a[data-task]');
  const target=[...rows].find(a=>a.dataset.task===saved.task);
  // A task marked as read may have disappeared or moved into a review.
  // Leave the learner on that day's heading instead of jumping to another item.
  const point=target||card.querySelector('.plan-today h3');
  const top=target?Math.max(80,Math.min(innerHeight-130,saved.top)):90;
  point.focus({preventScroll:true});
  scrollBy({top:point.getBoundingClientRect().top-top,behavior:'instant'});
 }
 function painted(){
  if(!saved)return;
  position();
  requestAnimationFrame(position);
  void document.fonts.ready.then(position);
 }
 function cancel(){saved=null;clicked=null}
 function reset(){
  cancel();
  selections.clear();
  try{sessionStorage.removeItem(KEY)}catch{/* optional */}
 }
 for(const type of ['pointerdown','keydown','wheel','touchstart','hashchange']){
  addEventListener(type,cancel,{capture:true,passive:true});
 }
 list.addEventListener('click',event=>{
  const link=event.target.closest('a[data-task]');
  if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.defaultPrevented)return;
  clicked=link;
  save(link);
 });
 function remember(){
  if(clicked?.isConnected||saved)return;
  save([...list.querySelectorAll('a[data-task]')].find(link=>{
   const r=link.getBoundingClientRect();
   return r.top>=72&&r.top<innerHeight-70;
  }));
 }
 addEventListener('pagehide',remember);
 document.addEventListener('visibilitychange',()=>document.hidden?remember():read());
 addEventListener('pageshow',e=>{if(e.persisted)read()});
 addEventListener('ekab:study-context',reset);
 addEventListener('storage',e=>{if(!e.key||e.key===CONTEXT)reset()});
 if(['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type))read();
 return {painted,limit:(id,group)=>saved?.exam===id?saved.counts[group]:0};
}
