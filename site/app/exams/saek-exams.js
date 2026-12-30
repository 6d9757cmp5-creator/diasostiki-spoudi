/* Διασωστική Σπουδή — SAEK adaptive exams. Dedicated local store; original lessons untouched. */
(function(){
'use strict';
const E=window.EkabSaekExamEngine,KEY='ekab.saek.exams.v1';
const $=id=>document.getElementById(id);
let initial,snapshot,context,owner;
const state=(()=>{try{context=localStorage.getItem('ekab.gs.context.v1');
 owner=localStorage.getItem('ekab.sync.owner.v1');
 const raw=localStorage.getItem(KEY);
 snapshot=raw;
 const saved=JSON.parse(raw||'{}');
 if(saved&&typeof saved==='object'&&!Array.isArray(saved)&&saved.active==null)initial=raw;
 return{history:saved.history&&typeof saved.history==='object'&&!Array.isArray(saved.history)?saved.history:{},runs:Array.isArray(saved.runs)?saved.runs.slice(-30):[],active:saved.active&&typeof saved.active==='object'?saved.active:null,lastReview:saved.lastReview&&Array.isArray(saved.lastReview.steps)?saved.lastReview:null};}catch{return{history:{},runs:[],active:null}}})();
let bank=[],byId=new Map(),requestPending=false;
const help=$('examStorageStatus');
const positionTools=import('../../tools/exam-sim/answer-position.mjs?v=1').catch(()=>null);
let positions=null,cursor=null;
function leaveField(){
 cursor?.remember();
 cursor?.stop();
 cursor=null;
}
function restoreField(attempt,mcq){
 if(!positions||mcq)return;
 // Bind to this question, even when the next question has already been selected.
 const point={startedAt:attempt.startedAt,at:attempt.index,topics:attempt.steps};
 cursor=positions.answerPosition(KEY,point,$('examDraft'));
 cursor.restore();
 const area=$('examDraft'),active=cursor;
 const {selectionStart:start,selectionEnd:end,selectionDirection:direction,scrollTop:top}=area;
 // Moving focus to the prompt can clear the range at the end of the click.
 requestAnimationFrame(()=>{
  if(cursor!==active||document.activeElement===area||area.disabled)return;
  area.setSelectionRange(start,end,direction);
  area.scrollTop=top;
 });
}
// Another tab can write before its storage event arrives. Compare the last
// snapshot again at the point of use, including after asynchronous grading.
let conflict=false;
function pauseAttempt(){
 if(conflict)return false;
 conflict=true;
 $('examDraft').readOnly=true;
 $('examDraft').disabled=false;
 const actions='#examStart,#examResume,#examLast,#examLeave,#examReveal,#examCheckAI,#examOptions button,#examPrev,#examNext,#examFinish';
 for(const button of document.querySelectorAll(actions))button.disabled=true;
 const notice=document.createElement('div'),message=document.createElement('p'),refresh=document.createElement('button');
 notice.id='examConflict';
 message.setAttribute('role','alert');
 message.textContent='Η εξέταση άλλαξε. Εδώ η αποθήκευση σταμάτησε. Αν χρειάζεσαι το κείμενό σου, αντέγραψέ το πριν συνεχίσεις.';
 refresh.id='examRefresh';
 refresh.type='button';
 refresh.className='btn secondary';
 refresh.textContent='Άνοιξε την τελευταία αποθήκευση';
 refresh.addEventListener('click',()=>location.reload());
 notice.append(message,refresh);
 const anchor=$('examLive').hidden?$('examSetup'):$('examWritten').hidden?$('examQuestion'):$('examDraft');
 anchor.after(notice);
 notice.scrollIntoView({block:'center',behavior:'instant'});
 help.textContent='';
 return false;
}
function currentStore(){
 if(conflict)return false;
 let raw;
 try{
  if(context!==localStorage.getItem('ekab.gs.context.v1')||owner!==localStorage.getItem('ekab.sync.owner.v1'))return pauseAttempt();
  raw=localStorage.getItem(KEY);
 }catch{return snapshot===undefined||pauseAttempt()}
 if(raw===snapshot)return true;
 try{
  // Sync writes only history. A reset is also a valid update, including
  // removal of the entire key when it contained nothing but history.
  const before=JSON.parse(snapshot??'{}');
  delete before.history;
  const {history:latest,...after}=JSON.parse(raw??'{}');
  if(JSON.stringify(before)!==JSON.stringify(after))return pauseAttempt();
  if(latest!=null&&(typeof latest!=='object'||Array.isArray(latest)))return pauseAttempt();
  state.history=latest??{};
  snapshot=raw;
  return true;
 }catch{return pauseAttempt()}
}
function save(){
 if(!currentStore())return;
 try{
  const raw=JSON.stringify(state);
  localStorage.setItem(KEY,raw);
  snapshot=raw;
  help.textContent='Η πρόοδος εξετάσεων αποθηκεύτηκε.';
 }catch{help.textContent='Δεν ήταν δυνατή η αποθήκευση προόδου στη συσκευή.'}
}
function scope(semester,courseId){return E.scoped(bank,semester,courseId);}
function coursesMenu(){
 const semester=$('examSemester').value,select=$('examCourse'),previous=select.value;
 const courses=[...new Map(bank.filter(q=>semester==='all'||q.semester===semester).map(q=>[q.courseId,q.course])).entries()].sort((a,b)=>a[0].localeCompare(b[0]));
 select.replaceChildren();const all=document.createElement('option');all.value='all';all.textContent='Όλα τα μαθήματα';select.append(all);
 for(const [id,title] of courses){const opt=document.createElement('option');opt.value=id;opt.textContent=title;select.append(opt)}
 select.value=courses.some(x=>x[0]===previous)?previous:'all';
 updateSetup();
}
const TYPE_HELP={mixed:'7 στις 10 πολλαπλής επιλογής και 3 ανάπτυξης. Κάθε ερώτηση εμφανίζεται μία φορά, σε μία μορφή.',mcq:'Διαλέγεις μία από 4 απαντήσεις και βλέπεις αμέσως αν είναι σωστή.',written:'Γράφεις την απάντηση με δικά σου λόγια και μετά τη συγκρίνεις με την ενδεικτική ή ζητάς αξιολόγηση με AI.'};
const MODE_HELP={adaptive:'Εκτιμά την ικανότητά σου μετά από κάθε απάντηση και διαλέγει ερωτήσεις που βρίσκεις σωστά περίπου 7 στις 10, μαζί με όσες αρχίζεις να ξεχνάς.','1':'Κυρίως βασικές ερωτήσεις: ορισμοί και βασικές έννοιες.','2':'Κυρίως μεσαίες: εφαρμογή της γνώσης σε απλές καταστάσεις.','3':'Κυρίως προχωρημένες: σύνθεση, προτεραιότητες και σενάρια.'};
function helpTexts(){$('examTypeHelp').textContent=TYPE_HELP[$('examType').value]||'';$('examModeHelp').textContent=MODE_HELP[$('examMode').value]||''}
function updateSetup(){
 helpTexts();
 const qs=scope($('examSemester').value,$('examCourse').value),stats=E.getLevel(state.history,qs);
 $('examLevel').textContent=stats.total<8
  ? 'Το επίπεδό σου εκτιμάται μετά από 8 απαντήσεις (απομένουν '+(8-stats.total)+').'
  : 'Με βάση τις '+stats.total+' απαντήσεις σου, το επίπεδό σου εκτιμάται ως '+stats.label.toLowerCase()+'.';
 $('examPoolInfo').textContent=qs.length+' ερωτήσεις διαθέσιμες'+(qs.length<Number($('examCount').value)?' · το τεστ θα έχει '+qs.length:'');
 $('examStart').disabled=conflict||qs.length===0||requestPending;
 const lastBtn=$('examLast');if(lastBtn)lastBtn.hidden=!state.lastReview?.steps?.length;
 $('examResume').hidden=!validSession();
}
function openView(name){
 if(name!=='examLive'){questionController?.abort();leaveField();}
 // A fresh course link opens the course picker. Only this visit can resume its own question.
 const id=name==='examLive'?state.active?.id:null;
 try{
  const url=new URL(location.href);
  if(name==='examLive')url.searchParams.delete('review');
  history.replaceState({...history.state,saekAttempt:id},'',url);
 }catch{/* Optional navigation state. */}
 for(const id of ['examSetup','examLive','examResults'])$(id).hidden=id!==name;
 window.scrollTo({top:0,behavior:'instant'});
}
function makeStep(){
 const a=state.active,qs=scope(a.semester,a.courseId),used=new Set(a.steps.map(s=>s.id));
 const target=a.mode==='adaptive'?null:Number(a.mode); // adaptive: the model chooses freely around the 70% target
 const q=E.choose(qs,used,state.history,target);
 if(!q)return false;
 const n=a.steps.length,type=a.type||'written';
 if(type==='mixed'&&!Array.isArray(a.pattern)){const p=[];for(let i=0;i<a.total;i++)p.push(i%10<7?'mcq':'written');for(let i=p.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[p[i],p[k]]=[p[k],p[i]]}a.pattern=p}
 const form=type==='mcq'?'mcq':type==='written'?'written':(a.pattern[n]||'mcq');
 const useMcq=form==='mcq'&&hasMcq(q);
 const step={id:q.id,draft:'',grade:null,method:null,revealed:false,feedback:null,levelAtSelection:target,form:useMcq?'mcq':'written'};
 // Freeze the estimate before the learner answers. A review must not use the new grade.
 const chance=E.chance?.(q,state.history,qs);
 if(Number.isFinite(chance)&&chance>=0&&chance<=1)step.predicted=chance;
 if(useMcq)step.options=mcqOptions(q);
 a.steps.push(step);
 return true;
}
// Multiple choice: the correct answer plus three plausible wrong options on the SAME topic, written for each
// question and checked against its chapter (content/saek/exam-mcq.json). A question without them is asked as written.
let MCQ={};
// Explanations are optional. A late response may only populate its own still-mounted paragraph.
const reviews=fetch('content/saek/review-questions.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
const publishedTools=()=>import('../study/round-notes.mjs?v=4');
let questionController;
function explainChoice(host,step,signal){
 const answer=step.options?.[step.choice]?.text;
 if(step.form!=='mcq'||!step.grade||!answer)return;
 const p=document.createElement('p');
 p.className='exam-reason';
 p.setAttribute('role','status');
 p.hidden=true;
 host.append(p);
 reviews.then(data=>{
  if(signal.aborted||!p.isConnected)return;
  const row=data?.[step.id];
  // Retain the original choice and grade in older attempts, but show the updated explanation.
  const key=step.options[step.choice].right&&answer===row?.previousCorrect?byId.get(step.id)?.answer:answer;
  const reason=row?.reasons?.[key];
  if(typeof reason!=='string')return;
  p.hidden=false;
  p.textContent=reason;
  void publishedTools().then(m=>m.explainReview(step.id,row.reasons,p,signal)).catch(()=>{});
 });
}
fetch('content/saek/exam-mcq.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).then(d=>{MCQ=d&&typeof d==='object'?d:{}}).catch(()=>{});
const hasMcq=q=>Array.isArray(MCQ[q.id])&&MCQ[q.id].length===3;
function mcqOptions(q){
 const all=[{text:q.answer,right:true},...MCQ[q.id].map(text=>({text,right:false}))];
 for(let i=all.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[all[i],all[k]]=[all[k],all[i]]}
 return all;
}
function answerOption(i){
 if(!currentStore())return;
 const step=current();if(!step||step.grade||requestPending)return;
 step.choice=i;recordGrade(step.options[i]?.right?'correct':'incorrect','choice');
}
function start(){
 if(!currentStore())return;
 if(requestPending)return;
 const semester=$('examSemester').value,courseId=$('examCourse').value,available=scope(semester,courseId);
 if(!available.length)return;
 if(state.active&&!confirm('Υπάρχει ανολοκλήρωτη εξέταση. Να αντικατασταθεί μόνο η τρέχουσα εξέταση; Η προηγούμενη ιστορία επιδόσεων διατηρείται.'))return;
 if(!currentStore())return;
 state.active={id:'exam-'+Date.now()+'-'+Math.random().toString(36).slice(2,9),startedAt:Date.now(),semester,courseId,mode:$('examMode').value,type:$('examType').value,total:Math.min(Number($('examCount').value),available.length),steps:[],index:0};
 makeStep();save();openView('examLive');renderQuestion();focusQuestion(true);
}
function validSession(){
 const a=state.active;
 if(!a||!Array.isArray(a.steps)||!a.steps.length||!Number.isInteger(a.index))return false;
 if(!Number.isInteger(a.total)||a.total<a.steps.length||a.total>30||a.index<0||a.index>=a.steps.length)return false;
 return a.steps.every(s=>byId.has(s?.id));
}
function current(){return state.active?.steps[state.active.index]}
function reportButton(q){
 const button=document.createElement('button');
 button.type='button';
 button.className='exam-report';
 button.textContent='Λάθος εδώ;';button.title='Αναφορά λάθους';
 button.setAttribute('aria-label','Λάθος εδώ; Αναφορά για την ερώτηση '+q.id);
 button.addEventListener('click',async()=>{
  const item=button.closest('.exam-review-item');
  if(item)item.open=true;
  try{
   const {openReport}=await import('../../services/report/report.mjs?v=29');
   if(button.isConnected&&button.getClientRects().length)openReport('',{question:q.id});
  }catch{button.dataset.reportRetry='';button.textContent='Δεν φορτώθηκε. Δοκίμασε ξανά.'}
 });
 return button;
}
const reviewLink=q=>q.href.replace('#lesson-','?review=answer#lesson-');
function renderQuestion(){
 questionController?.abort();
 questionController=new AbortController();
 const {signal}=questionController;
 leaveField();
 if(!validSession()){state.active=null;save();updateSetup();openView('examSetup');return}
 const a=state.active,step=current(),q=byId.get(step.id);
 const graded=a.steps.filter(s=>s.grade).length;
 $('examLiveTitle').textContent=a.mode==='adaptive'?'Προσαρμοστική εξέταση ΣΑΕΚ':'Εξέταση · '+E.levels[Number(a.mode)];
 $('examProgressText').textContent='Ερώτηση '+(a.index+1)+' από '+a.total+' · '+graded+' αξιολογημένες';
 $('examProgressBar').style.width=(100*(a.index+1)/a.total)+'%';
 $('examScopeLabel').textContent=q.semester+'΄ εξάμηνο · '+q.course;
 {const pc=Number.isFinite(step.predicted)?step.predicted:null;$('examDifficultyLabel').textContent='Επίπεδο ερώτησης: '+E.levels[q.difficulty]+(pc===null?'':' · εκτίμηση σωστής απάντησης '+Math.round(pc*100)+'%');}
 $('examQuestion').textContent=q.question;
 const report=reportButton(q),prompt=$('examQuestion');
 $('examReport').replaceChildren(report);
 import('../study/active-prompt.mjs?v=1').then(({activePrompt,publishedPrompt})=>{
  if(!signal.aborted)activePrompt(publishedPrompt(q.id,prompt.textContent,byId),prompt,report,signal);
 }).catch(()=>{ /* Keep the answer controls usable on older offline copies. */ });
 const mcq=step.form==='mcq'&&Array.isArray(step.options)&&typeof step.options[0]==='object';
 $('examWritten').hidden=mcq;$('examOptions').hidden=!mcq;
 if(mcq){const box=$('examOptions');box.replaceChildren();
  step.options.forEach((o,i)=>{const btn=document.createElement('button');btn.type='button';btn.className='exam-option';btn.textContent=o.text;
   if(step.grade){btn.disabled=true;if(o.right)btn.classList.add('correct');else if(i===step.choice)btn.classList.add('wrong')}
   btn.addEventListener('click',()=>answerOption(i));box.append(btn)});}
 $('examDraft').value=step.draft||'';$('examDraft').disabled=Boolean(step.grade||step.revealed||requestPending);
 restoreField(a,mcq);
 $('examCheckAI').hidden=true;
 $('examCheckAI').disabled=requestPending||Boolean(step.revealed);
 $('examCheckAI').textContent=requestPending?'Γίνεται αξιολόγηση…':'Υποβολή αξιολόγησης';
 $('examReveal').hidden=Boolean(step.revealed)||Boolean(step.grade)||mcq;$('examReveal').disabled=requestPending;
 $('examReference').hidden=!step.revealed&&!step.grade;$('examReference').querySelector('strong').hidden=$('examReferenceText').hidden=mcq;
 $('examReferenceText').textContent=q.answer;
 $('examReference').querySelector('.exam-reason')?.remove();
 if(!mcq&&(step.revealed||step.grade)){
  void publishedTools().then(m=>m.solutionTools(q.id,$('examReferenceText'),signal)).catch(()=>{});
 }
 explainChoice($('examReference'),step,signal);
 $('examSourceLink').href=reviewLink(q);
 $('examManual').hidden=true;
 $('examGradeState').textContent=step.grade?'Καταχωρίστηκε: '+({correct:'Σωστή',partial:'Μερικώς σωστή',incorrect:'Για επανάληψη'}[step.grade]):step.revealed?'Η προσπάθεια ολοκληρώθηκε χωρίς βαθμολογία. Συνέχισε στην επόμενη ερώτηση.':'';
 const result=$('examAIResult');
 result.hidden=true;result.replaceChildren();
 if(step.feedback&&window.EkabAIGrade){window.EkabAIGrade.render(result,step.feedback);}
 $('examPrev').disabled=a.index===0||requestPending;
 $('examNext').disabled=a.index===a.total-1||requestPending;
 $('examNext').textContent=a.index+1===a.total-1?'Τελευταία ερώτηση':'Επόμενη ερώτηση';
 $('examFinish').disabled=requestPending;
 window.dispatchEvent(new CustomEvent('atla:saek-exam-question',{detail:{text:q.question,revealed:Boolean(step.grade||step.revealed),courseId:q.courseId}}));
}
function manualReveal(){
 if(!currentStore())return;
 if(requestPending)return;
 const step=current();if(!step||step.grade)return;
 step.revealed=true;save();renderQuestion();
}
// Immediate, batch and deferred answers share one review history.
function rememberGrade(id,grade){
 E.recordGrade(state.history,id,grade);
 try{
  const key='ekab.pentalepto.v1';
  const history=JSON.parse(localStorage.getItem(key)||'{}')||{};
  history[id]={at:Date.now(),ok:grade==='correct'};
  localStorage.setItem(key,JSON.stringify(history));
 }catch{ /* Exam history remains available when review storage is blocked. */ }
}
function graded(result){
 return result?.ok&&['correct','partial','incorrect'].includes(result.verdict);
}
function applyBatch(job,results){
 const run=state.runs.find(x=>x.examId===job.id);
 for(const [i,result] of results.entries()){
  const id=job.items[i]?.questionId;
  if(!byId.has(id))continue;
  const step=state.lastReview?.id===job.id&&state.lastReview.steps.find(x=>x.id===id);
  if(step?.grade||step?.feedback?.verdict==='uncertain'||run?.processed?.includes(id))continue;
  if(graded(result))rememberGrade(id,result.verdict);
  if(step){
   if(graded(result))step.grade=result.verdict;
   step.feedback=result;step.method='service';step.revealed=true;
  }
  if(run){
   (run.processed||=[]).push(id);
   run.pending=Math.max(0,(run.pending||0)-1);
   if(!graded(result))continue;
   run[result.verdict]=(run[result.verdict]||0)+1;
   run.answered=(run.answered||0)+1;
   if(result.verdict!=='correct'&&!run.items?.includes(id))(run.items||=[]).push(id);
  }
 }
}
function recordGrade(grade,method,feedback=null){
 if(!['correct','partial','incorrect'].includes(grade)||method==='self')return;
 const step=current();if(!step||step.grade)return;
 step.grade=grade;step.method=method;step.revealed=true;
 if(feedback)step.feedback=feedback;
 rememberGrade(step.id,grade);
 (window.__ekabLearnQ||=[]).push({e:'question_result',p:{q_id:String(step.id),verdict:grade,source:'saek_test'}});
 save();renderQuestion();
}
async function gradeAI(){
 if(!currentStore())return;
 if(requestPending)return;
 const step=current(),a=state.active,ai=window.EkabAIGrade,status=$('examAIResult');
 if(!step||step.grade||step.revealed)return;
 const answer=$('examDraft').value.trim();step.draft=answer;save();
 if(answer.length<3){status.hidden=false;status.className='ai-grading-result ai-grading-unavailable';status.textContent='Γράψε πρώτα τη δική σου απάντηση.';return}
 if(!ai){status.hidden=false;status.className='ai-grading-result ai-grading-unavailable';status.textContent='Η υπηρεσία αξιολόγησης δεν είναι διαθέσιμη.';return}
 const sessionId=a.id,qid=step.id,atIndex=a.index;
 requestPending=true;$('examDraft').disabled=true;$('examReveal').disabled=true;$('examCheckAI').disabled=true;$('examCheckAI').textContent='Γίνεται αξιολόγηση…';
 status.hidden=false;status.className='ai-grading-result';status.textContent='Ελέγχεται το νόημα της απάντησης…';
 try{
  const result=await ai.evaluate({section:'saek',questionId:qid,answer});
  if(!currentStore()||!state.active||state.active.id!==sessionId||state.active.index!==atIndex||current()?.id!==qid)return;
  // Do not credit an answer if the reference was shown while a request was pending.
  if(result.verdict!=='uncertain'&&!current().revealed&&!current().grade){
   recordGrade(result.verdict,'service',result);
  }else{
   // Uncertain is a completed, locked attempt with no numeric grade.
   current().feedback=result;current().revealed=true;save();renderQuestion();
  }
 }catch(err){
  if(state.active?.id!==sessionId||state.active.index!==atIndex||current()?.id!==qid)return;
  status.hidden=false;status.className='ai-grading-result ai-grading-unavailable';status.textContent=err?.userMessage||'Δεν εμφανίστηκε αποτέλεσμα. Έλεγξε την απάντησή σου και δοκίμασε ξανά.';
 }finally{
  requestPending=false;
  if(!conflict&&state.active?.id===sessionId&&state.active.index===atIndex){
   $('examCheckAI').disabled=Boolean(current()?.revealed||current()?.grade);
   $('examCheckAI').textContent='Υποβολή αξιολόγησης';
   $('examDraft').disabled=Boolean(current()?.revealed||current()?.grade);
   $('examReveal').disabled=Boolean(current()?.revealed||current()?.grade);
   $('examPrev').disabled=state.active.index===0;
   $('examNext').disabled=state.active.index===state.active.total-1;
   $('examFinish').disabled=false;
  }
 }
}
function focusQuestion(opening=false){
 const prompt=$('examQuestion');
 if(opening&&getComputedStyle(prompt).visibility==='hidden'){
  // The shell temporarily hides the body until it has mounted the bars.
  const ready=new MutationObserver(()=>{
   if(getComputedStyle(prompt).visibility==='hidden')return;
   ready.disconnect();
   if(!$('examLive').hidden&&document.activeElement===document.body)focusQuestion(true);
  });
  ready.observe(document.head,{childList:true});
  ready.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  setTimeout(()=>ready.disconnect(),6500);
  return;
 }
 prompt.focus({preventScroll:true});
 const foot=document.querySelector('.b-tabbar')?.getBoundingClientRect().top||innerHeight;
 if(!opening||prompt.getBoundingClientRect().bottom>foot-16){
  prompt.scrollIntoView({block:'start',behavior:'instant'});
 }
}
function next(direction){
 if(!currentStore())return;
 if(requestPending)return;
 const a=state.active;if(!a)return;
 const nextIndex=a.index+direction;
 if(nextIndex<0||nextIndex>=a.total)return;
 if(nextIndex===a.steps.length&&!makeStep())return;
 a.index=nextIndex;save();renderQuestion();
 focusQuestion();
}
// Written answers of the test are graded together when it ends (up to twelve per request).
async function gradeWrittenAtEnd(){
 const a=state.active,ai=window.EkabAIGrade;
 for(const st of a.steps)if(st.form!=='mcq'&&!st.grade&&!st.revealed)st.draft=(st===current()?$('examDraft').value:st.draft||'').trim();
 const todo=a.steps.filter(s=>s.form!=='mcq'&&!s.grade&&!s.revealed&&(s.draft||'').length>=3);
 if(!todo.length||!ai?.evaluateBatch)return {queued:0};
 requestPending=true;$('examFinish').disabled=true;$('examFinish').textContent='Αξιολόγηση απαντήσεων…';
 try{
  const {evaluateSaek}=await import('../grading/saek-batch.mjs');
  if(!currentStore())return;
  const results=await evaluateSaek(ai,todo.map(st=>({section:'saek',questionId:st.id,answer:st.draft})));
  if(!currentStore())return;
  const busy=[];
  todo.forEach((st,i)=>{
   const r=results[i];
   if(graded(r)){
    st.grade=r.verdict;st.method='service';st.revealed=true;st.feedback=r;
    rememberGrade(st.id,r.verdict);
   }else if(r?.ok&&r.verdict==='uncertain'){
    st.feedback=r;st.method='service';st.revealed=true;
   }else busy.push(st);
  });
  if(busy.length){ai.queue.add({id:a.id,section:'saek',items:busy.map(st=>({section:'saek',questionId:st.id,answer:st.draft}))});return {queued:busy.length}}
  return {queued:0};
 }catch(err){
  if(!currentStore())return;
  ai.queue.add({id:a.id,section:'saek',items:todo.map(st=>({section:'saek',questionId:st.id,answer:st.draft}))});
  return {queued:todo.length,reason:err.message};
 }finally{requestPending=false;$('examFinish').disabled=conflict;$('examFinish').textContent='Ολοκλήρωση';}
}
// Answers left in the queue are graded as soon as an AI is free (on the next visit of this page).
let draining=false;
async function drainQueue(){
 const ai=window.EkabAIGrade;
 if(draining||!currentStore()||!ai?.queue||!ai.evaluateBatch)return;
 draining=true;
 try{
  for(const job of ai.queue.all().filter(j=>j.section==='saek')){
   const {evaluateSaek,splitBatch}=await import('../grading/saek-batch.mjs');
   if(!currentStore())return;
   const batch=splitBatch(job,await evaluateSaek(ai,job.items));
   if(!currentStore())return;
   if(!ai.queue.all().some(item=>item.id===job.id))continue;
   if(!batch.items.length)continue;
   applyBatch({...job,items:batch.items},batch.results);
   if(batch.pending.length)ai.queue.add({...job,items:batch.pending});
   else ai.queue.remove(job.id);
   save();updateSetup();
   const n=$('examStorageStatus');
   if(n)n.textContent=batch.pending.length?'Μερικές απαντήσεις περιμένουν ακόμη.':'Ο έλεγχος των απαντήσεων ολοκληρώθηκε.';
  }
 }catch{ /* The pending job remains for a later connection. */ }
 finally{draining=false}
}
// After the test: every question with what you answered, the right answer and the explanation (AI feedback
// for written answers); questions still waiting for AI say so.
const VERDICT={correct:'Σωστή',partial:'Μερικώς σωστή',incorrect:'Λάθος'};
let reviewController;
function reviewList(a){
 reviewController?.abort();reviewController=new AbortController();
 const {signal}=reviewController;
 const host=$('examReview');if(!host)return;host.replaceChildren();
 a.steps.forEach((st,i)=>{const q=byId.get(st.id);if(!q)return;
  const d=document.createElement('details');d.className='exam-review-item'+(st.grade?' is-'+st.grade:'');
  const sum=document.createElement('summary');
  const t=document.createElement('span');t.className='exam-review-q';const prompt=document.createElement('span');
  prompt.dataset.reviewPrompt='';prompt.textContent=q.question;
  t.append((i+1)+'. ',prompt);
  const v=document.createElement('span');v.className='exam-review-v';
  v.textContent=st.feedback?.verdict==='uncertain'?'Χωρίς βαθμό':st.grade?VERDICT[st.grade]:(st.form!=='mcq'&&(st.draft||'').trim().length>=3&&!st.revealed)?'Σε αναμονή':st.revealed?'Αυτοαξιολόγηση':'Χωρίς απάντηση';
  sum.append(t,v);d.append(sum);
  const body=document.createElement('div');body.className='exam-review-body';
  const line=(label,text)=>{if(!text)return;const p=document.createElement('p');const b=document.createElement('strong');b.textContent=label+': ';p.append(b,document.createTextNode(text));body.append(p)};
  if(st.form==='mcq'&&Array.isArray(st.options)){line('Η επιλογή σου',st.options[st.choice]?.text||'—');}
  else line('Η απάντησή σου',(st.draft||'').trim()||'—');
  const ref=document.createElement('p'),label=document.createElement('strong'),solution=document.createElement('span');
  label.textContent='Σωστή απάντηση: ';solution.dataset.reviewSolution='';solution.textContent=q.answer;
  ref.append(label,solution);body.append(ref);
  explainChoice(body,st,signal);
  if(st.grade&&st.grade!=='correct')line('Από πού προέρχεται',q.sourceSection);
  if(st.feedback&&window.EkabAIGrade?.render){const box=document.createElement('div');box.className='ai-grading-result';window.EkabAIGrade.render(box,st.feedback);body.append(box)}
  const link=document.createElement('a');link.href=st.grade?reviewLink(q):q.href;link.textContent=(st.grade&&st.grade!=='correct'?'Διάβασε το σημείο στο κεφάλαιο: ':'Άνοιγμα κεφαλαίου: ')+q.chapterTitle;body.append(link);
  const tools=document.createElement('div'),report=reportButton(q);
  tools.className='review-tools';tools.append(report);body.prepend(tools);d.append(body);host.append(d);
  publishedTools().then(m=>m.reviewNotes(q.id,d,report,signal)).catch(()=>{});
 });

}
// Results graded from another page (the bell's background grading) are applied here.
async function applyDone(){
 let done={};try{done=JSON.parse(localStorage.getItem('ekab.ai.done.v1')||'{}')||{}}catch{}
 if(!Object.values(done).some(job=>job?.section==='saek'))return;
 const {splitBatch}=await import('../grading/saek-batch.mjs');
 if(!currentStore())return;
 // Another tab may already have processed a job while this module loaded.
 try{done=JSON.parse(localStorage.getItem('ekab.ai.done.v1')||'{}')||{}}catch{return}
 let changed=false;
 for(const [id,job] of Object.entries(done)){if(job?.section!=='saek')continue;
  const batch=splitBatch(job,job.results);
  applyBatch({id,items:batch.items},batch.results);
  if(batch.pending.length){
   const queue=window.EkabAIGrade?.queue;
   if(!queue)continue;
   const pending=queue.all().find(j=>j.id===id)?.items||[];
   const items=[...new Map([...pending,...batch.pending].map(x=>[x.questionId,x])).values()];
   queue.add({id,section:'saek',items});
  }
  delete done[id];changed=true}
 if(changed){try{localStorage.setItem('ekab.ai.done.v1',JSON.stringify(done))}catch{}save();updateSetup()}
}
async function finalize(){
 if(!currentStore())return;
 if(requestPending||!validSession())return;
 const graded=await gradeWrittenAtEnd();
 if(!graded||!currentStore())return;
 const a=state.active,done=a.steps.filter(s=>s.grade);
 if(done.length+(graded.queued||0)<a.total&&!confirm('Έχεις αξιολογήσει '+done.length+' από '+a.total+' ερωτήσεις. Θέλεις να ολοκληρώσεις τώρα;'))return;
 if(!currentStore())return;
 const run={examId:a.id,pending:graded.queued||0,date:Date.now(),semester:a.semester,courseId:a.courseId,count:a.total,answered:done.length,correct:done.filter(s=>s.grade==='correct').length,partial:done.filter(s=>s.grade==='partial').length,incorrect:done.filter(s=>s.grade==='incorrect').length,items:a.steps.filter(s=>s.grade==='partial'||s.grade==='incorrect').map(s=>s.id).slice(0,30)};
 if(a.steps.length===a.total&&a.steps.every(s=>Number.isFinite(s.predicted)&&s.predicted>=0&&s.predicted<=1)){
  run.expected=a.steps.reduce((sum,s)=>sum+s.predicted,0)/a.total;
 }
 state.runs.push(run);state.runs=state.runs.slice(-30);
 leaveField();positions?.clearPosition(KEY);
 state.lastReview={id:a.id,steps:a.steps.map(st=>({...st}))};
 state.active=null;save();window.dispatchEvent(new Event('ekab:progress-changed'));
 $('examResultsStats').replaceChildren();
 const figures=[['Ερωτήσεις',run.count],['Αξιολογήθηκαν',run.answered],['Σωστές',run.correct],['Μερικώς σωστές',run.partial],['Για επανάληψη',run.incorrect]];
 for(const [name,value] of figures){const node=document.createElement('div');const strong=document.createElement('strong');strong.textContent=String(value);const label=document.createElement('span');label.textContent=name;node.append(strong,label);$('examResultsStats').append(node)}
 const host=$('examWeakChapters');host.replaceChildren();
 if(!run.items.length){const p=document.createElement('p');p.textContent='Δεν σημειώθηκαν συγκεκριμένα θέματα για επανάληψη. Συνέχισε με νέα τυχαία εξέταση.';host.append(p)}
 else for(const id of run.items.slice(0,12)){const q=byId.get(id);if(!q)continue;const link=document.createElement('a');link.href=reviewLink(q);link.textContent=q.course+' · '+q.chapterTitle;host.append(link)}
 reviewList(a,graded);
 updateSetup();openView('examResults');
 const note=$('examResultsNote')||(()=>{const p=document.createElement('p');p.id='examResultsNote';p.className='b-opt-help';$('examResultsStats').after(p);return p})();
 note.textContent=graded.queued?(graded.reason==='login'?'Συνδέσου στον λογαριασμό σου για να αξιολογηθούν οι '+graded.queued+' απαντήσεις ανάπτυξης. Έμειναν σε αναμονή.':'Οι '+graded.queued+' απαντήσεις ανάπτυξης περιμένουν αξιολόγηση: θα γίνει αυτόματα μόλις ελευθερωθεί η υπηρεσία.'):'';
 if(run.answered&&!graded.queued){import('./encouragement.mjs').then(m=>{const b=m.band(Math.round(((run.correct+0.5*run.partial)/Math.max(1,run.count))*100));const p=document.createElement('p');p.className='b-opt-help';p.textContent=b.text;note.after(p)}).catch(()=>{})}
}
function refreshStore(){
 if(currentStore()&&bank.length)updateSetup();
}
window.addEventListener('ekab:cloud-applied',refreshStore);
window.addEventListener('storage',event=>{
 if([null,KEY,'ekab.gs.context.v1','ekab.sync.owner.v1'].includes(event.key))refreshStore();
});
window.addEventListener('pageshow',event=>{if(event.persisted)refreshStore()});
function bind(){
 $('examSemester').addEventListener('change',coursesMenu);
 $('examCourse').addEventListener('change',updateSetup);
 $('examCount').addEventListener('change',updateSetup);
 $('examMode').addEventListener('change',updateSetup);
 $('examType').addEventListener('change',updateSetup);
 $('examStart').addEventListener('click',start);
 $('examLast')?.addEventListener('click',()=>{if(!state.lastReview)return;reviewList(state.lastReview);$('examResultsStats').replaceChildren();const n=$('examResultsNote');if(n)n.textContent='';openView('examResults')});
 $('examResume').addEventListener('click',()=>{
  if(!currentStore())return;
  if(!validSession()){state.active=null;save();updateSetup();return}
  openView('examLive');renderQuestion();focusQuestion(true);
 });
 $('examLeave').addEventListener('click',()=>{
  if(requestPending||!currentStore())return;
  save();updateSetup();openView('examSetup');
  $('examCourse').focus({preventScroll:true});
  $('examCourse').scrollIntoView({block:'center',behavior:'instant'});
 });
 $('examDraft').addEventListener('input',e=>{
  if(!currentStore())return;
  const st=current();
  if(st&&!st.grade&&!st.revealed&&!requestPending){st.draft=e.target.value.slice(0,3500);save();cursor?.remember()}
 });
 $('examReveal').addEventListener('click',manualReveal);
 $('examCheckAI').addEventListener('click',gradeAI);
 $('examMarkCorrect').addEventListener('click',()=>recordGrade('correct','self'));
 $('examMarkPartial').addEventListener('click',()=>recordGrade('partial','self'));
 $('examMarkWrong').addEventListener('click',()=>recordGrade('incorrect','self'));
 $('examPrev').addEventListener('click',()=>next(-1));
 $('examNext').addEventListener('click',()=>next(1));
 $('examFinish').addEventListener('click',finalize);
 $('examAgain').addEventListener('click',()=>{updateSetup();openView('examSetup')});
}
function canAutoStart(){
 // The bank can finish loading after a different tab has saved an attempt.
 try{return initial===localStorage.getItem(KEY)}catch{return false}
}
function sameVisit(route,restored){
 if(route.has('review'))return false;
 const visit=history.state?.saekAttempt;
 if(restored&&visit!==undefined)return Boolean(visit&&visit===state.active?.id);
 return !route.has('course');
}
function openAttempt(route){
 const nav=performance.getEntriesByType?.('navigation')?.[0]?.type;
 const restored=nav==='reload'||nav==='back_forward';
 if(!sameVisit(route,restored))return;
 const resume=route.get('resume')==='1';
 const quick=route.get('quick')==='1'&&!resume;
 if(!quick&&!resume&&!restored)return;
 if(quick||resume)$('examLeave').textContent='Αλλαγή θέματος';
 if(state.active){
  // Never replace an old or unreadable attempt by following a link.
  const at=state.active.startedAt;
  if(validSession()&&Number.isFinite(at)&&at<=Date.now()&&Date.now()-at<12*36e5){
   openView('examLive');renderQuestion();focusQuestion(true);
  }
 }else if(quick&&!restored&&canAutoStart())start();
}
async function init(){
 bind();
 try{
  const response=await fetch('saek-exams-bank.json',{cache:'no-cache'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();
  if(data?.version!==1||data.count!==247||!Array.isArray(data.items)||data.items.length!==247)throw Error('Μη έγκυρη τράπεζα');
  const idSet=new Set();
  for(const q of data.items){
   if(!/^saek-\d{2}-\d+$/.test(q.id)||idSet.has(q.id)||!q.question||!q.answer||!q.href||!['Α','Β','Γ','Δ'].includes(q.semester))throw Error('Ασυμφωνία ερωτήσεων');
   idSet.add(q.id);
  }
  positions=await positionTools;
  bank=data.items;byId=new Map(bank.map(q=>[q.id,q]));
  coursesMenu();
  const requestedCourse=new URLSearchParams(location.search).get('course');
  const course=bank.find(q=>q.courseId===requestedCourse);
  if(course){$('examSemester').value=course.semester;coursesMenu();$('examCourse').value=course.courseId;}
  if(!currentStore())return;
  updateSetup();
  openAttempt(new URLSearchParams(location.search));
  setTimeout(drainQueue,1500);addEventListener('online',drainQueue);
  await applyDone();
  if(new URLSearchParams(location.search).get('review')==='last'&&state.lastReview){reviewList(state.lastReview);$('examResultsStats').replaceChildren();openView('examResults')}
 }catch(error){
  $('examPoolInfo').textContent='Η τράπεζα εξετάσεων δεν φορτώθηκε. Δοκίμασε ενημέρωση εφαρμογής ή έλεγχο σύνδεσης.';
  $('examStart').disabled=true;$('examResume').hidden=true;
 }
}
init();
})();
