// Only structured exercise answers. Never persist narrative or free-text readback.
const fields=root=>Array.from(root.querySelectorAll('select,input'));
const numeric=/^-?\d{0,4}([:.,/]\d{1,4})?$/;
// Only a single scale code is eligible in the designated AVPU fields.
function structured(field,value){
 if(typeof value!=='string')return null;
 if(field.dataset?.draft==='avpu'){
  const code=value.trim();
  return /^[AVPU]?$/i.test(code)?code:null;
 }
 return numeric.test(value)?value:null;
}
export function values(root){
 return fields(root).map(n=>{
  if(n.options)return n.selectedIndex;
  if(['radio','checkbox'].includes(n.type))return n.checked;
  return structured(n,n.value);
 });
}
export function fill(root,data){
 if(!Array.isArray(data))return;
 fields(root).forEach((n,i)=>{
  const v=data[i];
  if(n.options){
   if(Number.isInteger(v)&&v>=0&&v<n.options.length)n.selectedIndex=v;
  }else if(['radio','checkbox'].includes(n.type))n.checked=v===true;
  else {
   const value=structured(n,v);
   if(value!==null)n.value=value;
  }
 });
}
export function labDraft(name,snapshot,reset){
 const scope=()=>JSON.stringify(['topic','case'].map(k=>new URLSearchParams(location.search).get(k)));
 const key='ekab.lab.draft.v1.'+name;
 function context(){try{return localStorage.getItem('ekab.gs.context.v1')}catch{return null}}
 let owner=context();
 function save(){
  if(owner!==context())return;
  try{sessionStorage.setItem(key,JSON.stringify({owner,at:Date.now(),query:scope(),data:snapshot()}))}catch{/* Optional storage. */}
 }
 function discard(){
  owner=context();
  try{sessionStorage.removeItem(key)}catch{/* Optional storage. */}
  reset();
 }
 function read(returning=false){
  if(returning!==true&&!['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type))return;
  try{
   const d=JSON.parse(sessionStorage.getItem(key)),age=Date.now()-d.at;
   if(age>=0&&age<43200000&&d.owner===owner&&d.query===scope())return d.data;
  }catch{/* No matching draft. */}
 }
 window.addEventListener('ekab:study-context',discard);
 window.addEventListener('storage',e=>{if(e.key==='ekab.gs.context.v1'||e.key===null)discard()});
 window.addEventListener('pagehide',save);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
 return {read,save};
}
