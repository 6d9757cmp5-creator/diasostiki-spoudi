import {beginTopic, reading, field, connectReading, requested} from './reading.mjs?v=1';
/**
 * Εργαστήρια δεξιοτήτων: διεπαφή. Η σελίδα δηλώνει ποιο εργαστήριο φορτώνει με <body data-lab="...">.
 * Όλη η αξιολόγηση γίνεται στο core.mjs· η πρόοδος αποθηκεύεται τοπικά όταν επιτρέπεται.
 */
import {loadLab,grade,CHEST_POINTS,displayOrder} from './core.mjs';
import {parseWav,spectrogram,drawSound,clippedFraction,SATURATED} from './sound.mjs';

const base=new URL('./',import.meta.url);
const LAB=loadLab(await fetch(new URL(`labs/${document.body.dataset.lab}.json`,base)).then(r=>r.json()));
const mediaUrl=f=>new URL('media/'+f,base).href;

const $=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
const getTopic=id=>LAB.topics.find(t=>t.id===id);
const state={topic:getTopic(new URLSearchParams(location.search).get('topic'))?.id||LAB.topics[0].id,right:0,total:0};
const mark=ok=>ok?'✓ ':'✗ ';

const custom=new WeakMap(),checks=new WeakMap();
const draftKey='ekab.skills.draft.v1.'+document.body.dataset.lab;
let replaying=false,reviewOnly=false;
function context(){try{return localStorage.getItem('ekab.gs.context.v1')}catch{return null}}
let owner=context();
function fields(sec){return Array.from(sec.querySelectorAll('select,input'));}
function choice(input){
 if(input.tagName==='SELECT')return input.selectedIndex;
 if(input.type==='radio')return input.checked;
 return /^\d{0,6}([.,]\d{0,4})?$/.test(input.value)?input.value:'';
}
function snapshot(sec){
 const values=fields(sec).map(choice);
 return {id:sec.dataset.exercise,type:sec.dataset.type,values,extra:custom.get(sec)?.read(),checked:!!sec.querySelector('.sl-verdict')};
}
function saveDraft(){
 if(reviewOnly||replaying||owner!==context())return;
 const sections=Array.from(document.querySelectorAll('#sl-exercise > .sl-ex'));
 const active=sections.find(sec=>!sec.hidden);
 if(!active)return;
 const draft={owner,at:Date.now(),topic:state.topic,current:active.dataset.exercise,
  right:state.right,total:state.total,items:sections.map(snapshot)};
 try{sessionStorage.setItem(draftKey,JSON.stringify(draft))}catch{/* Optional tab storage. */}
}
function readDraft(){
 if(!['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type))return;
 try{
  const d=JSON.parse(sessionStorage.getItem(draftKey)),age=Date.now()-d.at;
  if(!(age>=0&&age<43200000)||d.topic!==state.topic||d.owner!==owner)return;
  if(![d.right,d.total].every(Number.isSafeInteger)||d.right<0||d.total<d.right)return;
  const exercises=getTopic(state.topic).exercises;
  if(!Array.isArray(d.items)||d.items.length!==exercises.length||!exercises.some(e=>e.id===d.current))return;
  if(d.items.every((x,i)=>x.id===exercises[i].id&&x.type===exercises[i].type&&Array.isArray(x.values)))return d;
 }catch{/* Ignore stale or missing attempts. */}
}
function restoreField(input,value){
 if(input.tagName==='SELECT'){
  if(Number.isInteger(value)&&value>=0&&value<input.options.length)input.selectedIndex=value;
 }else if(input.type==='radio')input.checked=value===true;
 else if(typeof value==='string'&&/^\d{0,6}([.,]\d{0,4})?$/.test(value))input.value=value;
}
function resumeSkills(){
 const box=document.getElementById('sl-exercise'),draft=readDraft();
 // An incoming review must not replace another unfinished attempt in this tab.
 reviewOnly=!!requested()&&!draft;
 if(draft){
  replaying=true;
  try{
   state.right=draft.right;state.total=draft.total;
   document.getElementById('sl-score').textContent=`Σωστά σημεία: ${state.right} / ${state.total}`;
   box.querySelectorAll('section.sl-ex').forEach((sec,i)=>{
    const item=draft.items[i];
    fields(sec).forEach((input,k)=>restoreField(input,item.values[k]));
    custom.get(sec)?.restore(item.extra);
    if(item.checked===true)checks.get(sec.querySelector('.sl-check'))?.();
   });
   box.dataset.resumeExercise=draft.current;
   window.EkabLabGuide?.show(draft.current);
  }finally{replaying=false;}
 }
 function edited(event){
  const sec=event.composedPath().find(n=>n.matches?.('.sl-ex'));
  if(!sec)return;
  reviewOnly=false;
  sec.querySelector('.sl-result')?.replaceChildren();
  sec.querySelectorAll('.sl-input-bad').forEach(n=>n.classList.remove('sl-input-bad'));
  saveDraft();
 }
 box.addEventListener('input',edited);
 box.addEventListener('click',event=>{
  if(event.target.closest('.sl-check,.sl-locate-item'))reviewOnly=false;
  if(event.target.matches('.sl-move,.sl-point'))edited(event);
  else saveDraft();
 });
 new MutationObserver(saveDraft).observe(box,{subtree:true,attributes:true,attributeFilter:['hidden'],childList:true});
 window.addEventListener('pagehide',saveDraft);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)saveDraft()});
 function resetDraft(){
  owner=context();
  try{sessionStorage.removeItem(draftKey)}catch{/* Optional tab storage. */}
  state.right=0;state.total=0;
  document.getElementById('sl-score').textContent='Σωστά σημεία: 0 / 0';
  render();
 }
 window.addEventListener('ekab:study-context',resetDraft);
 window.addEventListener('storage',e=>{if(e.key==='ekab.gs.context.v1'||e.key==='ekab.sync.owner.v1'||e.key===null)resetDraft()});
}

