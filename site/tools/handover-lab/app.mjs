import {labDraft,values,fill} from '../lab-draft.mjs?v=3';
import {handoverPoint} from '../../services/report/training-points.mjs';
import {trainingReader,requestedTraining,visitTraining,forgetTraining,fromNote} from '../training-reading.mjs?v=1';
const reader=trainingReader();
/**
 * Εργαστήριο Επικοινωνίας & Παράδοσης: διεπαφή. Όλη η αξιολόγηση γίνεται στο core.mjs.
 * Η «Νέα εξάσκηση» μηδενίζει το τρέχον σύνολο. Στο μάθημα επιστρέφει μόνο η σχετική εξάσκηση.
 */
import {TOPICS,CASES,ATMIST,CLOSED_LOOP,TRANSFER_STEPS,TRANSFER_FLAW,RECORD_FIELDS,getCase,getTopic,topicSources,
 gradeCapture,gradeReadback,gradeOrder,gradePrealert,gradeStructure,gradeRecord,gradeTransferFlaw,modelHandover,loadCases} from './core.mjs';

loadCases(await (await fetch(new URL('./cases.json',import.meta.url))).json());

const $=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
const params=new URLSearchParams(location.search);
const state={topic:getTopic(params.get('topic'))?.id||'capture',case:getCase(params.get('case'))?.id||CASES[0].id,right:0,total:0};
// Fixed starting orders, so the order exercises never begin already solved.
const START_ORDER={loop:[2,0,1],transfer:[3,0,4,1,2]};

const orders=new WeakMap(),checks=new WeakMap();
function point(key){return handoverPoint(state.case,state.topic,key)}
function caption(label){return getCase(state.case).title+' · '+getTopic(state.topic).title+' · '+label}
function attach(row,key,label){reader.attach(row,point(key),caption(label))}

// These are the published explanations. Do not copy a learner's verdict,
// input value or read-back into a note or reconstruct an attempt on return.
function reasonText(c,key){
 if(key==='model')return modelHandover(c.id);
 if(key==='hint')return c.dispatch.hint;
 if(key.startsWith('why-'))return c.statements.find(s=>s.id===key.slice(4)).why;
 if(state.topic==='capture')return c.capture.find(f=>f.why).why;
 if(state.topic==='record')return c.trend.why;
 return TRANSFER_FLAW.why;
}
function appendReason(host,key){
 const text=reasonText(getCase(state.case),key).replace(/ [(]ΣΑΕΚ (?:18|19)(?:, κεφ[.] 12)?[)]([.])$/u,'$1');
 const row=$(key==='model'?'pre':'span','hl-reason',text);
 host.append(row);
 attach(row,key,key==='model'?'Πρότυπη παράδοση':'Επεξήγηση');
}
function openPoint(){
 const target=requestedTraining();
 document.querySelector('.hl-review')?.remove();
 if(!target||target.topic!==state.topic||target.incident!==state.case)return;
 const node=document.querySelector('[data-study-point="'+target.id+'"]');
 if(!node&&target.explanation){
  const card=$('aside','hl-review');
  card.append($('strong','',target.key==='model'?'Πρότυπη παράδοση ATMIST':'Επεξήγηση'));
  appendReason(card,target.key);
  document.getElementById('hl-exercise').append(card);
 }
 if(target.key==='message'&&node?.hidden){
  node.hidden=false;
  node.nextElementSibling.textContent='Κρύψε το μήνυμα';
 }
 visitTraining(target);
}
function connectTopic(c,box){
 attach(document.getElementById('hl-title'),'title','Άσκηση');
 attach(box.querySelector(':scope > .vs-hint'),'prompt','Οδηγίες');
 box.querySelectorAll('.hl-narrative li').forEach((li,i)=>{
  const time=c.narrative[i].t;
  attach(li,'n'+time.replace(':',''),'Αφήγηση '+time);
 });
 if(state.topic==='dispatch')attach(box.querySelector('.hl-message'),'message','Μήνυμα Κέντρου');
 if(state.topic==='record')attach(box.querySelector('.hl-choices legend'),'trend','Μεταβολή');
 if(state.topic==='transfer'){
  attach(box.querySelector('h3'),'question','Κρίσιμο κενό');
  box.querySelectorAll('.hl-transcript li').forEach((li,i)=>attach(li,'line'+(i+1),'Φράση '+(i+1)));
 }
 box.querySelectorAll('.hl-fields label,.hl-checklist label').forEach((label,i)=>{
  const item=state.topic==='capture'?c.capture[i]:c.statements[i];
  reader.field(label,point(item.id),caption('Στοιχείο '+(i+1)));
 });
 box.querySelectorAll('.hl-reading').forEach((group,row)=>{
  group.querySelectorAll('label').forEach((label,i)=>{
   const field=RECORD_FIELDS[i];
   reader.field(label,point((row+1)+field.id),caption((row+1)+'η μέτρηση · '+field.label));
  });
 });
}

