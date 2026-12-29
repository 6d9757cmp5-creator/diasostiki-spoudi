import { fixedLocation } from './fixed-points.mjs?v=18';
import { lawLocation } from './law-points.mjs';
import { isTopicPoint } from './urgent-points.mjs';
import { isGlobalPassage } from './global-points.mjs';
import { exercisePage, atlasPage } from './atlas-points.mjs?v=3';
import { isExercisePoint } from './lab-points.mjs?v=24';
import { isSupplementary } from './supplementary-points.mjs';
/* Structured report; detailed descriptions are sent separately through support. */
const WORKER=()=>(window.EkabAIConfig?.workerUrl||'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/').replace(/\/$/,'')+'/report';
// The report worker retains paragraph numbers only on lesson routes.
// Keep the original route for local correction receipts.
function submittedPoint(body) {
 const point = fixedLocation(body.question);
 if ((point?.wording || point?.international || point?.reason || point?.safety || point?.page==='cases.html') && point.page === exercisePage(body.page)) {
   return {category:body.category, page:point.page, question:point.id};
 }
 // The worker only accepts supplementary bank IDs on their canonical practice page.
 if (/(?:^|\/)(?:index[.]html)?$/.test(body.page) && isSupplementary(body.question)) {
   return {category:body.category, page:'theory.html', question:body.question};
 }
 if (!/(?:^|\/)pentalepto\.html$/.test(body.page) || body.paragraph == null) return body;
 const match = /^saek-(0[1-9]|1\d|20)-([1-9]\d?|100)$/.exec(body.question);
 if (!match || Number(match[2]) !== body.lesson || !Number.isInteger(body.paragraph) ||
     body.paragraph < 101 || body.paragraph > 106) return body;
 return {category:body.category, page:'saek-course-'+match[1]+'.html', lesson:body.lesson, paragraph:body.paragraph};
}
/** POST to the worker's /report; kind 'feedback' is the weekly question. Only show messages defined here. */
export async function postReport(body){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),15000);
 let response,data;
 try{
  response=await fetch(WORKER(),{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(submittedPoint(body)),signal:controller.signal});
  if(response.ok)data=await response.json();
 }catch{
  throw new Error('Δεν επιβεβαιώθηκε η αποστολή. Το μήνυμά σου μπορεί να έχει φτάσει.');
 }finally{clearTimeout(timeout)}
 if(response.status===429)throw new Error('Συμπληρώθηκε το ημερήσιο όριο. Δοκίμασε αύριο.');
 if(response.status===400)throw new Error('Έλεγξε την επιλογή σου. Αν το πρόβλημα συνεχίζεται, ανανέωσε τη σελίδα.');
 if(!response.ok)throw new Error('Δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.');
 if(data?.ok!==true)throw new Error('Δεν επιβεβαιώθηκε η αποστολή.');
 if (body.kind !== 'feedback') {
  // A slow or offline receipt module must never delay submission confirmation.
  void import('./corrections.mjs?v=39').then(m => m.rememberPoint(body)).catch(() => {});
 }
 return data;
}
// Only a rendered question from the bank identifies the report. List rows and
// the initial URL can both refer to a different question after navigation.
function questionInView(){
 const active=[...document.querySelectorAll('[data-report-question]')].find(n=>n.getClientRects().length);
 return active?.dataset.reportQuestion||'';
}
// The page's own title: the first visible heading outside the top bar, else the <title> without the app name.
function pageTitle(){
 const h=[...document.querySelectorAll('h1,h2')].find(n=>!n.closest('header,.b-top,nav,dialog,.brand')&&n.getClientRects().length);
 return ((h?.textContent)||(t=>{const i=t.search(/[—·-]\s*Διασωστική Σπουδή/);return i<0?t:t.slice(0,i)})(document.title)||'').trim().replace(/\s+/g,' ').slice(0,120)}