function reportSession(result){
 window.dispatchEvent(new CustomEvent('ekab:lab-progress',{detail:{tool:location.pathname.split('/').pop(),goal:state.topic,points:result&&[result.correct,result.total],reset:!result,correct:state.right,total:state.total}}));
}
function score(r){
 state.right+=r.correct;state.total+=r.total;reportSession(r);
 document.getElementById('sl-score').textContent=`Σωστά σημεία: ${state.right} / ${state.total}`;
}
function checkButton(label,onClick){const b=$('button','vs-primary sl-check',label);b.type='button';checks.set(b,onClick);b.addEventListener('click',onClick);return b;}
function resultBox(){const d=$('div','sl-result');d.setAttribute('aria-live','polite');return d;}
/** Βαθμολογεί μόνο αν δόθηκε έστω μία απάντηση· αλλιώς δείχνει μια σύντομη οδηγία χωρίς βαθμό. */
function check(box,e,answers){
 const vals=Array.isArray(answers)?answers:Object.values(answers);
 if(e.type!=='order'&&!vals.some(v=>v!==null&&v!==undefined&&String(v).trim()!=='')){
  box.replaceChildren($('p','sl-empty','Απάντησε πρώτα τουλάχιστον σε ένα σημείο και πάτησε ξανά «Έλεγχος».'));return null;
 }
 return grade(e,answers);
}
/** Δείχνει «Σωστά x από y», τη γραμμή κάθε στοιχείου με αιτιολόγηση και τη γενική εξήγηση της άσκησης. */
function showResult(box,e,r,labelOf){
 box.replaceChildren();
 if(!replaying){
 score(r);
 (window.__ekabLearnQ||=[]).push({e:'lab_check',p:{lab_id:(location.pathname.split('/').pop()+'#'+e.id).slice(0,90),score:r.total?Math.round(100*r.correct/r.total):0}});
 // Each check is remembered on this device (ekab.labs.v1): the guide opens first what is weakest or not done.
 try{const k='ekab.labs.v1',all=JSON.parse(localStorage.getItem(k)||'{}');const id=location.pathname.split('/').pop()+'#'+e.id,o=all[id]||{n:0,best:0};all[id]={n:o.n+1,last:r.total?r.correct/r.total:0,best:Math.max(o.best,r.total?r.correct/r.total:0),at:Date.now()};localStorage.setItem(k,JSON.stringify(all));window.dispatchEvent(new Event('ekab:labs'))}catch(_){}
 }
 const v=$('p','sl-verdict '+(r.correct===r.total?'sl-ok':r.correct?'sl-partial':'sl-bad'),`Σωστά ${r.correct} από ${r.total}.`);v.setAttribute('role','status');box.append(v);
 const ul=$('ul','sl-rows');
 r.rows.forEach((row,i)=>{
  const li=$('li',row.ok?'sl-ok':'sl-bad',mark(row.ok)+labelOf(row,i)+(row.ok?'':' → σωστό: '+row.expected));
  if(row.why){
   const why=reading(e,'why'+(i+1),row.why);
   why.classList.add('sl-why');
   li.append(why);
  }
  ul.append(li);
 });
 box.append(ul);
 if(e.why){
  const summary=$('p','sl-explain');
  summary.append(reading(e,'why0',e.why));
  box.append(summary);
 }
}