let replaying=false;
function score(result){
 if(replaying)return;
 state.right+=result.correct;state.total+=result.total;
 window.dispatchEvent(new CustomEvent('ekab:lab-progress',{detail:{tool:'mentor-handover.html',goal:state.topic,points:[result.correct,result.total],correct:state.right,total:state.total}}));
 document.getElementById('hl-score').textContent=`Σωστά σημεία: ${state.right} / ${state.total}`;
}
function verdict(box,result,extra=''){
 const p=$('p','hl-verdict '+(result.correct===result.total?'hl-ok':'hl-partial'),`Σωστά ${result.correct} από ${result.total}.${extra?' '+extra:''}`);
 p.setAttribute('role','status');box.append(p);
}
function mark(ok){return ok?'✓ ':'✗ '}

function narrativeList(c){
 const ol=$('ol','hl-narrative');ol.setAttribute('aria-label','Αφήγηση συνθετικού περιστατικού');
 for(const n of c.narrative){const li=$('li');li.append($('time','',n.t),document.createTextNode(' '+n.text));ol.append(li);}
 return ol;
}
function checkButton(label,onClick){const b=$('button','vs-primary hl-check',label);b.type='button';checks.set(b,onClick);b.addEventListener('click',()=>{
  // nothing filled in: ask for an answer first instead of giving the solution away
  const box=b.parentElement,fields=[...box.querySelectorAll('input:not([type=radio]):not([type=checkbox]),select,textarea')];
  const radios=[...box.querySelectorAll('input[type=radio],input[type=checkbox]')];
  const empty=(fields.length||radios.length)&&fields.every(f=>!String(f.value||'').trim())&&!radios.some(r=>r.checked);
  let note=box.querySelector(':scope>.hl-empty');
  if(empty){if(!note){note=$('p','hl-empty','Συμπλήρωσε πρώτα τουλάχιστον ένα στοιχείο και πάτησε ξανά «'+label+'».');note.setAttribute('role','status');b.after(note)}return}
  note?.remove();document.querySelector('.hl-review')?.remove();forgetTraining();onClick();});return b;}
function resultBox(){const d=$('div','hl-result');d.setAttribute('aria-live','polite');return d;}

/** Λίστα με κουμπιά ↑/↓ για ασκήσεις σειράς. Επιστρέφει συνάρτηση που δίνει την τρέχουσα σειρά. */
function orderList(items,start,label){
 const ol=$('ol','hl-order');ol.setAttribute('aria-label',label);
 const order=start.map(i=>items[i]);
 const labels=new Map(items.map(item=>{
  const labelNode=$('span','',item.text);
  attach(labelNode,item.id,'Βήμα · '+item.text);
  return [item.id,labelNode];
 }));
 const draw=()=>{
  ol.replaceChildren();
  order.forEach((it,i)=>{
   const li=$('li');li.dataset.id=it.id;li.append(labels.get(it.id));
   const up=$('button','hl-move','↑');up.type='button';up.disabled=i===0;up.setAttribute('aria-label','Μετακίνηση πάνω: '+it.text);
   const down=$('button','hl-move','↓');down.type='button';down.disabled=i===order.length-1;down.setAttribute('aria-label','Μετακίνηση κάτω: '+it.text);
   up.addEventListener('click',()=>{[order[i-1],order[i]]=[order[i],order[i-1]];draw();ol.querySelectorAll('li')[i-1]?.querySelector('.hl-move')?.focus();});
   down.addEventListener('click',()=>{[order[i+1],order[i]]=[order[i],order[i+1]];draw();ol.querySelectorAll('li')[i+1]?.querySelectorAll('.hl-move')[1]?.focus();});
   li.append(up,down);ol.append(li);
  });
 };
 draw();
 orders.set(ol,{read:()=>order.map(x=>x.id),restore(ids){
  if(!Array.isArray(ids)||ids.length!==items.length||new Set(ids).size!==items.length)return;
  const restored=ids.map(id=>items.find(x=>x.id===id));
  if(restored.every(Boolean)){order.splice(0,order.length,...restored);draw()}
 }});
 return {el:ol,ids:()=>order.map(x=>x.id)};
}
function choiceGroup(name,options,legend){
 const fs=$('fieldset','hl-choices');fs.append($('legend','',legend));
 options.forEach((o,i)=>{const l=$('label');const r=$('input');r.type='radio';r.name=name;r.value=String(i);l.append(r,document.createTextNode(' '+o));fs.append(l);});
 return {el:fs,value:()=>{const r=fs.querySelector('input:checked');return r?Number(r.value):-1;}};
}

