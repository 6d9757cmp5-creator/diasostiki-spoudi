import {CATEGORIES,TOPICS} from './protocols-data.mjs';
import {openAiQuiz} from './ai-quiz.mjs?v=5';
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
function renderTopics(){
 const q=safeText($('protocol-search').value.trim());
 const entries=TOPICS.filter(t=>(current==='all'||t.category===current)&&safeText(t.name+' '+t.scenario+' '+categoryFor(t.category)).includes(q));
 $('protocol-list-title').textContent=current==='all'?'Όλα τα εκπαιδευτικά θέματα':categoryFor(current);
 $('protocol-count').textContent=entries.length+' από '+TOPICS.length+' διαθέσιμα θέματα';
 $('protocol-empty').hidden=entries.length>0;
 const list=$('protocol-list');list.replaceChildren();
 for(const t of entries){
  const card=document.createElement('article');card.className='topic';
  const title=document.createElement('h3');title.textContent=t.name;
  const category=document.createElement('p');category.textContent=categoryFor(t.category);
  const desc=document.createElement('p');desc.textContent=t.focus.charAt(0).toUpperCase()+t.focus.slice(1)+'.';
  const actions=document.createElement('div');actions.className='actions';
  const quiz=document.createElement('button');quiz.type='button';quiz.className='b-topic-link';quiz.textContent='Δοκιμή με τεχνητή νοημοσύνη';quiz.addEventListener('click',()=>openAiQuiz({title:t.name,text:`Θέμα: ${t.name}\nΣενάριο: ${t.scenario}\nΕκπαιδευτική εστίαση: ${t.focus}`,sourceType:'protocol'}));actions.append(quiz);
  if(MATERIAL[t.id])appendLink(actions,'Στην ύλη ›','search.html?q='+encodeURIComponent(MATERIAL[t.id]),'b-topic-link');
  card.append(title,category,desc,actions);list.append(card);
 }
}
const query=new URLSearchParams(location.search);
let selectedTopic=TOPICS.find(t=>t.id===query.get('topic'));
$('protocol-search').addEventListener('input',()=>{selectedTopic=null;renderTopics();});
const requested=query.get('category');
if(selectedTopic){
 current=selectedTopic.category;
 $('protocol-search').value=selectedTopic.name;
}else if(CATEGORIES.some(c=>c.id===requested))current=requested;
renderCategories();renderTopics();