/** lazy=false for the large image an exercise starts with: it loads at once, so the page below it does not move later. */
function picture(file,alt,lazy=true){
 const f=$('figure','sl-figure');const img=$('img');img.src=mediaUrl(file);img.alt=alt;img.loading=lazy?'lazy':'eager';img.decoding='async';
 f.append(img);return f;
}

/** Ήχος: κυματομορφή και φασματογράφημα από το ίδιο το αρχείο, δείκτης θέσης κατά την αναπαραγωγή, κλικ για μετάβαση. */
let soundVisit;
function soundView(file,label){
 const {signal}=soundVisit.controller;
 const soundCache=soundVisit.cache;
 const f=$('figure','sl-sound');
 // Σταθερή αναλογία από την αρχή: όταν φορτώσει το γράφημα η σελίδα δεν μετακινείται (Safari).
 const canvas=$('canvas');canvas.width=1000;canvas.height=320;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',`Κυματομορφή (πάνω) και φασματογράφημα (κάτω) του αποσπάσματος «${label}»`);
 // Η αναπαραγωγή ζητά το αρχείο αφού το κατεβάσει το γράφημα, ώστε να το δώσει η cache του browser
 // (ένα κατέβασμα). Όχι blob URL: το Safari/WebKit δεν παίζει WAV από blob.
 const audio=$('audio');audio.controls=true;audio.preload='metadata';audio.dataset.file=file;audio.setAttribute('aria-label','Αναπαραγωγή: '+label);
 const info=$('p','sl-sound-info','Φόρτωση γραφήματος…');
 f.append(canvas,audio,info);
 let data=null,raf=0;
 const draw=()=>{if(!data||signal.aborted)return;const w=Math.max(200,Math.round(canvas.clientWidth*(devicePixelRatio||1)));if(canvas.width!==w){canvas.width=w;canvas.height=Math.round(w*0.32);}drawSound(canvas,data.sound,data.spec,audio.paused&&!audio.currentTime?-1:audio.currentTime);};
 const tick=()=>{draw();if(!signal.aborted&&!audio.paused)raf=requestAnimationFrame(tick);};
 audio.addEventListener('play',()=>{cancelAnimationFrame(raf);tick();});
 audio.addEventListener('pause',draw);audio.addEventListener('seeked',draw);
 canvas.addEventListener('click',ev=>{if(!data)return;const r=canvas.getBoundingClientRect();audio.currentTime=(ev.clientX-r.left)/r.width*data.sound.samples.length/data.sound.rate;draw();});
 const load=async()=>{
  if(signal.aborted)return;
  if(!soundCache.has(file))soundCache.set(file,fetch(mediaUrl(file),{signal}).then(r=>r.arrayBuffer()).then(b=>{const sound=parseWav(b);return {sound,spec:spectrogram(sound.samples,sound.rate,{maxHz:1500})};}));
  data=await soundCache.get(file);
  if(signal.aborted)return;
  if(!audio.src)audio.src=mediaUrl(file);
  const sec=data.sound.samples.length/data.sound.rate,clip=clippedFraction(data.sound.samples);
  // Πάνω από 0,1 % επίπεδων κορυφών η ηχογράφηση θεωρείται κορεσμένη (οι καθαρές έχουν σχεδόν μηδέν).
  info.textContent=`${Math.round(sec)} δευτ. · κορεσμός: ${clip>=SATURATED?'ΝΑΙ ('+(clip*100).toFixed(1).replace('.',',')+' % των δειγμάτων)':'όχι'}`;
  info.dataset.clipped=String(clip);draw();
 };
 const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();load().catch(()=>{if(signal.aborted)return;audio.src=mediaUrl(file);info.textContent='Το γράφημα δεν φορτώθηκε· ο ήχος παίζει κανονικά.';});}},{rootMargin:'200px'});
 io.observe(f);
 addEventListener('resize',draw,{signal});
 signal.addEventListener('abort',()=>{
  io.disconnect();
  cancelAnimationFrame(raf);
  data=null;
  if(audio.hasAttribute('src')){
   audio.pause();
   audio.removeAttribute('src');
   audio.load();
  }
 },{once:true});
 return f;
}
function mediaBlock(file,alt,label){return file.endsWith('.wav')?soundView(file,label):picture(file,alt);}

