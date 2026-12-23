/* Small, user-triggered AI quiz surface for reviewed educational text. */
const config=async()=>{
 if(!window.EkabAIConfig){const s=document.createElement('script');s.src='app/grading/ai-grading-config.js?v=27.1.82';document.head.append(s);await new Promise(resolve=>{s.onload=resolve;s.onerror=resolve});}
 return window.EkabAIConfig;
};
const jwt=async()=>{const {client}=await import('../../appwrite-client.js');const {Account}=await import('../../vendor/appwrite-29.1.0/account.js');return (await new Account(client).createJWT()).jwt;};
let dialog;
function close(){
 if (!dialog) return;
 dialog.close();
 dialog.remove();
 dialog = null;
}
function addQuestionReport(section, index, page){
 const box=document.createElement('details');
 box.className='quiz-issue';
 const title=document.createElement('summary');
 title.textContent='Αναφορά λάθους';
 title.setAttribute('aria-label','Αναφορά λάθους στην ερώτηση '+(index+1));
 const hint=document.createElement('p');
 hint.textContent='Η ερώτηση δημιουργήθηκε για αυτή τη δοκιμή. Μπορείς να την παραλείψεις. Η αναφορά περιλαμβάνει μόνο τη σελίδα και την κατηγορία «Ερώτηση τεχνητής νοημοσύνης». Δεν στέλνει κείμενο, αρχείο ή απάντηση.';
 const send=document.createElement('button');
 send.type='button';
 send.textContent='Αποστολή γενικής αναφοράς';
 const status=document.createElement('p');
 status.setAttribute('role','status');
 send.addEventListener('click',async()=>{
  send.disabled=true;
  status.textContent='Αποστολή…';
  try{
   const {postReport}=await import('../../services/report/report.mjs?v=9');
   if (!box.isConnected) return;
   await postReport({page,category:'generated'});
   status.textContent='Η γενική αναφορά στάλθηκε.';
  }catch(error){
   status.textContent=error.message||'Δεν επιβεβαιώθηκε η αποστολή.';
   send.disabled=false;
  }
 });
 box.append(title,hint,send,status);
 section.append(box);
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

function showQuiz(panel,data,sourceType){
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
  section.append(count,heading,...answerOptions(question));
  addQuestionReport(section,index,sourceType==='pdf'?'pdf-library.html':'protocols.html');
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

function quizError(error){
 if(error.code===401||error.message==='login')return 'Συνδέσου για να δημιουργήσεις ερωτήσεις.';
 if(error.message==='limit')return 'Έφτασες το όριο δημιουργίας ερωτήσεων.';
 return 'Οι ερωτήσεις δεν δημιουργήθηκαν. Δοκίμασε ξανά αργότερα.';
}

async function generate(panel,input,signal){
 const status=panel.querySelector('[data-quiz-status]');
 status.textContent='Δημιουργία ερωτήσεων…';
 try{
  const cfg=await config();
  if(!cfg?.workerUrl)throw Error('no-worker');
  if(!panel.open)return;
  const token=await jwt();
  if(!panel.open)return;
  const response=await fetch(cfg.workerUrl+'quiz/generate',{
   method:'POST',headers:{'Content-Type':'application/json','X-Appwrite-JWT':token},
   body:JSON.stringify(input),cache:'no-store',signal
  });
  if(response.status===401)throw Error('login');
  if([402,429].includes(response.status))throw Error('limit');
  if(!response.ok)throw Error('quiz-failed');
  const data=await response.json();
  if(!panel.open)return;
  if(!Array.isArray(data?.questions)||!data.questions.length)throw Error('empty');
  showQuiz(panel,data,input.sourceType);
  status.textContent='';
 }catch(error){
  if(panel.open)status.textContent=quizError(error);
 }
}

export async function openAiQuiz({title,text,sourceType='protocol'}){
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
 document.body.append(panel);
 panel.showModal();
 const start=source=>generate(panel,{title:heading,text:source,sourceType},controller.signal);
 if(sourceType==='pdf')reviewExcerpt(panel,text,start);
 else await start(text);
}