const RENDER={
 capture(c,box){
  box.append($('p','vs-hint','Διάβασε την αφήγηση και συμπλήρωσε τα στοιχεία όπως θα τα κατέγραφες. Ώρες όπως 09:40 (ή 0940).'),narrativeList(c));
  const form=$('div','hl-fields');const inputs={};
  for(const f of c.capture){
   const l=$('label','',f.label);let input;
   if(f.kind==='choice'){input=$('select');input.append(new Option('— επίλεξε —',''));for(const o of f.options)input.append(new Option(o,o));}
   else{input=$('input');input.inputMode='numeric';input.placeholder=f.kind==='time'?'π.χ. 09:40':'';input.autocomplete='off';}
   input.dataset.field=f.id;inputs[f.id]=input;l.append(input);form.append(l);
  }
  const out=resultBox();
  box.append(form,checkButton('Έλεγχος',()=>{
   const r=gradeCapture(c.id,Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value])));
   out.replaceChildren();verdict(out,r);score(r);
   const ul=$('ul','hl-rows');for(const row of r.rows){
    const li=$('li',row.ok?'hl-ok':'hl-bad',mark(row.ok)+row.label+(row.ok?'':' → σωστό: '+row.expected));
    if(row.why)appendReason(li,'why');
    ul.append(li);
   }
   out.append(ul);
  }),out);
 },
 dispatch(c,box){
  box.append($('p','vs-hint','Το Κέντρο σού στέλνει ένα κρίσιμο μήνυμα. Διάβασέ το, κρύψ’ το και γράψε την επανάληψη (read-back) όπως θα την έλεγες στον ασύρματο.'));
  const msg=$('blockquote','hl-message',c.dispatch.message);msg.id='hl-dispatch-message';
  const toggle=$('button','vs-secondary','Κρύψε το μήνυμα');toggle.type='button';toggle.setAttribute('aria-controls',msg.id);
  toggle.addEventListener('click',()=>{msg.hidden=!msg.hidden;toggle.textContent=msg.hidden?'Δείξε ξανά το μήνυμα':'Κρύψε το μήνυμα';});
  const l=$('label','hl-wide','Η επανάληψή σου');const ta=$('textarea');ta.rows=3;ta.id='hl-readback';l.append(ta);
  const out=resultBox();
  box.append(msg,toggle,l,checkButton('Έλεγχος επανάληψης',()=>{
   const r=gradeReadback(c.id,ta.value);out.replaceChildren();verdict(out,r,r.complete?'Το Κέντρο μπορεί να επιβεβαιώσει.':'Το Κέντρο θα σε διόρθωνε.');score(r);
   if(r.missing.length){
    out.append($('p','hl-bad','Λείπουν ή είναι λάθος: '+r.missing.join(', ')+'.'));
    appendReason(out,'hint');
   }
  }),out);
  box.append($('h3','','Σειρά κλειστού κύκλου'));
  const loop=orderList(CLOSED_LOOP,START_ORDER.loop,'Βήματα κλειστού κύκλου σε σειρά');const out2=resultBox();
  box.append(loop.el,checkButton('Έλεγχος σειράς',()=>{
   const r=gradeOrder(CLOSED_LOOP.map(x=>x.id),loop.ids());out2.replaceChildren();verdict(out2,r,r.complete?'':'Πρώτα το μήνυμα, μετά η επανάληψη από τον αποδέκτη, τέλος η επιβεβαίωση ή διόρθωση.');score(r);
  }),out2);
 },
 prealert(c,box){
  box.append($('p','vs-hint','Ετοιμάζεις σύντομη προαναγγελία προς το ΤΕΠ. Επίλεξε μόνο όσα ανήκουν σε αυτήν.'),narrativeList(c));
  const fs=$('fieldset','hl-checklist');fs.append($('legend','','Τι θα πεις στην προαναγγελία;'));
  for(const s of c.statements){const l=$('label');const cb=$('input');cb.type='checkbox';cb.value=s.id;l.append(cb,document.createTextNode(' '+s.text));fs.append(l);}
  const out=resultBox();
  box.append(fs,checkButton('Έλεγχος προαναγγελίας',()=>{
   const r=gradePrealert(c.id,[...fs.querySelectorAll('input:checked')].map(i=>i.value));out.replaceChildren();verdict(out,r);score(r);
   const ul=$('ul','hl-rows');for(const row of r.rows.filter(x=>!x.ok)){
    const li=$('li','hl-bad',mark(false)+row.text+' — '+(row.should?'ανήκει στην προαναγγελία.':'δεν ανήκει.'));
    if(!row.should&&row.why)appendReason(li,'why-'+row.id);
    ul.append(li);
   }
   out.append(ul);
  }),out);
 },
 structure(c,box){
  box.append($('p','vs-hint','Βάλε κάθε πληροφορία στη θέση της στο ATMIST. Ό,τι είναι εικασία ή άσχετο μένει εκτός.'),narrativeList(c));
  const table=$('div','hl-fields hl-structure');const selects={};
  for(const s of c.statements){
   const l=$('label','',s.text);const sel=$('select');sel.append(new Option('— θέση —',''));
   for(const a of ATMIST)sel.append(new Option(a.label,a.id));selects[s.id]=sel;l.append(sel);table.append(l);
  }
  const out=resultBox();
  box.append(table,checkButton('Έλεγχος δομής',()=>{
   const r=gradeStructure(c.id,Object.fromEntries(Object.entries(selects).map(([k,s])=>[k,s.value])));out.replaceChildren();verdict(out,r);score(r);
   const label=id=>ATMIST.find(a=>a.id===id)?.label||'—';
   const ul=$('ul','hl-rows');for(const row of r.rows.filter(x=>!x.ok)){
    const li=$('li','hl-bad',mark(false)+row.text+' → '+label(row.expected));
    if(row.why)appendReason(li,'why-'+row.id);
    ul.append(li);
   }
   out.append(ul);
   const d=$('details','hl-model');d.append($('summary','','Πρότυπη παράδοση ATMIST για σύγκριση'));appendReason(d,'model');out.append(d);
  }),out);
 },
 record(c,box){
  box.append($('p','vs-hint','Μετάφερε τις δύο μετρήσεις της αφήγησης στο φύλλο καταγραφής και περιέγραψε αντικειμενικά τη μεταβολή.'),narrativeList(c));
  // The saved exercise depends on the order of the two sets of inputs.
  const wrap=$('div','hl-records');
  const cells=c.vitals.map((_,i)=>{
   const group=$('fieldset','hl-reading');
   const name=(i+1)+'η μέτρηση';
   group.append($('legend','',name));
   const row={};
   for(const f of RECORD_FIELDS){
    const label=$('label','',f.label);
    const input=$('input');
    input.autocomplete='off';
    input.setAttribute('aria-label',name+' · '+f.label);
    input.size=6;
    if(f.id==='avpu')input.dataset.draft='avpu';
    row[f.id]=input;
    label.append(input);
    group.append(label);
   }
   wrap.append(group);
   return row;
  });
  const trend=choiceGroup('hl-trend-'+c.id,c.trend.options,c.trend.question);const out=resultBox();
  box.append(wrap,trend.el,checkButton('Έλεγχος',()=>{
   const r=gradeRecord(c.id,cells.map(row=>Object.fromEntries(Object.entries(row).map(([k,i])=>[k,i.value]))),trend.value());
   out.replaceChildren();
   const total={correct:r.correct+(r.trendOk?1:0),total:r.total+1};verdict(out,total);score(total);
   cells.forEach((row,i)=>{for(const f of RECORD_FIELDS){const cell=r.cells.find(x=>x.row===i&&x.field===f.id);row[f.id].classList.toggle('hl-input-bad',!cell.ok);row[f.id].title=cell.ok?'':'Σωστό: '+cell.expected;}});
   const wrong=r.cells.filter(x=>!x.ok);
   if(wrong.length)out.append($('p','hl-bad','Διόρθωσε: '+wrong.map(x=>`${x.row+1}η ${RECORD_FIELDS.find(f=>f.id===x.field).label} = ${x.expected}`).join(' · ')));
   const result=$('p',r.trendOk?'hl-ok':'hl-bad',mark(r.trendOk));
   appendReason(result,'why');out.append(result);
  }),out);
 },
 transfer(c,box){
  box.append($('p','vs-hint','Βάλε σε σειρά τα βήματα της παράδοσης στο ΤΕΠ.'));
  const steps=orderList(TRANSFER_STEPS,START_ORDER.transfer,'Βήματα παράδοσης σε σειρά');const out=resultBox();
  box.append(steps.el,checkButton('Έλεγχος σειράς',()=>{
   const r=gradeOrder(TRANSFER_STEPS.map(x=>x.id),steps.ids());out.replaceChildren();verdict(out,r);score(r);
   if(!r.complete){const ol=$('ol','hl-rows');ol.append(...TRANSFER_STEPS.map(s=>$('li','',s.text)));out.append($('p','vs-hint','Σωστή σειρά:'),ol);}
  }),out);
  box.append($('h3','','Τι λείπει από αυτή την παράδοση;'));
  const ul=$('ul','hl-transcript');for(const line of TRANSFER_FLAW.transcript)ul.append($('li','',line));
  const flaw=choiceGroup('hl-flaw',TRANSFER_FLAW.options,'Επίλεξε το κρίσιμο κενό');const out2=resultBox();
  box.append(ul,flaw.el,checkButton('Έλεγχος',()=>{
   const r=gradeTransferFlaw(flaw.value());out2.replaceChildren();const s={correct:r.ok?1:0,total:1};verdict(out2,s);score(s);
   const result=$('p',r.ok?'hl-ok':'hl-bad',mark(r.ok));
   appendReason(result,'why');out2.append(result);
  }),out2);
 }
};