function selectOf(options,placeholder,label){
 const s=$('select');s.append(new Option(placeholder,''));for(const o of options)s.append(new Option(o,o));
 if(label)s.setAttribute('aria-label',label);return s;
}

/** Λίστα με κουμπιά ↑/↓ για ασκήσεις σειράς. */
function orderList(exercise){
 const {steps,start,prompt:label}=exercise;
 const ol=$('ol','sl-order');ol.setAttribute('aria-label',label);const order=start.map(i=>steps[i]);let moved=false;
 const lines=new Map(steps.map(it=>{
  const li=$('li');li.dataset.id=it.id;li.append(reading(exercise,it.id,it.text));
  return [it.id,li];
 }));
 const draw=()=>{
  ol.replaceChildren();
  order.forEach((it,i)=>{
   const li=lines.get(it.id);
   li.querySelectorAll('.sl-move').forEach(button=>button.remove());
   for(const [d,sym,txt] of [[-1,'↑','πάνω'],[1,'↓','κάτω']]){
    const b=$('button','sl-move',sym);b.type='button';b.disabled=i+d<0||i+d>=order.length;b.setAttribute('aria-label',`Μετακίνηση ${txt}: ${it.text}`);
    b.addEventListener('click',()=>{[order[i+d],order[i]]=[order[i],order[i+d]];moved=true;draw();ol.children[i+d]?.querySelectorAll('.sl-move')[d<0?0:1]?.focus();});
    li.append(b);
   }
   ol.append(li);
  });
 };
 draw();return {el:ol,restore(saved){
  if(!Array.isArray(saved)||saved.length!==order.length||new Set(saved).size!==order.length)return;
  const sorted=saved.map(id=>steps.find(step=>step.id===id));
  if(!sorted.every(Boolean))return;
  order.splice(0,order.length,...sorted);moved=true;draw();
 },ids:()=>order.map(x=>x.id),moved:()=>moved};
}

