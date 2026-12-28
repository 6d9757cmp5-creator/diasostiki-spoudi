// Keep only fold indices and geometry on this history entry. Never reopen media.
const epoch=()=>{try{return localStorage.getItem('ekab.gs.context.v1')}catch{return null}};
const key='ekab.reading.folds.v1';
function visits(context){
 const data=JSON.parse(sessionStorage.getItem(key)||'[]');
 return Array.isArray(data)?data.filter(v=>v?.context===context&&Date.now()-v.at<lifetime).slice(-6):[];
}
const lifetime=12*60*60*1000;

export function watchReadingFolds(){
 const algorithms=location.pathname.endsWith('/algorithms.html');
 const folds=()=>[...document.querySelectorAll(algorithms?'#alg .alg-step details':'details.practical-verified')];
 const rows=()=>[...document.querySelectorAll(algorithms?'#alg .alg-step':'details.practical-verified, .practical-verified[open] li')];
 const context=epoch();
 const track=()=>algorithms?document.querySelector('#algSeg [aria-selected="true"]')?.dataset.id:'practical';
 let id,saved;
 try{
  id=history.state?.readingVisit||crypto.randomUUID();
  history.replaceState({...history.state,readingVisit:id},'');
  saved=visits(context).find(v=>v.id===id);
 }catch{return false}
 addEventListener('hashchange',()=>{
  try{
   id=history.state?.readingVisit||crypto.randomUUID();
   history.replaceState({...history.state,readingVisit:id},'');
  }catch{/* Keep the page usable without history storage. */}
 });
 const controller=new AbortController();
 const stop=()=>controller.abort();
 function remember(){
  if(context!==epoch())return;
  const open=folds().flatMap((node,i)=>node.open?[i]:[]);
  const items=rows();
  const visible=items.filter(node=>{
   const box=node.getBoundingClientRect();
   return box.height>0&&box.bottom>72&&box.top<innerHeight;
  });
  const anchor=visible.find(node=>node.tagName==='LI')||visible[0];
  const reading={id,at:Date.now(),context,track:track(),open,y:scrollY,
   index:items.indexOf(anchor),top:anchor?.getBoundingClientRect().top||0};
  try{
   const kept=visits(context).filter(v=>v.id!==id);
   sessionStorage.setItem(key,JSON.stringify([...kept,reading].slice(-6)));
  }catch{/* Storage may be unavailable. */}
 }
 addEventListener('pagehide',()=>{remember();stop()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});

 const nav=performance.getEntriesByType('navigation')[0]?.type;
 if(!['reload','back_forward'].includes(nav)||!saved||saved.context!==context||
    saved.track!==track()||!Number.isSafeInteger(saved.at)||saved.at>Date.now()||
    Date.now()-saved.at>=lifetime||!Array.isArray(saved.open)||
    !Number.isFinite(saved.y)||!Number.isFinite(saved.top))return false;
 folds().forEach((node,i)=>{node.open=saved.open.includes(i)});
 const anchor=rows()[saved.index];
 function position(){
  if(controller.signal.aborted||track()!==saved.track||anchor?.isConnected===false)return;
  const top=anchor?scrollY+anchor.getBoundingClientRect().top-saved.top:saved.y;
  scrollTo({top,behavior:'instant'});
 }
 for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange','ekab:study-context']){
  addEventListener(type,stop,{capture:true,passive:true,signal:controller.signal});
 }
 position();
 requestAnimationFrame(position);
 void document.fonts.ready.then(position);
 addEventListener('load',position,{once:true,signal:controller.signal});
 return true;
}

// Open the written checklist only. The video control is a separate sibling.
export function watchPracticalTarget(restored){
 function reveal(){
  const target=document.getElementById(location.hash.slice(1));
  if(!target?.matches('details.practical-verified[id^="practice-"],.practical-verified-list li[id^="practice-"]'))return;
  const section=target.closest('details.practical-verified');
  if(!section)return;
  section.open=true;
  const point=target===section?section.querySelector('summary'):target;
  // The shell can keep the main content hidden during initial layout.
  // Never steal focus after the reader has started interacting.
  const controller=new AbortController();
  const stop=()=>controller.abort();
  for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide']){
   addEventListener(type,stop,{capture:true,passive:true,signal:controller.signal});
  }
  function focus(){
   if(controller.signal.aborted||!section.open)return;
   // The personal list can already have focused a specific step or phrase.
   if(section.querySelector('[data-practical-slot][tabindex], [data-practical-slot] mark[tabindex]'))return;
   point.focus({preventScroll:true});
   point.scrollIntoView({block:'start',behavior:'instant'});
   if(document.activeElement===point)stop();
  }
  const ready=()=>requestAnimationFrame(()=>{focus();stop()});
  if(document.readyState==='complete')ready();
  else addEventListener('load',ready,{once:true,signal:controller.signal});
 }
 if(!restored)reveal();
 addEventListener('hashchange',reveal);
}
