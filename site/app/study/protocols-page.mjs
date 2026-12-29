import {hubVisit} from '../ui/hub-visit.mjs?v=2';
import {protectAttemptView} from './standard-attempt.mjs';
import {CATEGORIES,TOPICS} from './protocols-data.mjs';
import {openAiQuiz} from './ai-quiz.mjs?v=7';
const $=id=>document.getElementById(id);
const safeText=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('el');
let current='all';
// Search terms that find each topic in the SAEK chapters and EOPPEP questions.
const MATERIAL={chest:'θωρακικό πόνο',palpitations:'ταχυκαρδία',dyspnea:'δύσπνοια',airway:'αεραγωγός',trauma:'τραύμα',bleeding:'αιμορραγία',
 stroke:'εγκεφαλικό',consciousness:'συνείδηση',pediatric:'παιδί',obstetric:'κύηση',mci:'πολλαπλών',transport:'διακομιδή'};
const categoryFor=id=>CATEGORIES.find(c=>c.id===id)?.label||'Εκπαιδευτικό θέμα';
function appendLink(parent,label,url,cls){
 const a=document.createElement('a');a.textContent=label;a.href=url;a.className=cls;parent.append(a);
}
function renderCategories(){
 const nav=$('protocol-categories');nav.replaceChildren();
 const options=[{id:'all',label:'Όλα'},...CATEGORIES];
 for(const c of options){
  const btn=document.createElement('button');btn.type='button';btn.className='category';
  btn.textContent=c.label;btn.setAttribute('aria-pressed',String(current===c.id));
  btn.addEventListener('click',()=>{if(selectedTopic){$('protocol-search').value='';selectedTopic=null;}current=c.id;renderCategories();renderTopics();});
  nav.append(btn);
 }
}
let renderController;
function renderTopics(){
 const q=safeText($('protocol-search').value.trim());
 const entries=TOPICS.filter(t=>(current==='all'||t.category===current)&&safeText(t.name+' '+t.scenario+' '+categoryFor(t.category)).includes(q));
 $('protocol-list-title').textContent=current==='all'?'Όλα τα εκπαιδευτικά θέματα':categoryFor(current);
 $('protocol-count').textContent=entries.length+' από '+TOPICS.length+' διαθέσιμα θέματα';
 $('protocol-empty').hidden=entries.length>0;
 const list=$('protocol-list');list.replaceChildren();
 for(const t of entries){
  const card=document.createElement('article');card.className='topic';card.dataset.topic=t.id;
  const title=document.createElement('h3');title.textContent=t.name;
  const category=document.createElement('p');category.textContent=categoryFor(t.category);
  const desc=document.createElement('p');desc.textContent=t.focus.charAt(0).toUpperCase()+t.focus.slice(1)+'.';
  const actions=document.createElement('div');actions.className='actions';
  const quiz=document.createElement('button');quiz.type='button';quiz.className='b-topic-link';quiz.textContent='Δοκιμή με τεχνητή νοημοσύνη';quiz.addEventListener('click',()=>openAiQuiz({topic:t.id,title:t.name,text:`Θέμα: ${t.name}\nΣενάριο: ${t.scenario}\nΕκπαιδευτική εστίαση: ${t.focus}`,sourceType:'protocol'}));actions.append(quiz);
  if(MATERIAL[t.id])appendLink(actions,'Στην ύλη ›','search.html?q='+encodeURIComponent(MATERIAL[t.id]),'b-topic-link');
  card.append(title,category,desc,actions);list.append(card);
 }
 renderController?.abort();
 renderController=new AbortController();
 const {signal}=renderController;
 void import('./urgent-actions.mjs?v=2').then(m=>{
  if(!signal.aborted)m.topicActions(list,signal);
 }).catch(()=>{});
}
const query=new URLSearchParams(location.search);
let selectedTopic=TOPICS.find(t=>t.id===query.get('topic'));
$('protocol-search').addEventListener('input',()=>{selectedTopic=null;renderTopics();});
const requested=query.get('category');
if(selectedTopic){
 current=selectedTopic.category;
 $('protocol-search').value=selectedTopic.name;
}else if(CATEGORIES.some(c=>c.id===requested))current=requested;

const input=$('protocol-search');
const list=$('protocol-list');
const visit=hubVisit(['all',...CATEGORIES.map(c=>c.id)]);
const saved=visit.saved;
const controller=new AbortController();
const stop=()=>controller.abort();
let selected=null;

if(saved?.kind){
 current=saved.kind;
 input.value=saved.query.slice(0,input.maxLength);
 if(selectedTopic?.name!==input.value)selectedTopic=null;
}
renderCategories();renderTopics();
if (selectedTopic && query.has('review')) {
 const topic=selectedTopic;
 const card=[...list.children].find(item=>item.dataset.topic===topic.id);
 void import('./quiz-return.mjs?v=1').then(({linkedStep,showTopicStep})=>{
  const step=linkedStep('protocols.html');
  if(step&&card?.isConnected&&selectedTopic===topic&&!controller.signal.aborted)showTopicStep(step,card);
 }).catch(()=>{}); // The topic still works on an older offline copy.
}

function remember(){
 const cards=[...list.children];
 const anchor=selected?.isConnected?selected:cards.find(card=>{
  const rect=card.getBoundingClientRect();
  return rect.bottom>72&&rect.top<innerHeight;
 });
 visit.save({query:input.value,kind:current,limit:20,y:scrollY,
  href:anchor?.dataset.topic||'',top:anchor?.getBoundingClientRect().top||0});
}
list.addEventListener('click',event=>{
 selected=event.target.closest('a[href]')?.closest('.topic');
});
addEventListener('pagehide',()=>{remember();stop()});
addEventListener('pageshow',()=>{selected=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
protectAttemptView(()=>{
 stop();selected=null;selectedTopic=null;current='all';input.value='';
 renderCategories();renderTopics();
});

if(saved?.kind){
 for(const type of ['pointerdown','wheel','touchstart','keydown','input']){
  addEventListener(type,stop,{capture:true,passive:true,signal:controller.signal});
 }
 const card=[...list.children].find(el=>el.dataset.topic===saved.href);
 function position(){
  if(controller.signal.aborted||card?.isConnected===false)return;
  const top=card?scrollY+card.getBoundingClientRect().top-saved.top:saved.y;
  scrollTo({top,behavior:'instant'});
 }
 position();
 requestAnimationFrame(position);
 void document.fonts.ready.then(position);
 if(visit.back)card?.querySelector('a[href]')?.focus({preventScroll:true});
}