function render(){
 reader.reset();
 const target=requestedTraining();
 if(target&&(target.incident!==state.case||target.topic!==state.topic))forgetTraining();
 const topic=getTopic(state.topic),c=getCase(state.case),i=TOPICS.indexOf(topic);
 document.getElementById('hl-title').textContent=topic.title;
 document.getElementById('hl-eyebrow').textContent=`Υποενότητα ${i+1} · ${c.title}`;
 document.getElementById('hl-index').textContent=`${i+1} / ${TOPICS.length}`;
 document.getElementById('hl-goal').textContent=topic.goal;
 const box=document.getElementById('hl-exercise');box.replaceChildren();RENDER[topic.id](c,box);
 connectTopic(c,box);
 const list=document.getElementById('hl-source-list');list.replaceChildren();
 // Handbook pages (original.pdf) stay in the data as sources but are not shown to students.
 for(const s of topicSources(topic.id).filter(s=>!/^original\.pdf/.test(s.href||''))){const li=$('li');const a=$('a','',s.label);a.href=s.href;li.append(a);list.append(li);}
 const disclosure=list.closest('details');
 disclosure.open=false;
 disclosure.hidden=!list.children.length;
 for(const a of document.querySelectorAll('#hl-topic-nav button'))a.setAttribute('aria-current',a.dataset.topic===topic.id?'true':'false');
 const url=new URL(location.href);url.searchParams.set('topic',topic.id);url.searchParams.set('case',c.id);history.replaceState(history.state,'',url);
}

