import { quizPosition } from '../../services/report/quiz-positions.mjs';
import { onHold, selectedPhrase, paintPhrase } from './lesson-report.js?v=35';
import { watchNoteScope } from './note-return.mjs?v=3';
/* Small, user-triggered AI quiz surface for reviewed educational text. */
async function config(signal){
 if(!window.EkabAIConfig){
  const script=document.createElement('script');
  script.src='app/grading/ai-grading-config.js?v=27.1.82';
  await new Promise(resolve=>{
   const done=()=>{
    signal.removeEventListener('abort',done);
    script.remove();
    resolve();
   };
   script.onload=script.onerror=done;
   signal.addEventListener('abort',done,{once:true});
   document.head.append(script);
  });
 }
 return window.EkabAIConfig;
}
const jwt=async()=>{const {client}=await import('../../appwrite-client.js');const {Account}=await import('../../vendor/appwrite-29.1.0/account.js');return (await new Account(client).createJWT()).jwt;};
let dialog;
function close(){
 if (!dialog) return;
 dialog.close();
 dialog.remove();
 dialog = null;
}
if(typeof window!=='undefined')watchNoteScope(close);
function addQuestionReport(section, index, page, topic){
 const number=index+1;
 const pdf=page==='pdf-library.html';
 const position=quizPosition(page,'Q-'+(pdf?'pdf':topic)+'-'+number);
 const report={page,category:'generated'};
 if(position)report.question=position.id;
 const box=document.createElement('details');
 box.className='quiz-issue';
 const title=document.createElement('summary');
 title.textContent='Αναφορά λάθους';
 title.setAttribute('aria-label','Αναφορά λάθους στην ερώτηση '+(index+1));
 const hint=document.createElement('p');
 const where=pdf?'Βιβλιοθήκη PDF':'Πρωτόκολλα';
 const locationHint=position
  ? where+' · Ερώτηση '+number+' από 3 · '+position.step
  : where+' · Γενική αναφορά';
 hint.textContent=locationHint+'. '+(position&&!pdf?'Στέλνεται και το δημόσιο θέμα. ':'')+'Δεν στέλνονται το αρχείο, το κείμενο της ερώτησης ή η απάντησή σου.';
 const send=document.createElement('button');
 send.type='button';
 send.textContent='Αποστολή αναφοράς';
 const status=document.createElement('p');
 status.setAttribute('role','status');
 send.addEventListener('click',async()=>{
  send.disabled=true;
  status.textContent='Αποστολή…';
  try{
   const module=await import('../../services/report/report.mjs?v=16').catch(()=>null);
   if(!module){
    status.textContent='Δεν φορτώθηκε η αναφορά. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.';
    send.disabled=false;
    return;
   }
   if (!box.isConnected) return;
   await module.postReport(report);
   status.textContent='Η αναφορά στάλθηκε.';
  }catch(error){
   status.textContent=error.message||'Δεν επιβεβαιώθηκε η αποστολή.';
   send.disabled=false;
  }
 });
 box.append(title,hint,send,status);
 section.append(box);
 return box;
}

function answerOptions(question){
 const answers=document.createElement('div');
 answers.className='ekab-ai-options';
 const feedback=document.createElement('p');
 feedback.className='ekab-ai-answer';
 feedback.setAttribute('role','status');
 question.options.forEach((text,index)=>{
  const button=document.createElement('button');
  button.type='button';
  button.textContent=text;
  button.addEventListener('click',()=>{
   const right=index===question.correctIndex;
   const buttons=answers.querySelectorAll('button');
   for(const option of buttons)option.disabled=true;
   button.dataset.correct=String(right);
   button.textContent=(right?'✓ ':'✕ ')+text;
   const correct=question.options[question.correctIndex];
   const lead=right?'Σωστό. ':'Η προτεινόμενη απάντηση είναι «'+correct+'». ';
   feedback.textContent=lead+question.explanation;
   feedback.tabIndex=-1;
   feedback.focus({preventScroll:true});
   feedback.scrollIntoView({block:'nearest'});
  });
  answers.append(button);
 });
 return [answers,feedback];
}