/** Σχηματικός θώρακας (όχι ανατομική εικόνα): περίγραμμα, κλείδες, στέρνο, πλευρές ή σπονδυλική στήλη και ωμοπλάτες. */
function chestSvg(view){
 const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 300');svg.setAttribute('aria-hidden','true');
 const add=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n;};
 add('path',{d:'M125 4 L125 36 M175 4 L175 36',class:'sl-chest-line'});
 add('path',{d:'M60 42 Q150 26 240 42 L262 74 Q274 170 254 292 L46 292 Q26 170 38 74 Z',class:'sl-chest-body'});
 if(view==='front'){
  add('path',{d:'M150 50 Q110 40 66 50 M150 50 Q190 40 234 50',class:'sl-chest-bone'});
  for(let k=1;k<=7;k++){const y=50+28*k;add('path',{d:`M140 ${y} Q100 ${y+4} 58 ${y+22} M160 ${y} Q200 ${y+4} 242 ${y+22}`,class:'sl-chest-rib'});}
  add('rect',{x:140,y:48,width:20,height:178,rx:6,class:'sl-chest-bone'});
  add('path',{d:'M95 52 L95 284 M205 52 L205 284',class:'sl-chest-guide'});
 }else{
  add('path',{d:'M150 30 L150 290',class:'sl-chest-bone'});
  for(let k=0;k<12;k++)add('rect',{x:144,y:40+k*21,width:12,height:12,rx:3,class:'sl-chest-bone'});
  add('path',{d:'M62 74 L114 82 L94 184 Z M238 74 L186 82 L206 184 Z',class:'sl-chest-bone'});
 }
 const [l,r]=view==='front'?['Δεξιά ασθενούς','Αριστερά ασθενούς']:['Αριστερά ασθενούς','Δεξιά ασθενούς'];
 add('text',{x:8,y:22,class:'sl-chest-text'}).textContent=l;add('text',{x:292,y:22,'text-anchor':'end',class:'sl-chest-text'}).textContent=r;
 return svg;
}

