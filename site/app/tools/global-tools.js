/* Diasostiki Spoudi: one bilingual predictive search for the whole public app, plus expandable general medical lexicon. */
(function(){
'use strict';
if(window.__ekabGlobalToolsLoaded)return;
window.__ekabGlobalToolsLoaded=true;
/* Shared notification UI on every page already loading the common utilities. */
const ekabToolRoot=new URL('./',document.currentScript?.src||document.baseURI);
if(!document.querySelector('[data-ekab-notice-css]')){
 const css=document.createElement('link');css.rel='stylesheet';
 css.href=new URL('ui-components/notification-center.css?v=2',ekabToolRoot).href;
 css.dataset.ekabNoticeCss='1';document.head.append(css);
}
if(!document.querySelector('[data-ekab-notice-js]')){
 const script=document.createElement('script');
 script.src=new URL('ui-components/notification-center.js?v=2',ekabToolRoot).href;
 script.dataset.ekabNoticeJs='1';script.defer=true;document.head.append(script);
}

const normalize=value=>String(value||'').replace(/₂/g,'2').replace(/₃/g,'3').replace(/₄/g,'4').replace(/µ/g,'μ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ').trim();
const el=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n};
const fetchJson=async (path,valid=()=>true)=>{
 const url=new URL(path,ekabToolRoot).href;
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),8000);
 try{
  const r=await fetch(url,{cache:'no-cache',signal:controller.signal});if(!r.ok)throw Error(url+' HTTP '+r.status);
  const data=await r.json();
  if(!valid(data))throw Error('Incomplete source');
  if('caches' in window)void caches.open('ekab-search-index-v1').then(c=>c.put(new Request(url),new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}))).catch(()=>{});
  return data;
 }catch(error){
  if('caches' in window){const cached=await caches.match(new Request(url)).catch(()=>null);if(cached){const data=await cached.json();if(valid(data))return data;}}
  throw error;
 }finally{clearTimeout(timeout)}
};
const loadNewsDisplay=()=>import(new URL('app/home/enimerosi-display.mjs?v=1',ekabToolRoot).href);
let searchCache=null,glossaryCache=null;
const FILES=['saek-search-A.json','saek-search-B.json','saek-search-C.json','saek-search-D.json','official_questions.json','app-pages-search-1.json','app-pages-search-2.json','app-pages-search-3.json','extra-exercises-search.json','farmaka-search.json'];
const LEXICON_CATEGORY='Υγιεινή και επιδημιολογία';
function lexiconTerm(item){
 const greek=item.el||[];
 return {term:greek[0]||item.en,en:item.en,category:LEXICON_CATEGORY,aliases:[...greek.slice(1),...(item.enAliases||[])],
  definition:item.definition||(item.see?'Βλέπε: '+item.see:'')};
}
async function loadGlossary(){
 if(!glossaryCache)glossaryCache=Promise.all([
  fetchJson('medical-terms.json?v=27.1.62').then(o=>o.items||[]),
  // The reviewed glossary must keep working even if the larger lexicon cannot load.
  fetchJson('medical-lexicon.json?v=1').then(o=>(o.items||[]).map(lexiconTerm)).catch(()=>[])
 ]).then(([terms,lexicon])=>[...terms,...lexicon]).catch(e=>{glossaryCache=null;throw e});
 return glossaryCache;
}
function entries(parts){
 const results=[];
 for(const [id,title,keywords] of [
  ['bls','Βασική υποστήριξη ζωής','AED απινιδωτής'],
  ['pbls','Παιδιατρική βασική υποστήριξη ζωής','βρέφη παιδιά'],
  ['ils','Άμεση υποστήριξη ζωής','ενδιάμεση'],
  ['phtls','Προετοιμασία τραύματος','trauma προνοσοκομειακή αντιμετώπιση τραυματία'],
  ['als','Προχωρημένη υποστήριξη ζωής','εξειδικευμένη υποστήριξη']
 ]){
  results.push({kind:'seminar',title:id.toUpperCase()+' · '+title,subtitle:'Σεμινάρια · Μελέτη',
   href:'seminar-prep.html?section=study#'+id,keywords:id+' σεμινάριο '+keywords});
 }
 for(let i=0;i<4;i++){
  for(const ch of parts[i]?.items||[]){
   results.push({kind:'saek',title:ch.chapterTitle,subtitle:'ΣΑΕΚ · '+ch.semester+'΄ εξάμηνο · '+ch.course,preview:ch.preview||'',href:ch.href,searchText:ch.searchText||'',keywords:ch.course+' '+ch.chapter+' '+ch.semester});
   if(Array.isArray(ch.checks)&&/^saek-course-\d{2}\.html#lesson-\d+$/.test(ch.href)){
    const [page,lesson]=ch.href.split('#');
    if(Array.isArray(ch.example)&&ch.example.length===3&&ch.example.every(x=>typeof x==='string'&&x.trim())){
     const [title,first,second]=ch.example;
     results.push({kind:'saek',title,subtitle:'Εμβάθυνση · '+ch.chapterTitle,preview:first,
      href:page+'?review=example#'+lesson,searchText:second,keywords:ch.course+' '+ch.chapter});
    }
    ch.checks.slice(0,6).forEach((title,i)=>{
     if(typeof title!=='string'||!title.trim())return;
     results.push({kind:'check',title,subtitle:ch.chapterTitle+' · '+(i+1)+'/6',
      href:page+'?review=check-'+(i+1)+'#'+lesson,keywords:ch.course+' '+ch.chapter});
    });
   }
  }
 }
 for(const q of Array.isArray(parts[4])?parts[4]:[]){
  results.push({kind:'eoppep',title:q.question,subtitle:'ΕΟΠΠΕΠ · Ομάδα '+q.group+' · '+q.number,preview:'Ενδεικτική απάντηση διαθέσιμη στο αναγνωστήριο',href:'theory.html?question='+encodeURIComponent(q.id),searchText:(q.answer||'').slice(0,3300),keywords:[q.id,q.number,q.group,q.studyTopic].join(' ')});
 }
 // 9: pharmacology cards (built from the drug catalog by tools/pharmacology/build-search.mjs).
 for(let i=5;i<=9;i++)for(const p of parts[i]?.items||[]){
  if(p.href!=='ui-tools/anatomy-3d/index.html'&&!/^(?:[a-z0-9][a-z0-9_-]*\.html)(?:[?#][\w%=&#.-]+)?$/i.test(p.href))continue;
  const exercise=p.kind==='practice'&&/^supplementary_practice[.]html[?]exercise=([a-z0-9-]+)$/.exec(p.href);
  if(exercise){
   results.push({kind:'practice',title:p.title,subtitle:p.subtitle,
    href:'theory.html?mode=exam&section=practice&type=mcq&exercise='+exercise[1],
    searchText:p.searchText,keywords:exercise[1]});
   continue;
  }
  results.push({kind:p.kind==='practice'?'practice':p.kind==='practical'?'practical':'page',title:p.title,subtitle:p.subtitle||'Ενότητα εφαρμογής',preview:p.preview||'',href:p.href,searchText:p.searchText||'',keywords:p.kind||''});
 }
 return results;
}
function newsEntries(news){
 const posts=Array.isArray(news)?news:news?.posts||[];
 return posts.filter(p=>p?.title&&typeof p.text==='string'&&p.text&&/^[a-z0-9][a-z0-9-]{2,79}$/.test(p.id||'')).map(p=>{
  const text=p.text.split('{source}').join(p.source?.name||'');
  return {kind:'news',title:p.title,subtitle:'Ενημέρωση · '+(p.topic||''),preview:text.slice(0,160),
   href:'index.html?post='+encodeURIComponent(p.id)+'#enimerosi',
   searchText:[text,p.detail?.value,p.detail?.label].join(' '),keywords:(p.topic||'')+' ενημερωση νεα'};
 });
}
const sources=[...FILES,'content/enimerosi/posts.json'];
const sections=['ΣΑΕΚ Α΄','ΣΑΕΚ Β΄','ΣΑΕΚ Γ΄','ΣΑΕΚ Δ΄','ΕΟΠΠΕΠ','Ενότητες','Ενότητες','Ενότητες','Ασκήσεις','Φάρμακα','Ενημέρωση'];
const loaded=new Map();
let notice='',loading=false;
function validSource(data,index){
 if(index===4)return Array.isArray(data)&&data.length>0&&data.every(q=>q?.id&&typeof q.question==='string'&&typeof q.answer==='string');
 if(index===FILES.length)return Array.isArray(data?.posts??data)&&newsEntries(data).length>0;
 const rows=data?.items;
 return Array.isArray(rows)&&rows.length>0&&(data.count==null||rows.length===data.count)&&
  rows.every(row=>typeof row?.href==='string'&&typeof (index<4?row.chapterTitle:row.title)==='string');
}
async function readSource(path,index){
 if(loaded.has(path))return;
 const data=await fetchJson(path,row=>validSource(row,index));
 if(index===FILES.length){
  const {reviewedSummary}=await loadNewsDisplay();
  loaded.set(path,(data.posts??data).map(reviewedSummary));
 }else loaded.set(path,data);
}
function collect(){
 const missing=sources.flatMap((path,i)=>loaded.has(path)?[]:[sections[i]]);
 notice=missing.length?'Λείπει υλικό από '+[...new Set(missing)].join(', ')+'.':'';
 if(!loaded.size){
  notice='Δεν φορτώθηκε το υλικό. Έλεγξε τη σύνδεσή σου.';
  return [];
 }
 const data=entries(FILES.map(path=>loaded.get(path)));
 return data.concat(newsEntries(loaded.get(sources.at(-1))));
}
function loadSearch(){
 if(!searchCache){
  loading=true;
  searchCache=Promise.allSettled(sources.map(readSource)).then(collect)
   .catch(error=>{searchCache=null;throw error}).finally(()=>{loading=false});
 }
 return searchCache;
}
function retryMissing(){
 if(!loading&&notice)searchCache=null;
}
window.addEventListener('online',retryMissing);
const weight={check:3,saek:4,eoppep:4,seminar:5,practical:3,practice:3,page:2,news:2};
// Abbreviations and spellings students use for the same thing (single words, matched like the query).
const SYNONYMS=[['gcs','glasgow','γλασκωβη'],['καρπα','cpr','αναζωογονηση'],['αεα','aed','απινιδωτης','απινιδωτη'],
 ['αδρεναλινη','επινεφρινη','adrenaline','epinephrine'],['ηκγ','ecg','ηλεκτροκαρδιογραφημα'],['stemi','εμφραγμα'],
 ['αεε','εγκεφαλικο','stroke'],['ταχυκαρδια','tachycardia'],['βραδυκαρδια','bradycardia'],['avpu','επιπεδο συνειδησης']];
let synonymIndex=null;
function alternatives(word){
 if(!synonymIndex){synonymIndex=new Map();for(const group of SYNONYMS){const g=group.map(normalize);for(const w of g)synonymIndex.set(w,g)}}
 return synonymIndex.get(word)||[word];
}
// R4-53: when nothing matches exactly, accept one small typo (two for long words) in a word of the title or keywords.
function distance(a,b,max){
 if(Math.abs(a.length-b.length)>max)return max+1;
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  const cur=[i];let low=cur[0];
  for(let j=1;j<=b.length;j++){const v=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));cur.push(v);if(v<low)low=v}
  if(low>max)return max+1;
  prev=cur;
 }
 return prev[b.length];
}
function fuzzyFind(words,data){
 const allow=w=>w.length>=7?2:w.length>=4?1:0;
 const out=[];
 for(const item of data){
  const tokens=(normalize(item.title)+' '+normalize(item.keywords)).split(/\s+/).filter(t=>t.length>=3);
  let total=0;
  const ok=words.every(w=>{
   const max=allow(w);
   if(!max)return tokens.some(t=>t.startsWith(w));
   let best=9;
   for(const t of tokens){
    best=Math.min(best,distance(w,t,max),distance(w,t.slice(0,w.length),max));
    if(best===0)break;
   }
   total+=best;return best<=max;
  });
  if(ok)out.push({item,score:(weight[item.kind]||0)*3-total*20});
 }
 out.sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title,'el'));
 return out.map(x=>x.item);
}
// Public entries are immutable after indexing. Avoid reprocessing every chapter on each key.
const searchFields=new WeakMap();
function fieldsFor(item){
 if(!searchFields.has(item)){
  const [t,sub,keys,body,prev]=[item.title,item.subtitle,item.keywords,item.searchText,item.preview].map(normalize);
  searchFields.set(item,{t,sub,keys,body,prev,full:[t,sub,keys,body,prev].join(' ')});
 }
 return searchFields.get(item);
}
// Keep one result per example. Never modify a shared index record or put a query in a lesson URL.
function exampleResult(item,needle,words,{t,prev,body}){
 if(!item.href?.includes('?review=example#')||t.includes(needle))return item;
 const matches=text=>words.reduce((count,w)=>count+Number(alternatives(w).some(a=>text.includes(a))),0);
 const first=matches(prev),second=matches(body);
 if(!first&&!second)return item;
 const later=body.includes(needle)!==prev.includes(needle)?body.includes(needle):second>first;
 return {...item,preview:later?item.searchText:item.preview,
  href:item.href.replace('?review=example#',later?'?review=example-2#':'?review=example-1#')};
}