// Each generated question owns one scratchpad. Never use a saved lesson ID or a sync key.
function scratchpad(section,heading,feedback,issue,signal){
 const note=document.createElement('details');
 note.className='quiz-scratch';
 const summary=document.createElement('summary');
 summary.textContent='Προσωρινή σημείωση';
 const label=document.createElement('label');
 label.textContent='Η σημείωση σβήνει όταν κλείσεις το κουίζ.';
 const field=document.createElement('textarea');
 field.rows=3;
 field.autocomplete='off';
 field.spellcheck=false;
 field.setAttribute('autocorrect','off');
 label.append(field);
 note.append(summary,label);
 section.insertBefore(note,issue);
 signal.addEventListener('abort',()=>{field.value='';},{once:true});
 function attach(target,caption){
  const button=document.createElement('button');
  button.type='button';
  button.className='quiz-highlight';
  button.textContent=caption;
  button.setAttribute('aria-pressed','false');
  function highlight(selection){
   const phrase=selection?.quote?selection:null;
   const active=!!phrase||button.getAttribute('aria-pressed')==='false';
   paintPhrase(target,phrase);
   target.classList.toggle('quiz-marked',active&&!phrase);
   button.setAttribute('aria-pressed',String(active));
   button.textContent=active?caption.replace('Επισήμανση','Καθαρισμός επισήμανσης'):caption;
  }
  button.addEventListener('click',()=>{
   highlight(button.getAttribute('aria-pressed')==='true'?null:selectedPhrase(target));
  });
  onHold(target,[
   ['Προσωρινή σημείωση',()=>{note.open=true;field.focus();}],
   ['Επισήμανση ή αφαίρεση',highlight],
   ['Αναφορά λάθους',()=>{issue.open=true;issue.querySelector('summary').focus();}]
  ],signal);
  target.after(button);
 }
 attach(heading,'Επισήμανση ερώτησης');
 attach(feedback,'Επισήμανση εξήγησης');
}

function showQuiz(panel,data,sourceType,topic,signal){
 const body=panel.querySelector('[data-quiz-body]');
 const sections=data.questions.map((question,index)=>{
  const section=document.createElement('section');
  section.className='ekab-ai-q';
  const heading=document.createElement('h3');
  heading.tabIndex=-1;
  heading.textContent=question.question;
  const count=document.createElement('p');
  count.className='quiz-count';
  count.textContent='Ερώτηση '+(index+1)+' από '+data.questions.length;
  heading.setAttribute('aria-label',count.textContent+'. '+question.question);
  const [answers,feedback]=answerOptions(question);
  section.append(count,heading,answers,feedback);
  const issue=addQuestionReport(section,index,sourceType==='pdf'?'pdf-library.html':'protocols.html',topic);
  scratchpad(section,heading,feedback,issue,signal);
  return section;
 });
 const controls=document.createElement('div');
 controls.className='quiz-steps';
 let current=0;
 function step(label,delta){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  button.addEventListener('click',()=>show(current+delta));
  controls.append(button);
  return button;
 }
 const previous=step('Πίσω',-1);
 const next=step('Επόμενη',1);
 controls.hidden=sections.length<2;
 body.replaceChildren(...sections,controls);
 function show(index){
  current=index;
  sections.forEach((section,i)=>{section.hidden=i!==current;});
  previous.disabled=current===0;
  next.disabled=current===sections.length-1;
  panel.scrollTop=0;
  const heading=sections[index].querySelector('h3');
  heading.focus({preventScroll:true});
  if(heading.getBoundingClientRect().bottom>panel.getBoundingClientRect().bottom){
   sections[index].scrollIntoView({block:'start'});
  }
 }
 show(0);
}
function reviewExcerpt(panel,text,start) {
 const section=panel.querySelector('[data-quiz-body]');
 const label=document.createElement('label');
 label.textContent='Έλεγξε το απόσπασμα πριν το στείλεις. Αφαίρεσε ονόματα, στοιχεία ασθενών και κάθε προσωπικό δεδομένο.';
 const excerpt=document.createElement('textarea');
 excerpt.rows=7;
 excerpt.maxLength=8000;
 excerpt.spellcheck=false;
 excerpt.autocomplete='off';
 excerpt.value=text.slice(0,8000);
 label.append(excerpt);
 const info=document.createElement('p');
 info.textContent='Η υπηρεσία τεχνητής νοημοσύνης θα λάβει το κείμενο που βλέπεις. Το αρχείο και το όνομά του μένουν στη συσκευή. Η δημιουργία ερωτήσεων μετρά στο όριο χρήσης σου.';
 const send=document.createElement('button');
 send.type='button';
 send.textContent='Αποστολή αποσπάσματος και δημιουργία ερωτήσεων';
 const status=panel.querySelector('[data-quiz-status]');
 const update=()=>{
   send.disabled=excerpt.readOnly||excerpt.value.trim().replace(/\s+/g,' ').length<80;
   status.textContent=send.disabled?'Χρειάζονται τουλάχιστον 80 χαρακτήρες.':'';
 };
 excerpt.addEventListener('input',update);
 section.append(label,info,send);
 update();
 send.addEventListener('click',()=>{
   if(send.disabled||!panel.open)return;
   send.disabled=true;
   const source=excerpt.value.trim();
   excerpt.readOnly=true;
   void start(source).finally(()=>{
    if(!panel.open||!excerpt.isConnected)return;
    excerpt.readOnly=false;
    send.disabled=false;
   });
 });
}

export function quizError(error){
 if(error?.code===401||error?.message==='login')return 'Συνδέσου για να δημιουργήσεις ερωτήσεις.';
 if(error?.message==='limit')return 'Έφτασες το όριο δημιουργίας ερωτήσεων.';
 if(error?.message==='offline')return 'Δεν έχεις σύνδεση. Όταν συνδεθείς, μπορείς να δοκιμάσεις ξανά.';
 if(error?.message==='timeout')return 'Η δημιουργία άργησε και σταμάτησε η αναμονή. Η προσπάθεια μπορεί να έχει μετρήσει στο όριό σου.';
 if(error?.message==='incomplete')return 'Οι ερωτήσεις ήταν ελλιπείς. Δεν εμφανίστηκε άσκηση. Η προσπάθεια μπορεί να έχει μετρήσει στο όριό σου.';
 return 'Οι ερωτήσεις δεν δημιουργήθηκαν. Δοκίμασε ξανά αργότερα.';
}

