/**
 * R4-01 (large screen): a lesson with three parts — contents on the left, text in the middle, the helper
 * (figure or video) on the right that follows the part being read. The side columns close with one button.
 * Small screens keep the existing single column (figure under the paragraph). No data is read or written.
 * Applies to every chapter of every SAEK course page, after the first page (course 02, chapter 7) was checked against the sample.
 */
const WIDE=matchMedia('(min-width:1200px)');
const file=location.pathname.split('/').pop();
const isCourse=/^saek-course-\d\d\.html$/.test(file);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};

function sections(body){
 // The outline uses the lesson's own headings, so it matches what the user reads.
 // Κεφάλαιο με τη δομή του προτύπου (4 ενότητες + Εμβάθυνση): το μενού δείχνει τις ενότητες που διαβάζει ο χρήστης.
 const parts=[...body.querySelectorAll('.chapter-part>h3')];
 const nodes=parts.length
  ?[...body.querySelectorAll('.chapter-part>h3,.lesson-more>summary,.knowledge-check>summary,.atlas-chapter-practice>summary')].sort((x,y)=>x.compareDocumentPosition(y)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1)
  :[...body.querySelectorAll('.lesson-more h3,.knowledge-check>summary,.atlas-chapter-practice>summary,.atlas-chapter-practice h3')];
 const seen=new Set();
 return nodes.map((node,i)=>({id:'s'+i,label:node.textContent.replace(/\s+/g,' ').trim(),node,aside:i===0?'video':'images',open:true})).filter(s=>s.label&&!seen.has(s.label)&&seen.add(s.label));
}
function asideItems(body){
 return {video:body.querySelector('figure.b-lesson-video'),images:body.querySelector('aside.saek-study-images')};
}
function showAside(body,which){
 const items=asideItems(body);
 // μια κενή στήλη εικόνων δεν παίρνει τη θέση του βίντεο
 if(items.images&&!items.images.querySelector('img,figure,picture,svg'))items.images=null;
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
 const fold=el('button','ls-fold','Πλαϊνές στήλες');fold.type='button';fold.setAttribute('aria-pressed','true');
 const only=el('button','ls-textonly','Μόνο κείμενο');only.type='button';only.setAttribute('aria-pressed','false');
 bar.append(fold,only);
 const outline=el('nav','ls-outline');outline.setAttribute('aria-label','Περιεχόμενα κεφαλαίου');
 const ul=el('ul');
 for(const s of secs){
  const li=el('li');const b=el('button','',s.label);b.type='button';b.dataset.sec=s.id;
  b.addEventListener('click',()=>{for(let d=s.node.closest('details');d;d=d.parentElement?.closest('details'))d.open=true;s.node.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});showAside(body,s.aside);mark(s.id)});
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
   if(body?.classList.contains('ls-grid')&&now>have){const c=body.classList.contains('ls-collapsed'),o=body.classList.contains('ls-text-only');teardown(lesson);build(lesson);if(c)body.classList.add('ls-collapsed');if(o)body.classList.add('ls-text-only')}
   else build(lesson);
  }else teardown(lesson);
 }
}
if(isCourse){
 const css=el('link');css.rel='stylesheet';css.href=new URL('../../styles/lesson-sync.css?v=9',import.meta.url).href;document.head.append(css);
 const run=()=>{sync();
  document.addEventListener('toggle',e=>{if(e.target.matches?.('details.reader-fold'))setTimeout(sync,60)},true);
  WIDE.addEventListener('change',sync);
  // runtime scripts add the figures and video after load: look again as they arrive
  let n=0;const t=setInterval(()=>{sync();if(++n>20)clearInterval(t)},500);
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
}