function find(query,data){
 const needle=normalize(query);
 if(!needle)return [];
 const words=needle.split(/\s+/).filter(Boolean);
 if(!words.length)return [];
 const scored=[];
 for(const item of data){
  const {t,sub,keys,body,prev,full}=fieldsFor(item);
  if(!words.every(w=>alternatives(w).some(a=>full.includes(a))))continue;
  let score=weight[item.kind]||0;
  if(t===needle)score+=250;
  if(t.startsWith(needle))score+=145;
  if(keys.split(/\s+/).includes(needle))score+=110;
  for(const word of words.flatMap(alternatives)){
   if(t.includes(word))score+=52;
   if(keys.includes(word))score+=31;
   if(sub.includes(word))score+=20;
   if(prev.includes(word))score+=10;
   if(body.includes(word))score+=3;
  }
  scored.push({item:exampleResult(item,needle,words,{t,prev,body}),score});
 }
 if(!scored.length)return fuzzyFind(words,data).slice(0,30);
 scored.sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title,'el'));
 return scored.map(x=>x.item);
}
function pickDiverse(found,limit){
 const list=[],used=new Set(),bucket={};
 for(const entry of found){
  if(list.length>=limit)break;
  if((bucket[entry.kind]||0)>=4)continue;
  list.push(entry);used.add(entry);bucket[entry.kind]=(bucket[entry.kind]||0)+1;
 }
 for(const entry of found){if(list.length>=limit)break;if(!used.has(entry))list.push(entry)}
 return list;
}
window.EkabGlobalSearch={retryMissing,notice:()=>notice,async query(query,category='Όλα'){
 let found=find(query,await loadSearch());
 if(category==='Μαθήματα')found=found.filter(item=>item.kind==='saek');
 else if(category==='Ερωτήσεις')found=found.filter(item=>item.kind==='eoppep'||item.kind==='check');
 else if(category==='Σεμινάρια')found=found.filter(item=>item.kind==='seminar');
 else if(category==='Ενημέρωση')found=found.filter(item=>item.kind==='news');
 else if(category==='Φάρμακα')found=found.filter(item=>item.href.startsWith('farmaka.html'));
 else if(category==='Εργαλεία')found=found.filter(item=>['practice','practical'].includes(item.kind)||(item.kind==='page'&&!item.href.startsWith('farmaka.html')));
 return pickDiverse(found,30);
},
// Quick results in the top bar: a few per group, so one kind of result does not crowd out the rest.
async groups(query,per=3){
 const [data,terms]=await Promise.all([loadSearch(),loadGlossary().catch(()=>[])]);
 const found=find(query,data),drug=i=>String(i.href||'').startsWith('farmaka.html');
 const out=[['Μαθήματα',i=>['saek','seminar','practical'].includes(i.kind)],['Ερωτήσεις',i=>['eoppep','check','practice'].includes(i.kind)],
  ['Φάρμακα',drug],['Ενημέρωση',i=>i.kind==='news'],['Εργαλεία',i=>i.kind==='page'&&!drug(i)]]
  .map(([name,f])=>{const all=found.filter(f);return {name,total:all.length,items:all.slice(0,per),best:found.indexOf(all[0])}}).filter(g=>g.total)
  .sort((a,b)=>a.best-b.best); // the group holding the best match comes first
 // R4-53: dictionary entries too, after the rest (only close matches, so common words do not flood the list).
 try{const hits=findGlossary(query,terms).filter(h=>h.score>=110);
  if(hits.length)out.push({name:'Λεξικό',total:hits.length,items:hits.slice(0,per).map(h=>({kind:'lexicon',title:h.term.term,subtitle:h.term.en&&h.term.en!==h.term.term?h.term.en:'',lexicon:h.term.term})),best:found.length+1})}catch{}
 return out;
}};
window.dispatchEvent(new Event('ekab:global-search-ready'));
function mountV6Search(){
 const inputs=[...document.querySelectorAll('#globalSearch,.v6-global-search input')];
 for(const input of inputs){
  if(input.dataset.ekabInlineSearch==='ready')continue;
  const host=input.closest('.header-tools,.v6-global-topbar');if(!host)continue;
  input.dataset.ekabInlineSearch='ready';host.style.position='relative';
  const results=el('div','saek-global-results');results.hidden=true;results.setAttribute('aria-live','polite');host.append(results);
  let request=0,links=[];
  const render=()=>{
   const q=input.value.trim(),token=++request;results.replaceChildren();links=[];
   if(!q){results.hidden=true;return}
   results.append(el('p','saek-result-empty','Αναζήτηση…'));results.hidden=false;
   window.EkabGlobalSearch.query(q,'Όλα').then(found=>{
    if(token!==request||!input.isConnected)return;
    results.replaceChildren();
    if(notice)results.append(el('p','saek-result-empty',notice));
    if(!found.length){if(!notice)results.append(el('p','saek-result-empty','Δεν βρέθηκαν αποτελέσματα. Δοκίμασε άλλη λέξη.'))}
    else{
     results.append(el('p','saek-result-count',found.length+' αποτελέσματα · Διασωστική Σπουδή'));
     for(const item of found.slice(0,6)){const link=resultLink(item);results.append(link);links.push(link)}
    }
    results.hidden=false;
   }).catch(()=>{if(token===request){results.replaceChildren(el('p','saek-result-empty','Η αναζήτηση δεν φορτώθηκε. Έλεγξε τη σύνδεση.'));results.hidden=false}});
  };
  input.addEventListener('input',render);input.addEventListener('focus',()=>{if(input.value.trim())render()});
  input.addEventListener('keydown',event=>{
   if(event.key==='Enter'){event.preventDefault();render()}
   if(event.key==='Escape'){results.hidden=true;links=[]}
   if(event.key==='ArrowDown'&&links.length){event.preventDefault();links[0].focus()}
  });
  document.addEventListener('pointerdown',event=>{if(!host.contains(event.target)){results.hidden=true;links=[]}});
 }
}
window.addEventListener('ekab:global-search-mounted',mountV6Search);
mountV6Search();

