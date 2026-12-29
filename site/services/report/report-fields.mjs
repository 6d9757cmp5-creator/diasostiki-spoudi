import { alternateWording, materialHref } from './reason-points.mjs';
import { fixedLocation } from './fixed-points.mjs';
import { lawLocation } from './law-points.mjs';
import { quizPosition } from './quiz-positions.mjs';
import { isGlobalPassage } from './global-points.mjs';
import { isAlgorithmPoint, isTopicPoint } from './urgent-points.mjs';
import { isExercisePoint, practicalPage } from './lab-points.mjs';
// Only reviewed public route names and fixed vocabulary can be written to a report.
const ROUTES = new Set(["chapter.html","exam_focus.html","index-v6.html","mentor-live.html","practical_exam.html","progress-v6.html","study_map.html","supplementary_practice.html","written_exam.html","agglika.html","algorithms.html","anatomia.html","apantiseis.html","arxitektoniki.html","cases.html","certificate.html","chapter-compatibility.html","contact-verification.html","contacts.html","courses.html","diasostis.html","dimosia_ygeia.html","eclass.html","ektimisi.html","eoppep.html","ergasia.html","exam-focus.html","exam-sim.html","farmaka.html","fysiologia.html","global-standard.html","home-compatibility.html","index.html","leaderboard.html","legal.html","library.html","manual.html","mentor-airway.html","mentor-auscultation.html","mentor-ecg.html","mentor-equipment.html","mentor-handover.html","mentor-lab.html","mentor-library.html","mentor-media-credits.html","mentor-next.html","mentor-oral.html","mentor-protocol-suite.html","mentor-readonly.html","mentor-scenarios.html","mentor-vitals.html","oauth-callback.html","paramedic.html","pdf-library.html","pentalepto.html","piges.html","placement.html","practical-exam.html","practice-log.html","practice.html","profession-law.html","progress.html","protocols.html","radio-widget.html","retired-live-view.html","saek-course-01.html","saek-course-02.html","saek-course-03.html","saek-course-04.html","saek-course-05.html","saek-course-06.html","saek-course-07.html","saek-course-08.html","saek-course-09.html","saek-course-10.html","saek-course-11.html","saek-course-12.html","saek-course-13.html","saek-course-14.html","saek-course-15.html","saek-course-16.html","saek-course-17.html","saek-course-18.html","saek-course-19.html","saek-course-20.html","saek-exams.html","saek-images.html","saek-videos.html","saek.html","search.html","seminar-prep.html","sources.html","study-map.html","study-plan.html","study.html","subscription.html","supervisors.html","supplementary-practice-compatibility.html","telegram-callback.html","theory.html","tools.html","urgent.html","written-exam-compatibility.html","ui-tools/anatomy-3d/index.html","ui-tools/anatomy-full-atlas.html"]);
export const REPORT_CATEGORIES = Object.freeze({generated:'Ερώτηση τεχνητής νοημοσύνης',content:'Περιεχόμενο μαθήματος',answer:'Απάντηση ερώτησης',technical:'Τεχνικό πρόβλημα',suggestion:'Πρόταση βελτίωσης'});
export function reportPage(value) {
 if(typeof value!=='string')return null;
 const route=value.replace(/^\/diasostiki-spoudi\//,'').replace(/^\//,'')||'index.html';
 return ROUTES.has(route)?route:null;
}
const integer=(value,max)=>Number.isInteger(value)&&value>=1&&value<=max?value:null;
const weekOf=date=>{const t=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()));t.setUTCDate(t.getUTCDate()+4-(t.getUTCDay()||7));return t.getUTCFullYear()+'-W'+String(Math.ceil(((t-Date.UTC(t.getUTCFullYear(),0,1))/86400000+1)/7)).padStart(2,'0');};
export function projectReport(input,knownQuestions=new Set(),now=new Date(),source='app') {
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 // Reject legacy free text rather than silently pretending to send a message.
 if(Object.keys(input).some(k=>!['kind','category','page','lesson','paragraph','question','rating','week'].includes(k)))return null;
 if(input.kind==='feedback'){
  if(!Number.isInteger(input.rating)||input.rating<1||input.rating>5)return null;
  const rating=input.rating,week=weekOf(now);
  return {title:'Γνώμη εβδομάδας '+week+': '+rating+'/5',body:'**Βαθμός:** '+rating+'/5\n\n_Ανώνυμη αριθμητική αξιολόγηση._',labels:['γνώμη']};
 }
 if(input.kind!==undefined&&input.kind!=='mistake')return null;
 if(typeof input.category!=='string'||!Object.hasOwn(REPORT_CATEGORIES,input.category))return null;
 const page=reportPage(input.page);
 if(!page&&source!=='telegram')return null;
 if(input.question!==undefined&&typeof input.question!=='string')return null;
 const generated=input.category==='generated';
 const position=generated ? quizPosition(page,input.question) : null;
 if(generated){
  // Installed clients may still send only the category and page.
  if(source!=='app'||!['pdf-library.html','protocols.html'].includes(page)||
     Object.keys(input).some(k=>k!=='category'&&k!=='page'&&k!=='question')||
     (Object.hasOwn(input,'question')&&!position))return null;
 }else if(typeof input.question==='string'&&input.question.startsWith('Q-'))return null;
 const fixed=fixedLocation(input.question);
 if((fixed?.wording || fixed?.international || fixed?.reason || fixed?.safety || fixed?.page==='cases.html' || fixed?.page==='contacts.html') && Object.keys(input).some(k=>!['category','page','question'].includes(k)))return null;
 const law=page==='profession-law.html'&&lawLocation(input.question);
 if(page==='profession-law.html'&&input.question&&!law&&!fixed?.safety)return null;
 const algorithm=page==='algorithms.html'&&isAlgorithmPoint(input.question);
 if(page==='algorithms.html'&&input.question&&!algorithm&&!fixed?.safety)return null;
 if(!generated&&page==='protocols.html'&&input.question&&!fixed&&!isTopicPoint(input.question))return null;
 if(typeof input.question==='string'&&/^[LGPA]-/.test(input.question)&&
    (!isExercisePoint(input.question,page)||!knownQuestions.has(input.question)))return null;
 if(typeof input.question==='string'&&input.question.startsWith('S1-')&&
    ((page!=='seminar-prep.html'&&!algorithm)||!knownQuestions.has(input.question)))return null;
 if(typeof input.question==='string'&&input.question.startsWith('eoppep-practical-')&&
    (!practicalPage(page)||!knownQuestions.has(input.question)))return null;
 if(typeof input.question==='string'&&/^(?:ekab25|erc25|gcs-edu|officialpilot|study)-/.test(input.question)&&
    (page!=='theory.html'||!knownQuestions.has(input.question)))return null;
 const parts=['**Κατηγορία:** '+REPORT_CATEGORIES[input.category]];
 if(page)parts.push('**Σελίδα:** `'+page+'`');
 const course=/^saek-course-(\d\d)\.html$/.exec(page)?.[1];
 if(course){
  const lesson=integer(input.lesson,100),paragraph=integer(input.paragraph,200);
  if(lesson)parts.push('**Κεφάλαιο:** '+lesson);
  if(lesson&&paragraph)parts.push('**Παράγραφος/ερώτηση:** '+paragraph);
  if(lesson&&paragraph){
   const href=materialHref([course,lesson,paragraph].join('/'));
   const label=paragraph<181?'Άνοιγμα':paragraph<=190?'Εικόνα και λεζάντα':'Αγγλικός όρος';
   if(href)parts.push('**'+label+':** `'+href+'`');
  }
 }
 if(position){
  parts.push('**Θέση στη δοκιμή:** '+position.number+' από 3 · '+position.step+' (`'+position.id+'`)');
  if(position.page==='protocols.html')parts.push('**Δημόσιο θέμα:** `'+position.href+'`');
  parts.push('Η θέση αφορά τη δημιουργία ερωτήσεων. Η προσωρινή διατύπωση δεν αποθηκεύεται στην αναφορά.');
 }else if(page&&typeof input.question==='string'&&knownQuestions.has(input.question)) {
  const label=(fixed||law||algorithm||isTopicPoint(input.question)||isGlobalPassage(input.question))?'Σημείο μαθήματος':'Ερώτηση';
  const bank=alternateWording(input.question);
  if(bank?.slot==='retry' && (page===bank.page || ['saek-exams.html','exam-sim.html','pentalepto.html','placement.html'].includes(page))) {
   parts.push('**Άνοιγμα:** `'+bank.page+'?review=word-a#lesson-'+bank.lesson+'`');
  }
  if(fixed)parts.push('**Άνοιγμα:** `'+fixed.href+'`');
  if(law)parts.push('**Άνοιγμα:** `'+law.href+'`');
  parts.push('**'+label+':** `'+input.question+'`');
 }
 parts.push('','_Δομημένη αναφορά '+(source==='telegram'?'Telegram':'εφαρμογής')+'. Χωρίς ελεύθερο κείμενο ή στοιχεία λογαριασμού._');
 return {title:'Αναφορά λάθους: '+REPORT_CATEGORIES[input.category]+(page?' · '+page:''),body:parts.join('\n'),labels:['αναφορά λάθους']};
}
export function telegramReportInput(text) {
 if(typeof text!=='string')return null;
 const tokens=text.trim().split(/\s+/);
 if(tokens[0]==='generated'||tokens.length>2||!Object.hasOwn(REPORT_CATEGORIES,tokens[0]))return null;
 if(tokens[1]&&!reportPage(tokens[1]))return null;
 return {category:tokens[0],...(tokens[1]?{page:tokens[1]}:{})};
}
