/* Save only question IDs and option indexes. No answer text or patient data. */
(()=>{
 'use strict';
 const prefix='ekab.pharma.round.v1.',epoch='ekab.gs.context.v1';
 const nav=performance.getEntriesByType?.('navigation')?.[0]?.type;
 const review=new URLSearchParams(window.location.search).has('review');
 const returning=review||nav==='reload'||nav==='back_forward';
 // A previous link from a lesson may have moved one quiz question to the front.
 // Resume its saved order only on the review entry, never on a new practice link.
 const resume=review||(returning&&window.history.state?.pharmaResume===true);
 let context;
 try{context=localStorage.getItem(epoch)}catch{return}
 function discard(part){try{sessionStorage.removeItem(prefix+part)}catch{}}
 function clear(){discard('quiz');discard('cases')}
 if(!returning)clear();
 function reset(){
  clear();
  try{context=localStorage.getItem(epoch)}catch{context=undefined}
  window.dispatchEvent(new Event('ekab:pharma-reset'));
 }
 window.addEventListener('ekab:study-context',reset);
 window.addEventListener('storage',e=>{
  if(e.key===epoch||e.key===null||e.key==='ekab.sync.owner.v1')reset();
 });
 window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  try{if(context!==localStorage.getItem(epoch))reset()}catch{reset()}
 });
 function save(part,items,index,answers,mode,open){
  try{
   if(context!==localStorage.getItem(epoch))return false;
   sessionStorage.setItem(prefix+part,JSON.stringify({context,at:Date.now(),ids:items.map(x=>x.id),index,answers,mode,open}));
   return true;
  }catch{discard(part);return false}
 }
 function valid(row,items,part){
  const count=part==='quiz'?12:5;
  if(!row||row.context!==context||!Number.isSafeInteger(row.at)||row.at>Date.now()||Date.now()-row.at>=43200000)return false;
  if(!Array.isArray(row.ids)||row.ids.length!==count||new Set(row.ids).size!==count)return false;
  if(!Number.isInteger(row.index)||row.index<0||row.index>(part==='quiz'?11:5))return false;
  if(!Array.isArray(row.answers)||row.answers.length>count||![row.index,row.index+1].includes(row.answers.length))return false;
  if(part==='quiz'){
   if(items.length!==count)return false;
   if(items.every((item,i)=>item.id===row.ids[i]))return true;
   // Only the move-to-front order produced by a lesson link is legitimate.
   const rest=items.filter(item=>item.id!==row.ids[0]);
   return resume&&rest.length===count-1&&rest.every((item,i)=>item.id===row.ids[i+1]);
  }
  return ['all','combo','single'].includes(row.mode)&&typeof row.open==='boolean';
 }
 function restore(part,items){
  if(!returning)return null;
  try{
   const row=JSON.parse(sessionStorage.getItem(prefix+part));
   if(!valid(row,items,part)){discard(part);return null}
   const byId=new Map(items.map(item=>[item.id,item]));
   const order=row.ids.map(id=>byId.get(id));
   if(order.some(item=>!item||(part==='cases'&&row.mode!=='all'&&item.kind!==row.mode)))return null;
   if(row.answers.some((v,i)=>!Number.isInteger(v)||v<0||v>=(order[i].a||order[i].options).length))return null;
   const score=row.answers.filter((v,i)=>v===order[i].correct).length;
   return {order,answers:row.answers,index:row.index,score,mode:row.mode,open:row.open};
  }catch{return null}
 }
 window.EkabPharmaRound={save,restore,discard};
})();