function resultLink(item){
 const link=el('a','saek-result-item');
 link.href=item.href;
 const icon=['check','eoppep'].includes(item.kind)?'❓':item.kind==='saek'?'📚':item.kind==='practical'?'🚑':'🔎';
 link.append(el('strong',null,icon+' '+item.title));
 link.append(el('small',null,item.subtitle));
 if(item.preview)link.append(el('span','saek-result-preview',item.preview));
 return link;
}
// Where "← Πίσω" leads when the page was opened directly (no page of the app to go back to).
const PARENT_PAGE=file=>/^saek-course-\d+\.html$/.test(file)||/^(saek-exams|saek-images|eclass|pdf-library|apantiseis|piges)\.html$/.test(file)?'saek.html'
 :/^(theory|practical_exam|written_exam|supplementary_practice|exam_focus|study_map)\.html$/.test(file)?'eoppep.html'
 :/^(anatomia|fysiologia|diasostis|dimosia_ygeia|ektimisi|agglika)\.html$/.test(file)?({anatomia:'01',fysiologia:'02',diasostis:'03',dimosia_ygeia:'04',ektimisi:'05',agglika:'06'})[file.replace('.html','')].replace(/^/,'saek-course-')+'.html'
 :/^mentor-[a-z-]+\.html$/.test(file)?'paramedic.html'
 :'index.html';