// The form describes the public location. The exact key stays in the structured submission.
export function reportLocation(title, where, question, passage) {
 const parts = [title, where].filter(Boolean);
 if (!question) return parts.join(' · ');
 const exam = /^EOP-([AB])-(\d{3})$/.exec(question);
 const chapter = /^saek-(\d{2})-(\d{1,3})$/.exec(question);
 if (exam) {
   parts.push('Ερώτηση ' + (exam[1] === 'A' ? 'Α' : 'Β') + ' ' + Number(exam[2]));
 } else if (chapter) {
   parts.push('Μάθημα ' + Number(chapter[1]) + ', κεφάλαιο ' + Number(chapter[2]));
 } else if (!where) {
   parts.push(passage ? 'Επιλεγμένο σημείο' : 'Επιλεγμένη ερώτηση');
 }
 return parts.join(' · ');
}
export function galleryReportPage(path, {imageCourse,lesson,paragraph}) {
 if(!/(?:^|\/)saek-images[.]html$/.test(path) || typeof imageCourse!=='string' ||
    !/^(?:0[1-9]|1\d|20)$/.test(imageCourse) || !Number.isInteger(lesson) || lesson<1 || lesson>100 ||
    !Number.isInteger(paragraph) || paragraph<181 || paragraph>190) return '';
 return 'saek-course-'+imageCourse+'.html';
}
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
   if(send.disabled)return;
   const visit=d.reportVisit;
   const active=()=>d.open&&visit===d.reportVisit;
   if(!category){msg.textContent='Επίλεξε κατηγορία.';return}
   send.disabled=true;d.querySelector('#reportCategory').disabled=true;msg.textContent='Αποστολή…';
   try{
    const route=exercisePage(location.pathname);
    const page=d.reportVisit.quizPage || d.reportVisit.imagePage || (route===atlasPage||route==='mentor-ecg.html'?route:location.pathname);
    await postReport({category,page,lesson:Number(d.dataset.lesson)||undefined,paragraph:Number(d.dataset.paragraph)||undefined,question:d.dataset.question});
    if(!active())return;
    msg.textContent='Ευχαριστούμε. Η αναφορά στάλθηκε.';d.querySelector('#reportCategory').value='';
    d.reportClose=setTimeout(()=>{if(active())d.close()},1400);
   }catch(err){
    if(!active())return;
    msg.textContent=err.message||'Δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.';
    send.disabled=false;
    d.querySelector('#reportCategory').disabled=false;
   }
  });
 }
 // A page may load more than one versioned entry point. Keep the guard on the shared dialog.
 clearTimeout(d.reportClose);
 // A gallery receipt belongs to the same chapter as the original caption.
 // Never copy the search query, registry key or full URL into the payload.
 const imagePage=galleryReportPage(location.pathname,point);
 d.reportVisit={imagePage};
 d.querySelector('#reportCategory').disabled=false;
 d.querySelector('.b-report-send').disabled=false;
 const id=point.question||questionInView();
 // The home quiz and practice share the same public explanation.
 const quizExplanation = fixedLocation(id)?.supplementary && /(?:^|\/)(?:index[.]html)?$/.test(location.pathname);
 if (quizExplanation) d.reportVisit.quizPage = 'theory.html';
 const route=exercisePage(location.pathname);
 const exam=fixedLocation(id);
 if (exam?.wording && route==='pentalepto.html') d.reportVisit.quizPage=exam.page;
 if (exam?.reason && (route==='pentalepto.html' || (exam.exam &&
     ['saek-exams.html','exam-sim.html','placement.html'].includes(route)))) d.reportVisit.quizPage=exam.page;
 if (exam?.page==='theory.html' && /^EOP-[AB]-[0-9]{3}$/.test(exam.exercise) && (route==='exam-sim.html'||route==='placement.html')) d.reportVisit.quizPage=exam.page;
 const q=d.reportVisit.quizPage||isExercisePoint(id,route)||isSupplementary(id)||/^(?:eoppep-practical-[1-6]|EOP-[AB]-[0-9]{3}|saek-[0-9]{2}-[0-9]{1,3}|S1-(?:bls|pbls|ils|phtls|als)-[MWCP][0-9]{2})$/.test(id)?id:'';
 d.dataset.question=q;
 const fixed=fixedLocation(q);
 const passage=!!imagePage || (!!fixed && !fixed.wording && (!fixed.exercise || fixed.explanation || fixed.key === 'goal')) || !!lawLocation(q) || isTopicPoint(q) || isGlobalPassage(q) || (point.passage === true && q.startsWith('S1-'));
 d.querySelector('#reportCategory').value=passage?'content':point.question&&q?'answer':'';
 d.dataset.where=where;
 d.dataset.lesson=(fixed?.wording||fixed?.safety||fixed?.page==='cases.html')?'':point.lesson||location.hash.match(/^#lesson-(\d+)$/)?.[1]||'';
 d.dataset.paragraph=point.paragraph||'';
 d.querySelector('[data-where]').textContent=reportLocation(pageTitle(),where,q,passage);
 d.querySelector('[data-msg]').textContent='';
 d.showModal?.();d.querySelector('#reportCategory').focus();
}