export function completeQuiz(data){
 const filled=value=>typeof value==='string'&&value.trim().length>0;
 return Array.isArray(data?.questions)&&data.questions.length===3&&data.questions.every(q=>
  filled(q?.question)&&filled(q.explanation)&&Array.isArray(q.options)&&q.options.length===4&&
  q.options.every(filled)&&new Set(q.options.map(x=>x.trim())).size===4&&
  Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<4);
}

async function requestQuiz(input,signal,panel){
 if(navigator.onLine===false)throw Error('offline');
 const cfg=await config(signal);
 if(!cfg?.workerUrl)throw Error('no-worker');
 if(signal.aborted||!panel.open)return;
 const token=await jwt();
 if(signal.aborted||!panel.open)return;
 const response=await fetch(cfg.workerUrl+'quiz/generate',{
  method:'POST',headers:{'Content-Type':'application/json','X-Appwrite-JWT':token},
  body:JSON.stringify(input),cache:'no-store',signal
 });
 if(response.status===401)throw Error('login');
 if([402,429].includes(response.status))throw Error('limit');
 if(!response.ok)throw Error('quiz-failed');
 const data=await response.json();
 if(!completeQuiz(data))throw Error('incomplete');
 return data;
}

// Bound config and sign-in too. A late sign-in must never send an expired excerpt.
export async function oneAttempt(operation,closed,timeout=45000){
 const controller=new AbortController();
 let stop;
 const ended=new Promise((_,reject)=>{
  stop=()=>{reject(Error(closed.aborted?'closed':'timeout'));controller.abort();};
 });
 if(closed.aborted)throw Error('closed');
 closed.addEventListener('abort',stop,{once:true});
 const timer=setTimeout(stop,timeout);
 try{return await Promise.race([ended,operation(controller.signal)]);}
 finally{clearTimeout(timer);closed.removeEventListener('abort',stop);}
}

async function generate(panel,input,signal,topic){
 const status=panel.querySelector('[data-quiz-status]');
 const body=panel.querySelector('[data-quiz-body]');
 status.textContent='Δημιουργία ερωτήσεων…';
 try{
  const data=await oneAttempt(attempt=>requestQuiz(input,attempt,panel),signal);
  if(!panel.open||signal.aborted)return;
  showQuiz(panel,data,input.sourceType,topic,signal);
  status.textContent='';
 }catch(error){
  if(!panel.open||signal.aborted)return;
  status.textContent=quizError(error);
  if(input.sourceType==='pdf'||['login','limit'].includes(error?.message)||error?.code===401)return;
  const retry=document.createElement('button');
  retry.type='button';
  retry.textContent='Δοκίμασε ξανά';
  retry.addEventListener('click',()=>{
   if(!panel.open||!retry.isConnected)return;
   retry.remove();
   void generate(panel,input,signal,topic);
  },{once:true});
  body.replaceChildren(retry);
 }
}

export async function openAiQuiz({title,text,sourceType='protocol',topic}){
 close();
 const panel=document.createElement('dialog');
 dialog=panel;
 const controller=new AbortController();
 panel.className='ekab-ai-quiz';
 panel.setAttribute('aria-labelledby','quiz-dialog-title');
 panel.innerHTML='<form method="dialog"><header><h2 id="quiz-dialog-title"></h2><button aria-label="Κλείσιμο">Κλείσιμο</button></header><p>Ερωτήσεις επανάληψης με τεχνητή νοημοσύνη. Μπορεί να υπάρχουν λάθη. Το υλικό προορίζεται μόνο για μελέτη.</p><p role="status" data-quiz-status></p><div data-quiz-body></div></form>';
 const heading=sourceType==='pdf'?'Επανάληψη από PDF':String(title||'Επανάληψη');
 panel.querySelector('h2').textContent=heading;
 panel.addEventListener('close',()=>{
  controller.abort();
  panel.remove();
  if(dialog===panel)dialog=null;
 },{once:true});
 panel.addEventListener('cancel',event=>{
  const current=panel.querySelector('.ekab-ai-q:not([hidden])');
  const note=current?.querySelector('.quiz-scratch[open]');
  if(event.defaultPrevented||!event.cancelable||!note||current.querySelector('.quiz-issue[open]'))return;
  event.preventDefault();
  note.open=false;
  note.querySelector('summary').focus();
 });
 window.addEventListener('pagehide',close,{signal:controller.signal});
 document.body.append(panel);
 panel.showModal();
 const start=source=>generate(panel,{title:heading,text:source,sourceType},controller.signal,topic);
 if(sourceType==='pdf')reviewExcerpt(panel,text,start);
 else await start(text);
}