function resumeHandover(){
 const box=document.getElementById('hl-exercise');
 const lists=()=>Array.from(box.querySelectorAll('.hl-order'));
 const canReview=i=>i!==0||!box.querySelector('textarea');
 const buttons=()=>Array.from(box.querySelectorAll('.hl-check'));
 function snapshot(){
  const inputs=values(box);
  const reviewed=buttons().map((b,i)=>canReview(i)&&!inputs.includes(null)&&
   !!box.querySelectorAll('.hl-result')[i]?.querySelector('.hl-verdict'));
  return {inputs,reviewed,orders:lists().map(ol=>orders.get(ol).read()),right:state.right,total:state.total};
 }
 const session=labDraft('handover',snapshot,()=>{
  forgetTraining();state.right=state.total=0;render();
  document.getElementById('hl-score').textContent='Σωστά σημεία: 0 / 0';
 });
 const d=session.read(fromNote());
 if(d&&Number.isSafeInteger(d.right)&&Number.isSafeInteger(d.total)&&d.right>=0&&d.right<=d.total){
  fill(box,d.inputs);
  lists().forEach((ol,i)=>orders.get(ol).restore(d.orders?.[i]));
  state.right=d.right;state.total=d.total;
  document.getElementById('hl-score').textContent=`Σωστά σημεία: ${d.right} / ${d.total}`;
  replaying=true;
  try{buttons().forEach((b,i)=>{if(d.reviewed?.[i]===true&&canReview(i))checks.get(b)?.()})}
  finally{replaying=false}
 }
 function edit(event){
  const row=event.composedPath().find(n=>n.parentElement===box);
  const next=buttons().findIndex(button=>row&&(row.compareDocumentPosition(button)&Node.DOCUMENT_POSITION_FOLLOWING));
  box.querySelectorAll('.hl-result')[next]?.replaceChildren();
  session.save();
 }
 box.addEventListener('input',edit);
 document.addEventListener('click',event=>{if(event.target.matches('.hl-move'))edit(event);else session.save()});
 document.getElementById('hl-case').addEventListener('change',session.save);
}
function boot(){
 const nav=document.getElementById('hl-topic-nav');
 TOPICS.forEach((t,i)=>{const b=$('button','',`${i+1}. ${t.title}`);b.type='button';b.dataset.topic=t.id;b.addEventListener('click',()=>{state.topic=t.id;render();document.getElementById('hl-title').focus?.();});nav.append(b);});
 const sel=document.getElementById('hl-case');
 for(const c of CASES){
  const option=new Option(c.title.replace('Περιστατικό ','').replace(' (συνθετικό)',''),c.id);
  option.title=c.title;
  sel.append(option);
 }
 sel.value=state.case;
 sel.addEventListener('change',()=>{state.case=sel.value;render();});
 document.getElementById('hl-reset').addEventListener('click',()=>{forgetTraining();state.right=0;state.total=0;window.dispatchEvent(new CustomEvent('ekab:lab-progress',{detail:{tool:'mentor-handover.html',reset:true,correct:0,total:0}}));document.getElementById('hl-score').textContent='Σωστά σημεία: 0 / 0';render();});
 document.getElementById('hl-title').tabIndex=-1;
  const qrStatus=document.getElementById('hl-qr-status');
  const qrButton=document.getElementById('hl-live-qr');
  const showQrStatus=(text)=>{if(qrStatus){qrStatus.textContent=text;qrStatus.hidden=false;}};
  window.addEventListener('ekab:incident-qr',event=>{
    const detail=event.detail||{};
    const nextCase=getCase(detail.caseId),nextTopic=getTopic(detail.topicId);
    if(!nextCase||!nextTopic){showQrStatus('Το QR δεν αντιστοιχεί σε γνωστό εκπαιδευτικό περιστατικό.');return;}
    state.case=nextCase.id;state.topic=nextTopic.id;sel.value=state.case;render();
    showQrStatus(`Άνοιξε το συνθετικό περιστατικό «${nextCase.title}» · ${nextTopic.title}.`);
  },{once:false});
  qrButton?.addEventListener('click',async()=>{
    if(!window.EkabMobileExperience?.scanQr){showQrStatus('Η σάρωση κωδικού QR δεν είναι διαθέσιμη εδώ.');return;}
    showQrStatus('Στόχευσε το QR του εκπαιδευτικού περιστατικού. Δεν χρησιμοποιούνται πραγματικά δεδομένα ασθενών.');
    const opened=await window.EkabMobileExperience.scanQr();
    if(!opened)showQrStatus('Δεν άνοιξε η κάμερα. Έλεγξε την άδεια κάμερας και ξαναδοκίμασε.');
  });
 render();resumeHandover();openPoint();
 window.addEventListener('hashchange',openPoint);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
