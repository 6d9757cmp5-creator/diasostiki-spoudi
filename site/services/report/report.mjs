/* Structured report; detailed descriptions are sent separately through support. */
const WORKER=()=>(window.EkabAIConfig?.workerUrl||'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/').replace(/\/$/,'')+'/report';
/** POST to the worker's /report; kind 'feedback' is the weekly question. Throws with the worker's message. */
export async function postReport(body){
 const r=await fetch(WORKER(),{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(data.error||'');
 return data;
}
// The question in view, if the page shows one (exam/reader pages mark it with data-question-id or ?question=).
function questionInView(){
 const q=new URLSearchParams(location.search).get('question');if(q)return q;
 const marked=[...document.querySelectorAll('[data-question-id]')].find(n=>{const r=n.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight});
 return marked?.dataset.questionId||'';
}
// The page's own title: the first visible heading outside the top bar, else the <title> without the app name.
function pageTitle(){
 const h=[...document.querySelectorAll('h1,h2')].find(n=>!n.closest('header,.b-top,nav,dialog,.brand')&&n.getClientRects().length);
 return ((h?.textContent)||(t=>{const i=t.search(/[—·-]\s*Διασωστική Σπουδή/);return i<0?t:t.slice(0,i)})(document.title)||'').trim().replace(/\s+/g,' ').slice(0,120)}
export function openReport(where='',point={}){
 let d=document.getElementById('reportSheet');
 if(!d){
  d=document.createElement('dialog');d.id='reportSheet';d.className='b-sheet b-report-sheet';d.setAttribute('aria-labelledby','reportT');
  d.innerHTML=`<form method="dialog" class="b-report-form">
   <div class="ws-head"><h2 id="reportT">Αναφορά λάθους</h2></div>
   <label class="b-report-label" for="reportCategory">Τι χρειάζεται έλεγχο;</label>
   <select id="reportCategory" required><option value="">Επίλεξε κατηγορία</option><option value="content">Περιεχόμενο μαθήματος</option><option value="answer">Απάντηση ερώτησης</option><option value="technical">Τεχνικό πρόβλημα</option><option value="suggestion">Πρόταση βελτίωσης</option></select>
   <p>Για αναλυτική περιγραφή: <a href="mailto:diasostikii+support@gmail.com">Υποστήριξη</a>. Μην συμπεριλαμβάνεις στοιχεία ασθενών.</p>
   <p class="b-report-where" data-where></p>
   <p class="b-report-msg" data-msg role="status" aria-live="polite"></p>
   <div class="b-sub-actions"><button type="button" class="b-sub-later" data-cancel>Άκυρο</button><button type="submit" class="b-report-send">Αποστολή</button></div>
  </form>`;
  document.body.append(d);
  d.querySelector('[data-cancel]').onclick=()=>d.close();
  d.querySelector('form').addEventListener('submit',async e=>{
   e.preventDefault();
   const category=d.querySelector('#reportCategory').value,msg=d.querySelector('[data-msg]'),send=d.querySelector('.b-report-send');
   if(!category){msg.textContent='Επίλεξε κατηγορία.';return}
   send.disabled=true;msg.textContent='Αποστολή…';
   try{
    await postReport({category,page:location.pathname,lesson:Number(d.dataset.lesson)||undefined,paragraph:Number(d.dataset.paragraph)||undefined,question:questionInView()});
    msg.textContent='Ευχαριστούμε. Η αναφορά στάλθηκε.';d.querySelector('#reportCategory').value='';
    setTimeout(()=>d.close(),1400);
   }catch(err){msg.textContent=err.message||'Δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.'}
   finally{send.disabled=false}
  });
 }
 const q=questionInView();
 d.dataset.where=where;
 d.dataset.lesson=point.lesson||location.hash.match(/^#lesson-(\d+)$/)?.[1]||'';
 d.dataset.paragraph=point.paragraph||'';
 d.querySelector('[data-where]').textContent='Σελίδα: '+pageTitle()+(where?' · '+where:'')+(q?' · ερώτηση '+q:'');
 d.querySelector('[data-msg]').textContent='';
 d.showModal?.();d.querySelector('#reportCategory').focus();
}
