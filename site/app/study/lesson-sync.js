/**
 * R4-01 (large screen): a lesson with three parts — contents on the left, text in the middle, the helper
 * (figure or video) on the right that follows the part being read. The side columns close with one button.
 * Small screens keep the existing single column (figure under the paragraph). No data is read or written.
 * First page only: lessons are added to LESSONS after the owner-approved checks of the first page.
 */
const LESSONS=new Set(['saek-course-02.html#lesson-7']);
const WIDE=matchMedia('(min-width:1200px)');
const file=location.pathname.split('/').pop();
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};

function sections(body){
 const q=s=>body.querySelector(s);
 const list=[
  {id:'basics',label:'Βασικά',node:q('.reader-paragraph'),aside:'video'},
  {id:'more',label:'Περισσότερη εξήγηση',node:q('details.lesson-more'),aside:'images',open:true},
  {id:'check',label:'Έλεγχος',node:q('details.knowledge-check'),aside:'images',open:true},
  {id:'practice',label:'Εξάσκηση',node:q('.atlas-chapter-practice-inner')?.closest('.atlas-chapter-practice,details,div')||q('.atlas-chapter-practice-inner'),aside:'images'}
 ];
 return list.filter(s=>s.node);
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
function build(lesson){
 const body=lesson.querySelector(':scope>.body');
 if(!body||body.classList.contains('ls-grid'))return;
 const secs=sections(body);
 const items=asideItems(body);
 if(!secs.length||!(items.video||items.images))return;
 body.classList.add('ls-grid');
 const bar=el('div','ls-bar');
 const fold=el('button','ls-fold','Πλαϊνές στήλες');fold.type='button';fold.setAttribute('aria-pressed','true');
 const only=el('button','ls-textonly','Μόνο κείμενο');only.type='button';only.setAttribute('aria-pressed','false');
 bar.append(fold,only);
 const outline=el('nav','ls-outline');outline.setAttribute('aria-label','Περιεχόμενα κεφαλαίου');
 const ul=el('ul');
 for(const s of secs){
  const li=el('li');const b=el('button','',s.label);b.type='button';b.dataset.sec=s.id;
  b.addEventListener('click',()=>{if(s.open&&s.node.tagName==='DETAILS')s.node.open=true;s.node.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});showAside(body,s.aside);mark(s.id)});
  li.append(b);ul.append(li);s.btn=b;
 }
 outline.append(ul);
 const tabs=el('div','ls-aside-tabs');
 for(const [k,label] of [['video','Βίντεο'],['images','Εικόνες']]){if(!items[k])continue;const b=el('button','',label);b.type='button';b.dataset.which=k;b.addEventListener('click',()=>showAside(body,k));tabs.append(b)}
 body.prepend(bar,outline,tabs);
 const mark=id=>secs.forEach(s=>s.btn.setAttribute('aria-current',String(s.id===id)));
 fold.addEventListener('click',()=>{const on=body.classList.toggle('ls-collapsed');fold.setAttribute('aria-pressed',String(!on))});
 only.addEventListener('click',()=>{const on=body.classList.toggle('ls-text-only');only.setAttribute('aria-pressed',String(on))});
 const io=new IntersectionObserver(entries=>{
  const vis=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)[0];
  if(!vis)return;const s=secs.find(x=>x.node===vis.target);if(s){mark(s.id);showAside(body,s.aside)}
 },{rootMargin:'-20% 0px -55% 0px'});
 secs.forEach(s=>io.observe(s.node));
 mark(secs[0].id);showAside(body,secs[0].aside);
}
function teardown(lesson){
 const body=lesson.querySelector(':scope>.body');if(!body)return;
 body.classList.remove('ls-grid','ls-collapsed','ls-text-only');
 body.querySelectorAll(':scope>.ls-bar,:scope>.ls-outline,:scope>.ls-aside-tabs').forEach(n=>n.remove());
 body.querySelectorAll('.ls-aside-on').forEach(n=>n.classList.remove('ls-aside-on'));
}
function sync(){
 for(const key of LESSONS){
  const [page,id]=key.split('#');if(page!==file)continue;
  const lesson=document.getElementById(id);if(!lesson)continue;
  if(lesson.open&&WIDE.matches){
   const body=lesson.querySelector(':scope>.body');
   // runtime scripts add the video and figures late: rebuild once if a part has appeared since
   const have=body?.querySelectorAll('.ls-aside-tabs button').length||0;
   const now=(body?.querySelector('figure.b-lesson-video')?1:0)+(body?.querySelector('aside.saek-study-images')?1:0);
   if(body?.classList.contains('ls-grid')&&now>have){const c=body.classList.contains('ls-collapsed'),o=body.classList.contains('ls-text-only');teardown(lesson);build(lesson);if(c)body.classList.add('ls-collapsed');if(o)body.classList.add('ls-text-only')}
   else build(lesson);
  }else teardown(lesson);
 }
}
if([...LESSONS].some(k=>k.startsWith(file+'#'))){
 const css=el('link');css.rel='stylesheet';css.href=new URL('../../styles/lesson-sync.css?v=1',import.meta.url).href;document.head.append(css);
 const run=()=>{sync();
  document.addEventListener('toggle',e=>{if(e.target.matches?.('details.reader-fold'))setTimeout(sync,60)},true);
  WIDE.addEventListener('change',sync);
  // runtime scripts add the figures and video after load: look again as they arrive
  let n=0;const t=setInterval(()=>{sync();if(++n>20)clearInterval(t)},500);
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
}