const RENDER={
 label(e,box){
  const fig=picture(e.image,e.alt,false);fig.classList.add('sl-labelled');
  const holder=fig.querySelector('img');const wrap=$('div','sl-marker-wrap');holder.replaceWith(wrap);wrap.append(holder);
  for(const m of e.markers||[]){const s=$('span','sl-marker',String(m.n));s.style.left=m.x*100+'%';s.style.top=m.y*100+'%';s.setAttribute('aria-hidden','true');wrap.append(s);}
  const list=$('div','sl-fields');const sels={};
  const shuffled=displayOrder(e.id,e.options.length).map(i=>e.options[i]);
  for(const n of Object.keys(e.answers)){const s=selectOf(shuffled,'— επίλεξε —');s.dataset.key=n;sels[n]=s;list.append(field(e,Number(n),`Αριθμός ${n}`,s));}
  const out=resultBox();
  box.append(fig,list,checkButton('Έλεγχος',()=>{
   const r=check(out,e,Object.fromEntries(Object.entries(sels).map(([k,s])=>[k,s.value])));if(!r)return;
   showResult(out,e,r,row=>`Αριθμός ${row.key}: ${sels[row.key].value||'—'}`);
  }),out);
 },
 identify(e,box){
  const grid=$('div','sl-cards'+(e.items.every(it=>it.media&&!it.media.endsWith('.wav'))?' sl-pics':''));const sels=[];
  e.items.forEach((it,i)=>{
   const card=$('div','sl-card');const label=`Απόσπασμα ${i+1}`;
   const title=reading(e,i+1,it.media?.endsWith('.wav')?label:`Εικόνα ${i+1}`);
   title.classList.add('sl-card-title');card.append(title);
   if(it.media)card.append(mediaBlock(it.media,it.alt,label));else card.append($('p','sl-card-text',it.text));
   const s=selectOf(e.options,'— επίλεξε —',`Απάντηση για ${it.media?.endsWith('.wav')?label:'εικόνα '+(i+1)}`);s.dataset.item=String(i);sels.push(s);card.append(s);grid.append(card);
  });
  const out=resultBox();
  box.append(grid,checkButton('Έλεγχος',()=>{
   const r=check(out,e,sels.map(s=>s.value));if(!r)return;
   sels.forEach((s,i)=>s.classList.toggle('sl-input-bad',!r.rows[i].ok));
   showResult(out,e,r,(row,i)=>`${e.items[i].media?.endsWith('.wav')?'Απόσπασμα':'Εικόνα'} ${i+1}: ${sels[i].value||'—'}`);
  }),out);
 },
 truefalse(e,box){
  const ol=$('ol','sl-statements');const groups=[];
  e.items.forEach((it,i)=>{
   const li=$('li');const fs=$('fieldset','sl-tf');
   const legend=$('legend');
   const row=reading(e,i+1,`${i+1}. ${it.text}`);
   const sentence=row.querySelector('[data-study-point]') || row;
   sentence.id='sl-statement-'+e.id+'-'+i;
   fs.setAttribute('aria-labelledby',sentence.id);
   legend.append(row);fs.append(legend);
   for(const [v,t] of [['true','Σωστό'],['false','Λάθος']]){const l=$('label');const r=$('input');r.type='radio';r.name=`${e.id}-${i}`;r.value=v;l.append(r,' '+t);fs.append(l);}
   groups.push(fs);li.append(fs);ol.append(li);
  });
  const out=resultBox();
  box.append(ol,checkButton('Έλεγχος',()=>{
   const r=check(out,e,groups.map(g=>{const c=g.querySelector('input:checked');return c?c.value==='true':null;}));if(!r)return;
   showResult(out,e,r,(row,i)=>e.items[i].text);
  }),out);
 },
 order(e,box){
  const list=orderList(e);
  custom.set(box,{read:()=>list.moved()?list.ids():null,restore:list.restore});const out=resultBox();
  box.append(list.el,checkButton('Έλεγχος',()=>{
   if(!list.moved()){out.replaceChildren($('p','sl-empty','Βάλε πρώτα τα βήματα σε σειρά με τα ↑ και ↓ και πάτησε ξανά «Έλεγχος».'));return;}
   const r=check(out,e,list.ids());if(!r)return;
   showResult(out,e,r,(row,i)=>`Θέση ${i+1}: ${e.steps.find(s=>s.id===list.ids()[i]).text}`);
  }),out);
 },
 classify(e,box){
  const list=$('div','sl-fields sl-classify');const sels=[];const order=displayOrder(e.id,e.items.length);
  order.map(i=>[e.items[i],i]).forEach(([it,i])=>{const s=$('select');s.append(new Option('— κατηγορία —',''));for(const c of e.categories)s.append(new Option(c.label,c.id));s.dataset.item=String(i);sels[i]=s;list.append(field(e,i+1,it.text,s));});
  const out=resultBox();
  box.append(list,checkButton('Έλεγχος',()=>{
   const r=check(out,e,sels.map(s=>s.value));if(!r)return;sels.forEach((s,i)=>s.classList.toggle('sl-input-bad',!r.rows[i].ok));
   showResult(out,e,r,(row,i)=>e.items[i].text);
  }),out);
 },
 numbers(e,box){
  if(e.media)box.append(soundView(e.media,'μέτρηση'));
  const list=$('div','sl-fields');const inputs={};
  for(const [index,f] of e.fields.entries()){const i=$('input');i.inputMode='numeric';i.autocomplete='off';i.dataset.field=f.id;inputs[f.id]=i;list.append(field(e,index+1,f.label,i));}
  const out=resultBox();
  box.append(list,checkButton('Έλεγχος',()=>{
   const r=check(out,e,Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value])));if(!r)return;
   showResult(out,e,r,row=>`${e.fields.find(f=>f.id===row.key).label}: ${inputs[row.key].value||'—'}`);
  }),out);
 },
 locate(e,box){
  // Αρίθμηση κατά θέση (πάνω→κάτω, αριστερά→δεξιά), ώστε η σειρά των ερωτήσεων να μη φανερώνει την απάντηση.
  const points=[...CHEST_POINTS[e.map]].sort((a,b)=>a.y-b.y||a.x-b.x);const answers=e.items.map(()=>null);let current=0;
  const map=$('div','sl-chest');map.append(chestSvg(e.map));
  const keys=$('div','sl-point-keys');
  const markers=[];
  const btns=points.map((p,i)=>{
   const number=String(i+1);
   const b=$('button','sl-point',number);
   b.type='button';
   b.dataset.point=p.id;
   b.id='sl-point-'+e.id+'-'+number;
   b.setAttribute('aria-label','Σημείο '+number);
   const marker=$('label','sl-marker',number);
   marker.htmlFor=b.id;
   marker.style.left=p.x/300*100+'%';
   marker.style.top=p.y/300*100+'%';
   markers.push(marker);
   map.append(marker);
   keys.append(b);
   return b;
  });
  const ol=$('ol','sl-locate');
  const locations=e.items.map((it,i)=>{
   const li=$('li');
   const line=reading(e,i+1,it.text,'button');
   const button=line.querySelector(':scope > button');
   button.className='sl-locate-item';button.type='button';
   button.addEventListener('click',()=>{current=i;draw();});
   const value=$('span');button.append(value);
   li.append(line);ol.append(li);
   return {button,value};
  });
  const draw=()=>{
   locations.forEach(({button,value},i)=>{
    value.textContent=answers[i]?': σημείο '+(points.findIndex(p=>p.id===answers[i])+1):': —';
    button.setAttribute('aria-pressed',String(i===current));
   });
   btns.forEach((b,index)=>{
    const used=answers.includes(b.dataset.point);
    b.classList.toggle('sl-point-used',used);
    markers[index].classList.toggle('sl-point-used',used);
    b.setAttribute('aria-label','Σημείο '+b.textContent+(used?', χρησιμοποιήθηκε':''));
   });
  };
  btns.forEach(b=>b.addEventListener('click',()=>{answers[current]=b.dataset.point;current=Math.min(e.items.length-1,current+1);draw();}));
  custom.set(box,{read:()=>({answers,current}),restore(saved){
   if(!Array.isArray(saved?.answers)||saved.answers.length!==answers.length)return;
   if(!saved.answers.every(id=>id===null||points.some(p=>p.id===id)))return;
   answers.splice(0,answers.length,...saved.answers);
   if(Number.isInteger(saved.current)&&saved.current>=0&&saved.current<answers.length)current=saved.current;
   draw();
  }});
  draw();
  const out=resultBox();
  box.append($('p','vs-hint','Διάλεξε μια γραμμή της λίστας (η ενεργή είναι τονισμένη) και πάτησε τον αριθμό πάνω ή κάτω από το σχήμα.'),map,keys,ol,checkButton('Έλεγχος',()=>{
   const r=check(out,e,answers);if(!r)return;showResult(out,e,r,(row,i)=>e.items[i].text);
  }),out);
 }
};

