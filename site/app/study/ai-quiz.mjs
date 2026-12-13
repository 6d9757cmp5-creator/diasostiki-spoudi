/* Small, user-triggered AI quiz surface for reviewed educational text. */
const config=async()=>{
 if(!window.EkabAIConfig){const s=document.createElement('script');s.src='app/grading/ai-grading-config.js?v=27.1.82';document.head.append(s);await new Promise(resolve=>{s.onload=resolve;s.onerror=resolve});}
 return window.EkabAIConfig;
};
const jwt=async()=>{const {client}=await import('../account/appwrite-client.js');const {Account}=await import('../../vendor/appwrite-29.1.0/account.js');return (await new Account(client).createJWT()).jwt;};
let dialog;
function close(){dialog?.remove();dialog=null;}
function showQuiz(data){
 const body=dialog.querySelector('[data-quiz-body]');body.replaceChildren();
 data.questions.forEach((q,index)=>{
  const section=document.createElement('section');section.className='ekab-ai-q';
  const h=document.createElement('h3');h.textContent=`${index+1}. ${q.question}`;section.append(h);
  const answers=document.createElement('div');answers.className='ekab-ai-options';
  q.options.forEach((option,i)=>{const b=document.createElement('button');b.type='button';b.textContent=option;b.addEventListener('click',()=>{answers.querySelectorAll('button').forEach(x=>x.disabled=true);b.dataset.correct=String(i===q.correctIndex);b.textContent=(i===q.correctIndex?'✓ ':'✕ ')+option;const note=document.createElement('p');note.className='ekab-ai-answer';note.textContent=(i===q.correctIndex?'Σωστό. ':'Όχι αυτή τη φορά. ')+q.explanation;section.append(note);});answers.append(b);});
  section.append(answers);body.append(section);
 });
}
export async function openAiQuiz({title,text,sourceType='protocol'}){
 close();
 dialog=document.createElement('dialog');dialog.className='ekab-ai-quiz';dialog.innerHTML='<form method="dialog"><header><h2>AI quiz · '+String(title||'Επανάληψη').replace(/[<>&"']/g,'')+'</h2><button aria-label="Κλείσιμο">✕</button></header><p class="small">Δημιουργείται μόνο από το εκπαιδευτικό κείμενο. Είναι άσκηση επανάληψης, όχι κλινική οδηγία.</p><p data-quiz-status>Φόρτωση…</p><div data-quiz-body></div></form>';
 document.body.append(dialog);dialog.showModal?.();
 try{
  const cfg=await config();if(!cfg?.workerUrl)throw Error('no-worker');
  const response=await fetch(cfg.workerUrl+'quiz/generate',{method:'POST',headers:{'Content-Type':'application/json','X-Appwrite-JWT':await jwt()},body:JSON.stringify({title,text,sourceType}),cache:'no-store'});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'quiz-failed');
  dialog.querySelector('[data-quiz-status]').remove();showQuiz(data);
 }catch(error){const status=dialog?.querySelector('[data-quiz-status]');if(status)status.textContent=error.message==='login'?'Συνδέσου για να δημιουργήσεις quiz.':'Το quiz δεν δημιουργήθηκε τώρα. Δοκίμασε ξανά αργότερα.';}
}
