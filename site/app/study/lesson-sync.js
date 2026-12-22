/**
 * R4-01 (large screen): a lesson with three parts — contents on the left, text in the middle, the helper
 * (figure or video) on the right that follows the part being read. The side columns close with one button.
 * Small screens keep the existing single column (figure under the paragraph). No data is read or written.
 * Applies to every chapter of every SAEK course page, after the first page (course 02, chapter 7) was checked against the sample.
 */
const WIDE=matchMedia('(min-width:1200px)');
const PHONE=matchMedia('(max-width:720px)');
const file=location.pathname.split('/').pop();
const isCourse=/^saek-course-\d\d\.html$/.test(file);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};

function sections(body){
 // The outline uses the lesson's own headings, so it matches what the user reads.
 const nodes=[...body.querySelectorAll('.lesson-more h3,.knowledge-check>summary,.atlas-chapter-practice>summary,.atlas-chapter-practice h3')];
 const seen=new Set();
 return nodes.map((node,i)=>({id:'s'+i,label:node.textContent.replace(/\s+/g,' ').trim(),node})).filter(s=>s.label&&!seen.has(s.label)&&seen.add(s.label));
}
function asideItems(body){
 return {video:body.querySelector('figure.b-lesson-video'),images:body.querySelector('aside.saek-study-images')};
}
function showAside(body,which){
 const items=asideItems(body);
 let shown=null;
 for(const [k,node] of Object.entries(items)){if(!node)continue;const on=k===which&&!shown;node.classList.toggle('ls-aside-on',on);if(on)shown=k}
 if(!shown){const first=Object.entries(items).find(([,n])=>n);if(first){first[1].classList.add('ls-aside-on');shown=first[0]}}
 body.querySelectorAll('.ls-aside-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.which===shown)));
}
function flag(lesson,on){
 lesson.classList.toggle('ls-open',on);
 const any=!!document.querySelector('details.ls-open');
 document.querySelectorAll('main.reader-main').forEach(m=>m.classList.toggle('ls-wide',any));
 document.querySelectorAll('.reader-chapters').forEach(m=>m.classList.toggle('ls-wide-in',any));
 document.documentElement.classList.toggle('ls-icons',any);
}
function build(lesson){
 const body=lesson.querySelector(':scope>.body');
 if(!body||body.classList.contains('ls-grid'))return;
 const secs=sections(body);
 const items=asideItems(body);
 if(!secs.length||!(items.video||items.images))return;
 body.classList.add('ls-grid');
 flag(lesson,true);
 const bar=el('div','ls-bar');
 const columns=el('button','ls-columns','Πλαϊνές στήλες');columns.type='button';columns.setAttribute('aria-pressed','true');
 const only=el('button','ls-textonly','Μόνο κείμενο');only.type='button';only.setAttribute('aria-pressed','false');
 bar.append(columns,only);
 const outline=el('nav','ls-outline');outline.setAttribute('aria-label','Περιεχόμενα κεφαλαίου');
 const ul=el('ul');
 for(const s of secs){
  const li=el('li');const b=el('button','',s.label);b.type='button';b.dataset.sec=s.id;
  b.addEventListener('click',()=>{for(let d=s.node.closest('details');d;d=d.parentElement?.closest('details'))d.open=true;s.node.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});mark(s.id)});
  li.append(b);ul.append(li);s.btn=b;
 }
 outline.append(ul);
 const tabs=el('div','ls-aside-tabs');
 for(const [k,label] of [['video','Βίντεο'],['images','Εικόνες']]){if(!items[k])continue;const b=el('button','',label);b.type='button';b.dataset.which=k;b.addEventListener('click',()=>showAside(body,k));tabs.append(b)}
 body.prepend(bar,outline,tabs);
 const mark=id=>secs.forEach(s=>s.btn.setAttribute('aria-current',String(s.id===id)));
 columns.addEventListener('click',()=>{const hidden=body.classList.toggle('ls-collapsed');columns.setAttribute('aria-pressed',String(!hidden))});
 only.addEventListener('click',()=>{const on=body.classList.toggle('ls-text-only');only.setAttribute('aria-pressed',String(on))});
 const io=new IntersectionObserver(entries=>{
  const vis=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)[0];
  if(!vis)return;const s=secs.find(x=>x.node===vis.target);if(s)mark(s.id)
 },{rootMargin:'-20% 0px -55% 0px'});
 secs.forEach(s=>io.observe(s.node));
 // The reviewed figures belong to the chapter's opening paragraph. Choose them when this
 // chapter opens; headings inside optional explanations do not imply a different asset.
 mark(secs[0].id);showAside(body,items.images?'images':'video');
}
function teardown(lesson){
 const body=lesson.querySelector(':scope>.body');if(!body)return;
 flag(lesson,false);
 body.classList.remove('ls-grid','ls-collapsed','ls-text-only');
 body.querySelectorAll(':scope>.ls-bar,:scope>.ls-outline,:scope>.ls-aside-tabs').forEach(n=>n.remove());
 body.querySelectorAll('.ls-aside-on').forEach(n=>n.classList.remove('ls-aside-on'));
}
function sync(){
 for(const lesson of document.querySelectorAll('details.reader-fold[id^="lesson-"]')){
  const body=lesson.querySelector(':scope>.body');
  if(lesson.open&&WIDE.matches){
   // runtime scripts add the video and figures late: rebuild once if a part has appeared since
   const have=body?.querySelectorAll('.ls-aside-tabs button').length||0;
   const now=(body?.querySelector('figure.b-lesson-video')?1:0)+(body?.querySelector('aside.saek-study-images')?1:0);
   if(body?.classList.contains('ls-grid')&&now>have){const c=body.classList.contains('ls-collapsed'),o=body.classList.contains('ls-text-only');teardown(lesson);build(lesson);if(c){body.classList.add('ls-collapsed');body.querySelector('.ls-columns')?.setAttribute('aria-pressed','false')}if(o){body.classList.add('ls-text-only');body.querySelector('.ls-textonly')?.setAttribute('aria-pressed','true')}}
   else build(lesson);
  }else teardown(lesson);
 }
}
function installMobileExercise(){
 const chapters=document.querySelector('.reader-chapters');if(!chapters)return;
 let active=null,pendingScroll=null,savedRestoration=null;
 const restore=()=>{
  if(!active)return;
  const {dialog,exercise,marker,wasOpen,scroll,summary}=active;active=null;
  if(dialog.open)dialog.close();exercise.classList.remove('ls-modal-exercise');exercise.open=wasOpen;
  marker.replaceWith(exercise);dialog.remove();
  exercise.closest('.b-group')?.removeAttribute('hidden');
  pendingScroll=scroll;
  requestAnimationFrame(()=>{scrollTo(0,scroll);summary.focus({preventScroll:true})});
  // Browser history can restore its own scroll after the dialog closes.
  setTimeout(()=>{if(active)return;scrollTo(0,scroll);pendingScroll=null;history.scrollRestoration=savedRestoration??'auto';savedRestoration=null},500);
 };
 const goBack=()=>{if(!active)return;const token=active.token;restore();setTimeout(()=>{if(history.state?.__lessonExercise===token)history.back()},0)};
 chapters.addEventListener('click',event=>{
  const summary=event.target.closest?.('details.knowledge-check > summary,details.atlas-chapter-practice > summary');
  if(!summary||!PHONE.matches||active)return;
  const exercise=summary.parentElement,chapter=exercise.closest('details.reader-fold');if(!chapter)return;
  event.preventDefault();event.stopPropagation();
  const marker=document.createComment('exercise-return');exercise.before(marker);
  const wasOpen=exercise.open,scroll=scrollY,token=crypto.randomUUID();
  if(savedRestoration===null)savedRestoration=history.scrollRestoration;
  history.scrollRestoration='manual';
  const dialog=el('dialog','ls-exercise-dialog');
  const head=el('header','ls-exercise-head');const back=el('button','ls-exercise-back','‹ Πίσω στο μάθημα');back.type='button';
  const heading=el('h2','',summary.textContent.trim()||'Αυτοέλεγχος');heading.id='ls-exercise-title';dialog.setAttribute('aria-labelledby',heading.id);head.append(back,heading);
  dialog.append(head,exercise);chapter.append(dialog);
  exercise.classList.add('ls-modal-exercise');exercise.open=true;
  active={dialog,exercise,marker,wasOpen,scroll,summary,token};
  back.addEventListener('click',goBack);
  dialog.addEventListener('cancel',e=>{e.preventDefault();goBack()});
  // Chromium may consume browser Back to close a modal before emitting popstate.
  dialog.addEventListener('close',()=>{if(active?.dialog!==dialog)return;restore();setTimeout(()=>{if(history.state?.__lessonExercise===token)history.back()},0)});
  dialog.showModal();history.pushState({...((history.state&&typeof history.state==='object')?history.state:{}),__lessonExercise:token},'',location.href);
  back.focus();
 },true);
 addEventListener('popstate',()=>{if(active&&history.state?.__lessonExercise!==active.token)restore();if(pendingScroll!==null){const y=pendingScroll;pendingScroll=null;requestAnimationFrame(()=>scrollTo(0,y))}});
}
if(isCourse){
 const css=el('link');css.rel='stylesheet';css.href=new URL('../../styles/lesson-sync.css?v=12',import.meta.url).href;document.head.append(css);
 const run=()=>{sync();installMobileExercise();
  document.addEventListener('toggle',e=>{if(e.target.matches?.('details.reader-fold'))setTimeout(sync,60)},true);
  WIDE.addEventListener('change',sync);
  // runtime scripts add the figures and video after load: look again as they arrive
  let n=0;const t=setInterval(()=>{sync();if(++n>20)clearInterval(t)},500);
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
}