// Reference keys match the original feedback rows even if the prompts are shuffled.
function appendReferences(list,topic){
 topic.exercises.forEach((exercise,i)=>{
  const groups=new Map();
  for(const [key,source] of Object.entries(exercise.references||{})){
   if(!groups.has(source))groups.set(source,[]);
   groups.get(source).push(key);
  }
  for(const [source,points] of groups){
   const items=points.filter(k=>k!=='0');
   const labels=points.includes('0')?['γενική επεξήγηση']:[];
   if(items.length)labels.push((items.length===1?'σημείο ':'σημεία ')+items.join(', '));
   const label='Άσκηση '+(i+1)+' · '+labels.join(', ')+' — ';
   list.append($('li','sl-reference',label+source));
  }
 });
}

function render(){
 const topic=getTopic(state.topic),i=LAB.topics.indexOf(topic);
 document.getElementById('sl-title').textContent=topic.title;
 document.getElementById('sl-eyebrow').textContent=`Υποενότητα ${i+1}`;
 document.getElementById('sl-index').textContent=`${i+1} / ${LAB.topics.length}`;
 // A replaced topic must not keep drawing old graphs or playing its audio.
 soundVisit?.controller.abort();
 soundVisit={controller:new AbortController(),cache:new Map()};
 beginTopic(topic);
 document.getElementById('sl-goal').replaceChildren(reading(topic.exercises[0],'goal',topic.goal));
 const box=document.getElementById('sl-exercise');box.replaceChildren();
 topic.exercises.forEach(e=>{
  const sec=$('section','sl-ex');sec.dataset.exercise=e.id;sec.dataset.type=e.type;
  sec.append(reading(e,null,e.prompt,'h3'));
  RENDER[e.type](e,sec);
  box.append(sec);
 });
 const list=document.getElementById('sl-source-list');
 list.closest('details').open=false;
 list.replaceChildren();
 // Handbook pages (original.pdf) stay in the data as sources but are not shown to students.
 for(const s of topic.sources.filter(s=>!/^original\.pdf/.test(s.href||''))){const li=$('li');const a=$('a','',s.label);a.href=s.href;if(/^https?:/.test(s.href)){a.rel='noopener';a.target='_blank';}li.append(a);list.append(li);}
 appendReferences(list,topic);
 list.hidden=!list.children.length;
 for(const b of document.querySelectorAll('#sl-topic-nav button'))b.setAttribute('aria-current',b.dataset.topic===topic.id?'true':'false');
 const url=new URL(location.href);url.searchParams.set('topic',topic.id);history.replaceState(null,'',url);
}

