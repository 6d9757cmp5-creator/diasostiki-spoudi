// Restore only the current tab's history entry. Queries never enter a URL, history.state or localStorage.
const storageKey='ekab.hub.view.v1';
const epoch='ekab.gs.context.v1';
const maxAge=12*36e5;

export function validView(row,kinds,now,batch=20){
  return Number.isSafeInteger(row?.at)&&row.at<=now&&now-row.at<maxAge&&
    typeof row.query==='string'&&row.query.length<=256&&(row.kind===''||kinds.includes(row.kind))&&
    Number.isInteger(row.limit)&&row.limit>=batch&&row.limit<=2000&&row.limit%batch===0&&
    Number.isFinite(row.y)&&typeof row.href==='string'&&Number.isFinite(row.top);
}

function visitId(){
  const id=history.state?.hubVisit;
  if(typeof id==='string'&&id.length<=64)return id;
  const visit=crypto.randomUUID();
  history.replaceState({...history.state,hubVisit:visit},'');
  return visit;
}

function read(context){
  const views=JSON.parse(sessionStorage.getItem(storageKey)||'[]');
  if(!Array.isArray(views))return [];
  const now=Date.now();
  return views.filter(v=>v?.context===context&&v.at<=now&&now-v.at<maxAge).slice(-5);
}

export function hubVisit(kinds,batch=20){
  try{
    const id=visitId();
    const context=localStorage.getItem(epoch);
    const matches=v=>v.id===id&&v.page===location.pathname;
    const views=read(context);
    const row=views.find(matches);
    const nav=performance.getEntriesByType('navigation')[0]?.type;
    const resume=nav==='back_forward'||nav==='reload';
    const saved=resume&&validView(row,kinds,Date.now(),batch)?row:null;
    if(!saved)sessionStorage.setItem(storageKey,JSON.stringify(views.filter(v=>!matches(v))));
    return {saved,back:nav==='back_forward',save(view){
      try{
        if(localStorage.getItem(epoch)!==context)return;
        const kept=read(context).filter(v=>!matches(v));
        const next={...view,context,id,page:location.pathname,at:Date.now()};
        if(validView(next,kinds,Date.now(),batch))kept.push(next);
        sessionStorage.setItem(storageKey,JSON.stringify(kept.slice(-5)));
      }catch{ /* Storage can be disabled. */ }
    }};
  }catch{return {saved:null,save(){}}}
}

export function restoreRow(list,saved,back,signal,searchBottom){
  const target=[...list.children].find(a=>a.href===saved.href);
  if(back&&target&&!signal.aborted)target.focus({preventScroll:true});
  function position(){
    if(signal.aborted||!list.isConnected)return;
    const top=target?.isConnected ? scrollY+target.getBoundingClientRect().top-saved.top : saved.y;
    scrollTo({top,behavior:'instant'});
    // A row chosen before rotation may now sit behind the search field.
    if(back&&target?.isConnected){
      const offset=target.getBoundingClientRect().top-searchBottom();
      if(offset<0)scrollBy({top:offset,behavior:'instant'});
    }
  }
  position();
  requestAnimationFrame(position);
  void document.fonts.ready.then(position);
}
