import {seminarTarget} from '../../services/report/seminar-points.mjs';
import {watchNoteScope} from '../../app/study/note-return.mjs?v=1';
import {watchReadingFolds} from '../../app/ui/reading-folds.mjs?v=1';
/* Αλγόριθμοι ERC 2025 (algorithms.html): the seminar steps of tools/seminars/seminar-tracks.js as one vertical
   flow per seminar. Each step shows what to do; «Γιατί» and «Πρόσεξε» open on tap. Educational order of the
   ERC 2025 material, not an ΕΚΑΒ protocol; the sources of each seminar are listed under the flow. */
const $=s=>document.querySelector(s);
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='ekab.algorithms.tab.v1';
const tracks=window.EkabSeminarTracks||[];
const root=$('#alg'),seg=$('#algSeg');

function flow(t){
 return `<p class="alg-sub">${esc(t.subtitle)} · ${esc(t.guidelines||'ERC 2025')}</p>
 <ol class="alg-flow">${t.units.map((u,i)=>`<li class="alg-step">
  <span class="alg-n" aria-hidden="true">${i+1}</span>
  <div class="alg-card"><b>${esc(u[0])}</b><p>${esc(u[2])}</p>
   <details><summary>Γιατί και τι προσέχεις</summary><p>${esc(u[1])}</p><p class="alg-warn">${esc(u[3])}</p></details></div>
 </li>`).join('')}</ol>
 <div class="alg-actions"><a class="sim-link" href="seminar-prep.html?section=study#${esc(t.id)}">Μελέτη ${esc(t.name)}</a><a class="sim-link" href="seminar-prep.html?section=practice#${esc(t.id)}">Ερωτήσεις ${esc(t.name)}</a></div>`;
}
function showSources(track){
 const group='Πηγές αλγορίθμου';
 const list=$('.compact-sources-body [data-fold="'+group+'"]');
 if(list){
  list.closest('details').open=false;
  list.replaceChildren();
 }
 const items=(track.sources||[]).map(source=>source.startsWith('https://')
  ?{href:source,label:track.name+' · '+new URL(source).hostname}
  :{label:source});
 window.EkabSourcesFold?.(items,group);
}
let actions;
function show(id,focus,step=0,keepNotice=false){
 const t=tracks.find(x=>x.id===id)||tracks[0];if(!t)return;
 for(const b of seg.querySelectorAll('[role=tab]')){const on=b.dataset.id===t.id;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;if(on&&focus)b.focus()}
 showSources(t);
 root.innerHTML=flow(t);root.setAttribute('aria-labelledby','alg-tab-'+t.id);
 actions?.abort();
 actions=new AbortController();
 const {signal}=actions;
 const u=new URL(location.href);
 const point=u.searchParams.get('review');
 const target=seminarTarget(point,'algorithms.html');
 const direct=!keepNotice&&target?.course===t.id&&target.unit===step&&id===t.id;
 if(!direct)u.searchParams.delete('review');
 void import('../../app/study/urgent-actions.mjs?v=3').then(m=>{
  if(!signal.aborted)m.algorithmActions(root,t.id,signal,direct?point:null);
 }).catch(()=>{});
 try{localStorage.setItem(KEY,t.id)}catch{}
 // On a direct safety link, the selected tab stays available behind the notice.
 if(!keepNotice)u.hash=t.id;
 const item=Number.isSafeInteger(step)&&step>0&&root.querySelectorAll('.alg-step')[step-1];
 if(!item)u.searchParams.delete('step');
 history.replaceState(history.state,'',u);
 return direct?null:item;
}
function revealStep(item){
 item.querySelector('details').open=true;
 const controller=new AbortController();
 const stop=()=>controller.abort();
 const reveal=()=>{
  if(controller.signal.aborted||!item.isConnected)return;
  const title=item.querySelector('b').getBoundingClientRect();
  const summary=item.querySelector('summary').getBoundingClientRect();
  const top=(document.querySelector('.b-top')?.getBoundingClientRect().bottom || 56)+16;
  const bottom=innerHeight-(document.querySelector('.b-tabbar')?.getBoundingClientRect().height || 0)-16;
  // A title can be visible while the focused explanation is below the screen.
  if(title.top<top||summary.bottom>bottom){
   const start=Math.max(title.top,summary.bottom-(bottom-top));
   window.scrollBy({top:start-top,behavior:'instant'});
  }
 };
 // Do not wait for unrelated images or fonts to finish downloading.
 item.querySelector('summary').focus({preventScroll:true});
 for(const type of ['pointerdown','wheel','keydown','touchstart','pagehide']){
  window.addEventListener(type,stop,{passive:true,signal:controller.signal});
 }
 const observer=new ResizeObserver(reveal);
 observer.observe(root);
 controller.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
 requestAnimationFrame(reveal);
 const settled=()=>requestAnimationFrame(()=>{reveal();stop()});
 if(document.readyState==='complete')settled();
 else window.addEventListener('load',settled,{once:true,signal:controller.signal});
}
if(!tracks.length){root.innerHTML='<p class="sim-wait">Οι αλγόριθμοι δεν φόρτωσαν. Δοκίμασε ξανά.</p>'}
else{
 seg.innerHTML=tracks.map(t=>`<button type="button" role="tab" id="alg-tab-${esc(t.id)}" data-id="${esc(t.id)}" aria-controls="alg" aria-selected="false">${esc(t.name.replace('/AED',''))}</button>`).join('');
 seg.addEventListener('click',e=>{const b=e.target.closest('[role=tab]');if(b)show(b.dataset.id)});
 seg.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;const ids=tracks.map(t=>t.id),cur=ids.indexOf(seg.querySelector('[aria-selected=true]')?.dataset.id);show(ids[(cur+(e.key==='ArrowRight'?1:-1)+ids.length)%ids.length],true)});
 let start=location.hash.slice(1);
 const notice=start==='L-safe-alg';
 const step=tracks.some(t=>t.id===start)?Number(new URL(location.href).searchParams.get('step')):0;
 try{if(!tracks.some(t=>t.id===start))start=localStorage.getItem(KEY)||''}catch{}
 watchNoteScope(()=>{
  const id=location.hash.slice(1);
  if(id==='L-safe-alg')show(seg.querySelector('[aria-selected=true]')?.dataset.id,false,0,true);
  else show(id,false,Number(new URL(location.href).searchParams.get('step')));
 });
 const linked=show(start,false,step,notice);
 if(!watchReadingFolds()&&linked)revealStep(linked);
 addEventListener('hashchange',()=>{
  const id=location.hash.slice(1);
  if(!tracks.some(t=>t.id===id))return;
  const item=show(id,false,Number(new URL(location.href).searchParams.get('step')));
  if(item)revealStep(item);
 });
}