/** Ο κοινός σκελετός των τριών σελίδων· κάθε HTML κρατά μόνο τα δικά του (τίτλο, εισαγωγή, σημείωμα ασφάλειας). */
function shell(){
 const root=document.getElementById('sl-app');
 const disclosure=document.querySelector('footer.vs-sources details');
 const body=$('div','compact-sources-body');
 const list=$('ul');
 list.id='sl-source-list';
 body.append($('p','','Οι απαντήσεις στηρίζονται στα παρακάτω κεφάλαια ΣΑΕΚ και στα ανοιχτά συγγράμματα που αναφέρονται.'),list,disclosure.querySelector('a'));
 disclosure.append(body);
 root.innerHTML=`<aside class="vs-aside" aria-labelledby="sl-topics-heading">
  <h2 id="sl-topics-heading">Υποενότητες</h2><nav id="sl-topic-nav" aria-label="Υποενότητες εργαστηρίου"></nav>
  <div class="vs-session"><strong>Προσωρινή πρόοδος εξάσκησης</strong><p id="sl-score" aria-live="polite">Σωστά σημεία: 0 / 0</p>
   <p>Η πρόοδος κρατιέται στη συσκευή και δεν αλλάζει τους βαθμούς ΣΑΕΚ ή ΕΟΠΠΕΠ.</p><button id="sl-reset" type="button">Νέα εξάσκηση</button></div>
 </aside>
 <div class="vs-content">
  <section class="vs-panel" aria-labelledby="sl-title">
   <div class="vs-panel-heading"><div><p class="vs-eyebrow" id="sl-eyebrow">Υποενότητα</p><h2 id="sl-title"></h2></div><span id="sl-index" class="vs-index"></span></div>
   <p id="sl-goal" class="vs-hint"></p><div id="sl-exercise"></div>
  </section>
 </div>`;
}

function boot(){
 shell();
 const nav=document.getElementById('sl-topic-nav');
 LAB.topics.forEach((t,i)=>{const b=$('button','',`${i+1}. ${t.title}`);b.type='button';b.dataset.topic=t.id;b.addEventListener('click',()=>{state.topic=t.id;render();document.getElementById('sl-title').focus();});nav.append(b);});
 document.getElementById('sl-reset').addEventListener('click',()=>{reviewOnly=false;state.right=0;state.total=0;reportSession();document.getElementById('sl-score').textContent='Σωστά σημεία: 0 / 0';render();});
 document.getElementById('sl-title').tabIndex=-1;
 render();
 resumeSkills();
 connectReading();
 document.body.dataset.ready='1';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