function installSectionNav(){
 const nav=document.querySelector('header.top .nav');if(!nav||nav.classList.contains('ekab-breadcrumb'))return;
 const file=location.pathname.split('/').pop()||'index.html';
 if(file==='index.html'){nav.remove();return}
 const names={'theory.html':'Θεωρία ΕΟΠΠΕΠ','practical_exam.html':'Πρακτικό ΕΟΠΠΕΠ','saek.html':'Κατάρτιση ΣΑΕΚ','farmaka.html':'Φαρμακολογία','search.html':'Αποτελέσματα αναζήτησης'};
 const existing=nav.querySelector('a.active')?.textContent?.trim();
 const current=names[file]||(file.startsWith('saek-course-')?'Μάθημα ΣΑΕΚ':existing||'Εκπαιδευτικό υλικό');
 const home=el('a','ekab-home-back','← Πίσω');home.href=PARENT_PAGE(file);home.addEventListener('click',event=>{try{if(history.length>1&&document.referrer&&new URL(document.referrer).origin===location.origin){event.preventDefault();history.back()}}catch{}});
 nav.className='nav ekab-breadcrumb';nav.replaceChildren(home,el('span','ekab-section-name',current));
}
function installSearch(){
 const utility=document.querySelector('header.top .utility');
 if(!utility||document.getElementById('ekabGlobalSearch'))return;
 const wrap=el('div','ekab-search-box');
 const toggle=el('button','utility-button ekab-search-toggle');
 toggle.type='button';toggle.title='Αναζήτηση σε όλη την Διασωστική Σπουδή';
 toggle.setAttribute('aria-label','Άνοιγμα γενικής αναζήτησης');
 toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','ekabSearchPopover');
 toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.8 4.8"/></svg>';
 const popup=el('section','ekab-search-popover');
 popup.id='ekabSearchPopover';popup.hidden=true;popup.setAttribute('role','search');
 const bar=el('div','ekab-search-head');
 bar.append(el('strong',null,'Αναζήτηση Διασωστική Σπουδή'));
 const closeBtn=el('button','ekab-search-close','×');closeBtn.type='button';closeBtn.setAttribute('aria-label','Κλείσιμο αναζήτησης');bar.append(closeBtn);
 const hint=el('p','ekab-search-hint','Πλήρης αναζήτηση σε θεωρία ΕΟΠΠΕΠ, πρακτικό, μαθήματα ΣΑΕΚ και ασκήσεις.');
 const input=el('input','ekab-search-field');
 const filter=el('select','ekab-search-filter');filter.setAttribute('aria-label','Φίλτρο κατηγορίας αναζήτησης');
 for(const [value,label] of [['all','Όλες οι κατηγορίες'],['saek','Μαθήματα ΣΑΕΚ'],['check','Αυτοέλεγχος ΣΑΕΚ'],['eoppep','Ερωτήσεις ΕΟΠΠΕΠ'],['practice','Ασκήσεις'],['seminar','Σεμινάρια'],['practical','Πρακτικό μέρος'],['page','Ενότητες']]){const option=el('option',null,label);option.value=value;filter.append(option)}
 input.id='ekabGlobalSearch';input.type='search';input.autocomplete='off';input.placeholder='π.χ. ΚΑΡΠΑ, αεραγωγός, Glasgow…';
 input.setAttribute('aria-label','Αναζήτηση σε όλη την εφαρμογή');
 input.setAttribute('aria-controls','ekabGlobalResults');input.setAttribute('aria-expanded','false');
 const examples=el('div','ekab-search-examples');
 examples.append(el('span',null,'Δοκίμασε:'));
 for(const term of ['ΚΑΡΠΑ','αεραγωγός','Γλασκώβη']){
  const chip=el('button','ekab-search-chip',term);chip.type='button';
  chip.addEventListener('click',()=>{input.value=term;render();input.focus()});examples.append(chip);
 }
 const results=el('div','saek-global-results');
 results.id='ekabGlobalResults';results.hidden=true;results.setAttribute('aria-live','polite');
 const all=el('a','saek-show-all','Πλήρης αναζήτηση · Όλα τα αποτελέσματα');
 all.href='search.html';
 const glossaryAction=el('button','ekab-search-glossary','Ιατρικό λεξικό · Ελληνικά / Αγγλικά / Σύμβολα');
 glossaryAction.type='button';
 glossaryAction.setAttribute('aria-haspopup','dialog');
 glossaryAction.setAttribute('aria-controls','medicalGlossaryDialog');
 glossaryAction.addEventListener('click',()=>{close();window.EkabOpenMedicalGlossary?.()});
 popup.append(bar,hint,input,filter,examples,results,all,glossaryAction);wrap.append(toggle,popup);utility.prepend(wrap);
 let pending=0,links=[],selected=-1;
 const pageLink=q=>{const params=new URLSearchParams();if(q)params.set('q',q);if(filter.value!=='all')params.set('type',filter.value);all.href='search.html'+(params.size?'?'+params.toString():'')};
 const close=()=>{popup.hidden=true;toggle.setAttribute('aria-expanded','false');input.setAttribute('aria-expanded','false');results.hidden=true;links=[];selected=-1};
 const open=()=>{popup.hidden=false;toggle.setAttribute('aria-expanded','true');input.focus();if(input.value.trim())render()};
 toggle.addEventListener('click',()=>popup.hidden?open():close());
 closeBtn.addEventListener('click',()=>{close();toggle.focus()});
 function draw(found,q){
  results.replaceChildren();links=[];selected=-1;
  if(!q.trim()){results.hidden=true;input.setAttribute('aria-expanded','false');return}
  if(filter.value!=='all')found=found.filter(item=>item.kind===filter.value);
  if(notice)results.append(el('p','saek-result-empty',notice));
  if(!found.length){if(!notice)results.append(el('p','saek-result-empty','Δεν βρέθηκαν αποτελέσματα. Δοκίμασε άλλη λέξη ή αγγλικό όρο.'))}
  else{
   results.append(el('p','saek-result-count',found.length+' αποτελέσματα · Πρόβλεψη από τα μαθήματα'));
   for(const item of pickDiverse(found,6)){const link=resultLink(item);results.append(link);links.push(link)}
  }
  results.hidden=false;input.setAttribute('aria-expanded','true');
 }
 function render(){
  const q=input.value,token=++pending;pageLink(q.trim());
  if(!q.trim()){results.replaceChildren();results.hidden=true;input.setAttribute('aria-expanded','false');return}
  results.replaceChildren(el('p','saek-result-empty','Αναζήτηση…'));results.hidden=false;
  loadSearch().then(data=>{if(token===pending)draw(find(q,data),q)}).catch(()=>{if(token===pending){results.replaceChildren(el('p','saek-result-empty','Δεν φορτώθηκε η αναζήτηση. Έλεγξε τη σύνδεση ή ενημέρωσε την εφαρμογή.'));results.hidden=false}});
 }
 input.addEventListener('input',render);
 filter.addEventListener('change',()=>{pageLink(input.value.trim());render()});
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();close();toggle.focus()}
  if(e.key==='Enter'&&input.value.trim()){e.preventDefault();render()}
  if(e.key==='ArrowDown'&&links.length){e.preventDefault();links[0].focus()}
 });
 results.addEventListener('keydown',e=>{
  const idx=links.indexOf(document.activeElement);
  if(e.key==='Escape'){e.preventDefault();close();toggle.focus()}
  if(e.key==='ArrowDown'&&links.length){e.preventDefault();links[(idx+1)%links.length].focus()}
  if(e.key==='ArrowUp'&&links.length){e.preventDefault();links[(idx-1+links.length)%links.length].focus()}
 });
 document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))close()});
 if(location.pathname.endsWith('/search.html')){const params=new URLSearchParams(location.search),q=params.get('q');filter.value=params.get('type')||'all';if(q){input.value=q;pageLink(q)}}
}
function medNormal(value){return normalize(String(value??'').replace(/[₂]/g,'2').replace(/[₃]/g,'3').replace(/[₄]/g,'4').replace(/µ/g,'μ'))}
function findGlossary(q,terms,category){
 const query=medNormal(q),words=query.split(/\s+/).filter(Boolean);
 const shortSymbol=query.length<=2&&terms.some(t=>(t.symbols||[]).some(sym=>medNormal(sym)===query));
 return terms.map((t,id)=>{
  if(category&&t.category!==category)return null;
  const primary=[t.term,t.en].map(medNormal),secondary=[...(t.aliases||[]),...(t.symbols||[])].map(medNormal);
  const hay=[...primary,...secondary];
  if(shortSymbol&&!secondary.some(sym=>sym===query))return null;
  if(words.length&&!words.every(w=>hay.some(h=>h.includes(w))||(w.length>=4&&medNormal(t.definition).includes(w))))return null;
  let score=primary.some(x=>x===query)?180:secondary.some(x=>x===query)?160:primary.some(x=>x.startsWith(query))?125:secondary.some(x=>x.startsWith(query))?110:primary.some(x=>x.includes(query))?75:secondary.some(x=>x.includes(query))?55:0;
  if(!query)score=0;
  return {term:t,id,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.term.term.localeCompare(b.term.term,'el'));
}
function termSources(term,withImage){
 const links=el('div','compact-sources-body');
 function add(href,label){
  if(!/^https:\/\//.test(href||''))return;
  const link=el('a','medical-glossary-source',label);
  link.href=href;link.target='_blank';link.rel='noopener noreferrer';
  const row=el('p');row.append(link);links.append(row);
 }
 if(term.source){
  add(term.source,term.sourceType==='category'?'Σχετική θεματική βιβλιογραφία':'Επιστημονική πηγή');
  if(term.sourceSection)links.append(el('p',null,term.sourceSection));
  if(term.sourceVersion)links.append(el('p',null,term.sourceVersion));
 }
 if(withImage)add(term.image.page,(term.image.credit||'Πηγή εικόνας')+' · '+(term.image.license||'Άδεια εικόνας'));
 if(!links.childElementCount)return null;
 const panel=el('details','compact-sources');
 const summary=el('summary',null,'Πηγές και δικαιώματα');
 summary.setAttribute('aria-label','Πηγές και δικαιώματα για τον όρο «'+term.term+'»');
 panel.append(summary,links);
 return panel;
}
function installGlossary(){
 const util=document.querySelector('header.top .utility');if(document.getElementById('medicalGlossaryDialog'))return;
 // Apple palette for the dialog and the term popup (docs/design-rules.md); the pages without the old header get it too.
 for(const path of ['styles/glossary.css?v=3','styles/sources-ui.css?v=27.1.635']){
  if(document.querySelector('link[href*="'+path.split('?')[0]+'"]'))continue;
  const sheet=el('link');sheet.rel='stylesheet';sheet.href=new URL(path,ekabToolRoot).href;document.head.append(sheet);
 }
 const btn=el('button','utility-button glossary-open');btn.type='button';btn.id='medicalGlossaryOpen';
 btn.setAttribute('aria-label','Άνοιγμα ιατρικού λεξικού — αναζήτηση όρων');
 btn.setAttribute('aria-haspopup','dialog');
 btn.setAttribute('aria-controls','medicalGlossaryDialog');
 btn.title='Ιατρικό λεξικό — αναζήτηση όρων';
 // Decorative book-with-search icon. The full explanation lives inside the dialog.
 const svgNS='http://www.w3.org/2000/svg',svg=document.createElementNS(svgNS,'svg');
 svg.setAttribute('viewBox','0 0 28 28');svg.setAttribute('fill','none');
 svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.75');
 svg.setAttribute('stroke-linejoin','round');svg.setAttribute('stroke-linecap','round');
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const draw=(tag,attrs)=>{const node=document.createElementNS(svgNS,tag);for(const [key,val] of Object.entries(attrs))node.setAttribute(key,String(val));svg.append(node)};
 draw('path',{d:'M13.3 7.4C10.6 5.9 7.5 5.6 4 6v14c3.5-.4 6.6-.1 9.3 1.4V7.4Zm0 0C16 5.9 19.2 5.6 22.5 6v7.2'});
 draw('path',{d:'M13.3 7.4v14M5.7 9.1c2.2-.1 4 .1 5.6.9M5.7 12c2.2-.1 4 .1 5.6.9'});
 draw('circle',{cx:'20.7',cy:'18.6',r:'3.3'});
 draw('path',{d:'m23.1 21 2.8 2.8'});
 btn.append(svg);btn.hidden=true;btn.style.display='none';util?.append(btn);
 const dialog=el('dialog','medical-glossary-dialog');dialog.id='medicalGlossaryDialog';
 const inner=el('div','medical-glossary-inner'),head=el('div','medical-glossary-head');
 const heading=el('div');heading.append(el('h2',null,'Ιατρικό λεξικό'));
 const closeBtn=el('button','medical-glossary-close','Κλείσιμο');closeBtn.type='button';head.append(heading,closeBtn);
 const help=el('p','medical-glossary-help','Γράψε στα ελληνικά, στα αγγλικά ή με σύμβολο (SpO₂, ECG). Σε κάθε κείμενο της εφαρμογής, κράτα πατημένη μια λέξη (ή διπλό κλικ) για να δεις τι σημαίνει.');
 const search=el('input','medical-glossary-search');search.type='search';search.placeholder='π.χ. καρδιά, heart, SpO₂, ECG…';search.setAttribute('aria-label','Αναζήτηση στα ελληνικά, αγγλικά ή με σύμβολα');
 const choice=el('select','medical-glossary-select');choice.setAttribute('aria-label','Επιλογή ιατρικής κατηγορίας');
 const count=el('p','medical-glossary-count');count.setAttribute('role','status');count.setAttribute('aria-live','polite');
 const results=el('div','medical-glossary-results');
 const more=el('button','medical-glossary-more','Περισσότεροι όροι');more.type='button';more.hidden=true;
 const filters=el('details','medical-glossary-options');
 const options=el('summary',null,'Περισσότερα');
 const fields=el('div','medical-glossary-fields');
 filters.append(options,choice,help);
 fields.append(search,filters);
 inner.append(head,fields,count,results,more);dialog.append(inner);document.body.append(dialog);
 let terms=[],openId=null,limit=40,returnFocus=null,loading=false;
 const retry=el('button','medical-glossary-more','Δοκίμασε ξανά');
 retry.type='button';
 retry.addEventListener('click',()=>{search.focus();refreshGlossary()});
 function focusTerm(index){
  const button=results.querySelectorAll('.medical-glossary-term')[index];
  if(!button)return;
  button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 function render(){
  if(loading||!terms.length)return;
  options.textContent=choice.value?'Περισσότερα · '+choice.value:'Περισσότερα';
  const matched=findGlossary(search.value,terms,choice.value);results.replaceChildren();
  count.textContent=matched.length+' αποτελέσματα · '+terms.length+' λήμματα';
  if(!matched.length){results.append(el('p','medical-no-results','Δεν βρέθηκε όρος. Δοκίμασε συνώνυμο, αγγλική ονομασία ή σύμβολο.'));more.hidden=true;return}
  for(const {term:t,id} of matched.slice(0,limit)){
   const card=el('article','medical-glossary-entry');
   const toggle=el('button','medical-glossary-term');toggle.type='button';const expanded=id===openId;
   toggle.setAttribute('aria-expanded',String(expanded));
   toggle.setAttribute('aria-label',t.term+' — '+(expanded?'Απόκρυψη':'Προβολή')+' επεξήγησης');
   const titles=el('span','medical-glossary-titles');
   titles.append(el('strong',null,t.term),el('small',null,t.en||''));
   if(t.symbols?.length)titles.append(el('span','medical-glossary-symbols',t.symbols.join(' · ')));
   const arrow=el('span','medical-glossary-arrow',expanded?'⌄':'›');arrow.setAttribute('aria-hidden','true');
   toggle.append(titles,arrow);card.append(toggle);
   if(expanded){
    const detail=el('div','medical-glossary-detail');if(t.definition)detail.append(el('p','medical-glossary-definition',t.definition));
    if(t.category)detail.append(el('p','medical-glossary-category',t.category));
    if(t.aliases?.length)detail.append(el('p','medical-glossary-aliases','Συνώνυμα / σχετικοί όροι: '+t.aliases.join(' · ')));
    const withImage=t.image&&(/^(?:https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/|\.\/assets\/education\/[A-Za-z0-9._-]+\.svg$)/.test(t.image.url||''));
    if(withImage){
     const figure=el('figure','medical-glossary-figure'),img=el('img');img.src=t.image.url;img.alt=t.image.caption||('Ιατρική απεικόνιση: '+t.term);img.loading='lazy';img.decoding='async';
     img.addEventListener('error',()=>figure.replaceChildren(el('p','medical-glossary-help','Η εικόνα δεν είναι διαθέσιμη αυτή τη στιγμή.')));
     figure.append(img,el('figcaption',null,t.image.caption||'Εικόνα'));detail.append(figure);
    }
    const panel=termSources(t,withImage);
    if(panel)detail.append(panel);
    card.append(detail);
   }
   const position=results.childElementCount;
   toggle.addEventListener('click',()=>{
    openId=expanded?null:id;
    render();
    focusTerm(position);
   });
   results.append(card);
  }
  more.hidden=matched.length<=limit;
  more.textContent='Περισσότεροι όροι ('+Math.min(40,matched.length-limit)+')';
 }
 function open(value){
  returnFocus=document.activeElement;
  if(typeof dialog.showModal==='function'){if(!dialog.open)dialog.showModal()}else dialog.setAttribute('open','');
  filters.open=false;options.textContent='Περισσότερα';
  if(value)search.value=value;
  refreshGlossary();
  search.focus();
 }
 function refreshGlossary(){
  if(loading)return;
  loading=true;
  choice.disabled=true;
  more.hidden=true;
  count.textContent='Φόρτωση ιατρικών όρων…';
  results.replaceChildren();
  loadGlossary().then(items=>{
   if(!items.length){glossaryCache=null;throw Error('Empty glossary')}
   terms=items;
   choice.replaceChildren();const all=el('option',null,'Όλες οι ειδικότητες');all.value='';choice.append(all);
   for(const cat of [...new Set(items.map(x=>x.category||'Γενική ιατρική'))].sort((a,b)=>a.localeCompare(b,'el'))){const opt=el('option',null,cat);opt.value=cat;choice.append(opt)}
   loading=false;choice.disabled=false;
   limit=40;openId=null;render();
  }).catch(()=>{
   loading=false;terms=[];
   count.textContent='Το λεξικό δεν φορτώθηκε.';
   results.replaceChildren(retry);
  });
 }
 window.EkabOpenMedicalGlossary=open;
 document.getElementById('homeGlossaryOpen')?.addEventListener('click',()=>open());
 btn.addEventListener('click',()=>open());
 closeBtn.addEventListener('click',()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');if(returnFocus&&document.contains(returnFocus))returnFocus.focus()});
 dialog.addEventListener('click',e=>{if(e.target===dialog&&dialog.close)dialog.close()});
 // Native search inputs otherwise consume the first Escape to clear the query.
 search.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.isComposing)return;
  event.preventDefault();
  event.stopPropagation();
  closeBtn.click();
 });
 search.addEventListener('input',()=>{openId=null;limit=40;render()});
 choice.addEventListener('change',()=>{openId=null;limit=40;render()});
 more.addEventListener('click',()=>{const firstNew=limit;limit+=40;render();focusTerm(firstNew)});
 const incoming=new URLSearchParams(location.search).get('medicalTerm');if(incoming)open(incoming);
 // Εργαλεία › Ιατρικό λεξικό, and any link marked data-open-glossary.
 document.addEventListener('click',e=>{const a=e.target.closest?.('[data-open-glossary]');if(a){e.preventDefault();open()}});
 if(location.hash==='#lexicon')open();
 installTermPopup(open);
}
/* Select a word (long-press on a phone, double-click on a computer): if it is a dictionary term, a small card
   shows its meaning, with «Περισσότερα» opening the dictionary at that term. */
function installTermPopup(open){
 const pop=el('div','ekab-term-pop');pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Ιατρικός όρος');
 const title=el('strong'),en=el('small'),def=el('p'),more=el('button',null,'Περισσότερα');more.type='button';
 pop.append(title,en,def,more);document.body.append(pop);
 let timer,shown='';
 const hide=()=>{pop.hidden=true;shown=''};
 pop.addEventListener('ekab:dismiss',hide);
 const lookup=(text,terms)=>{
  const exact=findGlossary(text,terms,'').filter(x=>x.score>=110);
  if(exact.length)return exact.find(x=>x.term.definition)||exact[0];
  // Greek endings: «καρδιάς» finds «Καρδιά».
  const n=medNormal(text);if(n.length<6||/\s/.test(n))return null;
  const stem=n.slice(0,-2);
  return findGlossary(stem,terms,'').filter(x=>x.score>=110&&medNormal(x.term.term).length<=n.length+1).find(x=>x.term.definition)||null;
 };
 async function check(){
  const sel=getSelection(),text=String(sel||'').trim();
  if(!sel.rangeCount||text.length<2||text.length>40||text.split(/\s+/).length>3){if(!pop.contains(document.activeElement))hide();return}
  const node=sel.anchorNode?.nodeType===1?sel.anchorNode:sel.anchorNode?.parentElement;
  if(!node||node.closest('input,textarea,select,dialog,[contenteditable],.b-top,.ekab-term-pop'))return;
  let terms;try{terms=await loadGlossary()}catch{return}
  const hit=lookup(text,terms);if(!hit){hide();return}
  const t=hit.term;title.textContent=t.term;en.textContent=t.en&&t.en!==t.term?t.en:'';
  def.textContent=t.definition||'';def.hidden=!t.definition;
  more.onclick=()=>{hide();open(t.term)};
  const r=sel.getRangeAt(0).getBoundingClientRect();pop.hidden=false;shown=text;
  const w=pop.offsetWidth,h=pop.offsetHeight,vw=innerWidth,vh=innerHeight;
  const below=r.bottom+12+h<vh-72;
  pop.style.left=Math.max(8,Math.min(vw-w-8,r.left+r.width/2-w/2))+'px';
  pop.style.top=(below?r.bottom+12:Math.max(8,r.top-h-12))+'px';
 }
 document.addEventListener('selectionchange',()=>{clearTimeout(timer);timer=setTimeout(check,400)});
 document.addEventListener('scroll',()=>{if(shown)hide()},{passive:true,capture:true});
 document.addEventListener('pointerdown',e=>{if(!pop.contains(e.target))hide()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
}
function searchCategory(typeSelect,field,params,query){
 if(!typeSelect)return 'all';
 typeSelect.value=params.get('type')||'all';
 if(!typeSelect.value)typeSelect.value='all';
 const label=document.getElementById('searchSelection');
 function reflectChoice(){
  if(label)label.textContent=typeSelect.value==='all'?'':typeSelect.selectedOptions[0].textContent;
 }
 reflectChoice();
 typeSelect.addEventListener('change',()=>{
  reflectChoice();
  // Keep unsubmitted search terms local until the user presses Search.
  if(!query||field?.value!==query)return;
  const next=new URLSearchParams(location.search);
  if(typeSelect.value==='all')next.delete('type');else next.set('type',typeSelect.value);
  location.search=next.toString();
 });
 return typeSelect.value;
}
function showSearchPage(){
 const results=document.getElementById('globalSearchResultsPage');
 if(!results)return;
 const params=new URLSearchParams(location.search),query=params.get('q')||'';
 const field=document.getElementById('globalSearchPageInput');
 const kind=searchCategory(document.getElementById('globalSearchType'),field,params,query);
 const heading=document.getElementById('globalSearchQuery');
 if(heading)heading.textContent=query?'Αποτελέσματα για: '+query:'Αναζήτηση στη Διασωστική Σπουδή';
 if(field){field.value=query;if(!query)field.focus()}
 if(!query){results.replaceChildren(el('p',null,'Γράψε έναν όρο και πάτησε «Αναζήτηση».'));return}
 // Keep expansion and the selected hit on this history entry only.
 const saved=history.state?.searchReturn;
 const expanded=new Set(Array.isArray(saved?.groups)?saved.groups:[]);
 const navigation=performance.getEntriesByType('navigation')[0]?.type;
 let returning=['back_forward','reload'].includes(navigation)?saved?.hit:null;
 let captured=false;
 function remember(link){
  const section=link?.closest('.global-search-category');
  const hit=section?{group:section.dataset.group,index:Array.from(section.querySelectorAll('a')).indexOf(link),href:link.getAttribute('href'),top:link.getBoundingClientRect().top}:null;
  try{history.replaceState({...history.state,searchReturn:{groups:[...expanded],hit}},'')}catch{/* History may be unavailable. */}
 }
 function reveal(link){
  link.focus({preventScroll:true});
  link.scrollIntoView({block:'center',behavior:'instant'});
 }
 function capturePlace(){
  if(captured||!results.querySelector('.global-search-category'))return;
  const active=document.activeElement;
  if(active?.matches('a.saek-result-item')&&results.contains(active)){
   const rect=active.getBoundingClientRect();
   if(rect.bottom>60&&rect.top<innerHeight-65){remember(active);captured=true;return}
  }
  const box=results.getBoundingClientRect();
  const x=Math.max(0,Math.min(innerWidth-1,box.left+box.width/2));
  for(const fraction of [.5,.4,.6,.3,.7]){
   const link=document.elementFromPoint(x,innerHeight*fraction)?.closest('a.saek-result-item');
   if(link&&results.contains(link)){remember(link);captured=true;return}
  }
  remember(null);
  captured=true;
 }
 // A reload can snapshot history before pagehide. Record the settled list too.
 let scrollTimer;
 window.addEventListener('scroll',()=>{
  clearTimeout(scrollTimer);
  scrollTimer=setTimeout(()=>{
   if(captured||document.hidden||returning)return;
   capturePlace();
   captured=false;
  },150);
 },{passive:true});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)capturePlace();else captured=false;
 });
 window.addEventListener('pagehide',capturePlace);
 window.addEventListener('pageshow',()=>{captured=false});
 results.addEventListener('click',event=>{
  const link=event.target.closest('a.saek-result-item');
  if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  remember(link);
  captured=true;
 });
 function showGroup(group,title,matches){
  const section=el('section','global-search-category');
  section.dataset.group=group;
  section.append(el('h2',null,title+' ('+matches.length+')'));
  const visible=expanded.has(group)?matches:matches.slice(0,30);
  for(const item of visible)section.append(resultLink(item));
  if(visible.length<matches.length){
   const more=el('button','btn compact secondary','Εμφάνιση υπολοίπων ('+(matches.length-visible.length)+')');
   more.type='button';
   more.addEventListener('click',()=>{
    expanded.add(group);
    remember(null);
    const rest=matches.slice(visible.length).map(resultLink);
    more.replaceWith(...rest);
    reveal(rest[0]);
   });
   section.append(more);
  }
  results.append(section);
  if(returning?.group!==group)return;
  const links=Array.from(section.querySelectorAll('a'));
  const target=links[returning.index];
  const hit=target?.getAttribute('href')===returning.href?target:links.find(link=>link.getAttribute('href')===returning.href);
  if(!hit)return;
  const top=returning.top;
  const restore=()=>requestAnimationFrame(()=>{
   returning=null;
   if(!hit.isConnected||![document.body,hit].includes(document.activeElement))return;
   if(Number.isFinite(top)&&top>=65&&top+hit.offsetHeight<=innerHeight-65){
    hit.focus({preventScroll:true});
    scrollBy({top:hit.getBoundingClientRect().top-top,behavior:'instant'});
   }else reveal(hit);
   remember(hit);
  });
  if(document.readyState==='complete')restore();
  else window.addEventListener('pageshow',restore,{once:true});
 }
 function renderResults(){
 const withTerms=kind==='all'||kind==='lexicon';
 const terms=withTerms?loadGlossary().catch(()=>null):Promise.resolve([]);
 Promise.all([kind==='lexicon'?[]:loadSearch(),terms]).then(([data,dictionary])=>{
  const items=data.map(item=>String(item.href||'').startsWith('farmaka.html')?{...item,kind:'drug'}:item);
  const found=find(query,kind==='all'?items:items.filter(item=>item.kind===kind));
  if(dictionary?.length){
   for(const hit of findGlossary(query,dictionary).filter(h=>h.score>=110)){
    const term=hit.term;
    found.push({kind:'lexicon',title:term.term,subtitle:term.en&&term.en!==term.term?term.en:'Ιατρικό λεξικό',
     href:'tools.html?medicalTerm='+encodeURIComponent(term.term)});
   }
  }
  results.replaceChildren();
  const warning=[kind==='lexicon'?'':notice,withTerms&&!dictionary?.length?'Το Ιατρικό λεξικό δεν φορτώθηκε.':''].filter(Boolean).join(' ');
  const summary=el('p','global-search-summary',found.length+(found.length===1?' αποτέλεσμα':' αποτελέσματα')+' στο δημόσιο εκπαιδευτικό περιεχόμενο της εφαρμογής.');
  if(warning){
   const retry=el('button','btn compact secondary','Δοκίμασε ξανά');
   retry.type='button';
   retry.addEventListener('click',()=>{
    retry.disabled=true;retry.textContent='Αναζήτηση…';
    if(!dictionary?.length)glossaryCache=null;
    retryMissing();renderResults();
   });
   results.append(el('p',null,warning),retry);
  }
  if(!found.length&&warning)return;
  results.append(summary);
  if(!found.length){results.append(el('p','saek-result-empty','Δεν βρέθηκε αποτέλεσμα. Δοκίμασε διαφορετική λέξη ή όρο από τα μαθήματα.'));return}
  const kinds=[['eoppep','Ερωτήσεις ΕΟΠΠΕΠ'],['saek','Κατάρτιση ΣΑΕΚ'],['check','Αυτοέλεγχος ΣΑΕΚ'],['seminar','Σεμινάρια'],['practical','Πρακτικό ΕΟΠΠΕΠ'],['practice','Συμπληρωματικές ασκήσεις'],['drug','Φάρμακα'],['lexicon','Ιατρικό λεξικό'],['page','Ενότητες και εργαλεία'],['news','Ενημέρωση']];
  for(const [kind,title] of kinds){
   const matches=found.filter(x=>x.kind===kind);if(!matches.length)continue;
   showGroup(kind,title,matches);
  }
 }).catch(()=>results.replaceChildren(el('p','saek-result-empty','Δεν φορτώθηκε η αναζήτηση. Έλεγξε τη σύνδεσή σου.')));
 }
 results.replaceChildren(el('p',null,'Φόρτωση αποτελεσμάτων…'));
 renderResults();
}
function showExtraExercise(){
 if(!location.pathname.endsWith('supplementary_practice.html'))return;
 const id=new URLSearchParams(location.search).get('exercise');
 if(!id||!/^[a-z0-9-]{2,65}$/i.test(id))return;
 fetchJson('supplementary_exercises.json').then(items=>{
  const item=items.find(x=>x.id===id);if(!item)return;
  const main=document.querySelector('main');if(!main)return;
  const box=el('section','panel global-exercise-preview'),title=el('h2',null,'Αποτέλεσμα αναζήτησης · Συμπληρωματική άσκηση');
  box.append(title,el('p','eyebrow',item.category||''),el('h3',null,item.question));
  const opts=el('ol');for(const option of item.options||[]){opts.append(el('li',null,option))}
  box.append(opts,el('p','small muted','Εκπαιδευτική άσκηση · όχι αυτούσιο θέμα ΕΟΠΠΕΠ.'));
  const button=el('button','btn secondary compact','Εμφάνιση ενδεικτικής λύσης');button.type='button';
  const solution=el('p','global-exercise-answer');solution.hidden=true;
  solution.textContent=(item.options?.[item.answer]||'')+(item.explanation?' · '+item.explanation:'');
  button.addEventListener('click',()=>{solution.hidden=!solution.hidden});
  box.append(button,solution);main.insertBefore(box,main.firstChild);box.scrollIntoView({block:'start'});
 }).catch(()=>{});
}
function openCurrentChapterHash(){
 if(!/^saek-course-\d{2}\.html$/.test(location.pathname.split('/').pop()||''))return;
 const hash=location.hash;
 if(!/^#lesson-\d+$/.test(hash))return;
 const a=document.querySelector('.chapter-toc a[href="'+hash+'"]');
 if(a){a.click();document.querySelector(hash)?.scrollIntoView({block:'start'})}
}
// Short captions shown next to the header icons on wide screens (UX review #30); phones keep icons only.
const ICON_CAPTIONS={'Άνοιγμα γενικής αναζήτησης':'Αναζήτηση','Ενεργοποίηση σκοτεινού θέματος':'Θέμα','Ενεργοποίηση φωτεινού θέματος':'Θέμα','Επάγγελμα και Νομοθεσία':'Νομοθεσία','Επαφές και τηλέφωνα ΕΚΑΒ':'Επαφές','Ειδοποιήσεις':'Ειδοποιήσεις','Απόκρυψη αιωρούμενων σημειώσεων':'Σημειώσεις','Εμφάνιση αιωρούμενων σημειώσεων':'Σημειώσεις'};
function captionHeaderIcons(){for(const b of document.querySelectorAll('header.top .utility a, header.top .utility button')){const c=ICON_CAPTIONS[b.getAttribute('aria-label')||''];if(c&&!b.dataset.caption)b.dataset.caption=c}}
function init(){installSectionNav();installSearch();installGlossary();captionHeaderIcons();setTimeout(captionHeaderIcons,1500);showSearchPage();showExtraExercise();window.addEventListener('hashchange',openCurrentChapterHash)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
