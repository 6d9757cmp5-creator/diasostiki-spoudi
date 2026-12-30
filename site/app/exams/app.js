'use strict';
const BANK_URL='official_questions.json', STORAGE='ekab-eoppep-official-v15';
const $=selector=>document.querySelector(selector);
let bank=[], state={}, pool=[], index=-1, shownAnswer=false;
const additionalIds=new Set();
const lockedThisRun=new Set(), gradedFeedback=new Map();
const review=window.EkabTheoryReview;
const selectedChoices=new Map();
const positionTools=import('../../tools/exam-sim/answer-position.mjs?v=1').catch(()=>null);
let storedRun=null,runStart=Date.now(),positions=null,draftCursor=null;
let practiceReading;
function attachPracticeNote(q,passage){
 const signal=practiceReading?.signal;
 if(!signal||signal.aborted||!/^EOP-[AB]-[0-9]{3}$/.test(q.id))return;
 void import('./practice-notes.mjs?v=8').then(m=>m.practiceNote(q.id,passage,signal)).catch(()=>{});
}
function leaveDraft(){
 practiceReading?.abort();
 draftCursor?.remember();
 draftCursor?.stop();
 draftCursor=null;
}
function restoreDraft(q){
 // A filtered or shuffled run can change the order of its questions.
 const slot=bank.indexOf(q);
 if(!positions||slot<0)return;
 const point={startedAt:runStart,at:slot,topics:bank};
 draftCursor=positions.answerPosition(SESSION_KEY,point,$('#draft'));
 draftCursor.restore();
}
function resetReview(){
 leaveDraft();
 runStart=Date.now();
 lockedThisRun.clear();
 gradedFeedback.clear();
 selectedChoices.clear();
 storedRun=null;
}
let gradingPending=false;
const scheduler=window.EkabStudyScheduler;
if(!scheduler)throw new Error('Δεν φορτώθηκε ο προγραμματισμός επαναλήψεων. Ενημέρωσε την εφαρμογή.');
let catalogSelectedId=null;
let eoppepSos=null,eoppepSosPromise=null;
// Tie the report to the displayed entry, even after moving away from a deep link.
function setReportQuestion(heading,q){
 heading.textContent=q.question;
 heading.dataset.reportQuestion=q.id;
 let button=document.getElementById(heading.id+'Report');
 if(!button){
  button=document.createElement('button');
  button.id=heading.id+'Report';
  button.type='button';
  button.className='pill-button';
  button.title='Αναφορά λάθους';
  button.textContent='Λάθος εδώ;';
  button.style.minHeight='44px';
  button.style.textDecoration='underline';
  button.style.textUnderlineOffset='3px';
  button.addEventListener('click',async()=>{
   const question=heading.dataset.reportQuestion;
   try{
    const {openReport}=await import('../../services/report/report.mjs?v=3');
    if (heading.dataset.reportQuestion !== question || !heading.getClientRects().length) return;
    button.textContent='Λάθος εδώ;';
    delete button.dataset.reportRetry;
    openReport('',{question});
   }catch{button.dataset.reportRetry='1';button.textContent='Δοκίμασε ξανά'}
  });
  const tools=document.createElement('span');
  tools.className='practice-question-tools';
  tools.append(button);
  $('#qcount').after(tools);
 }
 button.setAttribute('aria-label','Λάθος εδώ; Αναφορά για την ερώτηση '+q.id);
}
function refreshCatalogActions(id){
 void import('../study/catalog-actions.mjs?v=2').then(m=>{
  if(catalogSelectedId===id)m.paintCatalog(id);
 }).catch(()=>{
  if(catalogSelectedId!==id||document.querySelector('#catalogReaderContent [data-actions-error]'))return;
  const status=document.createElement('p');
  status.dataset.actionsError='';
  status.setAttribute('role','status');
  status.textContent='Δεν φορτώθηκαν οι ενέργειες κειμένου. Δοκίμασε ανανέωση.';
  $('#catalogReaderContent').append(status);
 });
}
// Render emphasis as text nodes only. Retain the original delimiters in
// textContent so old note excerpts and selection offsets stay valid.
function renderPublishedText(host,text){
 const parts=text.split('**');
 host.textContent=parts[0];
 for(let i=1;i<parts.length;i++){
  const delimiter=document.createElement('span');
  delimiter.hidden=true;
  delimiter.textContent='**';
  host.append(delimiter);
  if(i%2===1&&i+1<parts.length){
   const emphasis=document.createElement('strong');
   emphasis.textContent=parts[i];
   host.append(emphasis);
  }else host.append(parts[i]);
 }
}
function renderReadySos(questionId){
 const host=$('#catalogReaderReadySos');if(!host)return;
 host.replaceChildren();
 if(!eoppepSos){host.textContent='Φόρτωση έτοιμων SOS…';return}
 const entry=eoppepSos.get(questionId);
 const question=bank.find(q=>q.id===questionId);
 if(!question){host.textContent='Δεν βρέθηκε η ερώτηση.';return}
 const source=String(question.answer||'').replace(/\s+/g,' ').trim();
 const listed=entry?.points||[];
 // If another scientific review edited the official answer, never display stale SOS.
 const exact=listed.length>0&&listed.every(point=>source.includes(point));
 let points=exact?listed:source.split(/(?<=[.!?;])\s+(?=[Α-ΩΆΈΉΊΌΎΏA-Zα-ωάέήίόύώ0-9(«])/u).map(s=>s.trim()).filter(s=>s.length>=16).slice(0,4);
 if(!points.length&&source)points=[source];
 if(!points.length){host.textContent='Δεν υπάρχει ακόμη διαθέσιμη ενδεικτική απάντηση για SOS.';return}
 const list=document.createElement('ul');
 for(const point of points){
  const li=document.createElement('li');
  const text=document.createElement('span');
  text.id='catalogSos'+(list.childElementCount+1);
  text.dataset.sosText='';
  renderPublishedText(text,point);
  li.append(text);
  list.append(li);
 }
 host.append(list);
 if(!exact){const note=document.createElement('p');note.className='small muted';note.textContent='Οι υποδείξεις SOS ενημερώθηκαν σύμφωνα με το νεότερο εκπαιδευτικό περιεχόμενο.';host.append(note)}
}
function loadReadySos(questionId){
 renderReadySos(questionId);
 if(eoppepSos)return;
 if(!eoppepSosPromise)eoppepSosPromise=fetch('eoppep-sos.json').then(r=>{if(!r.ok)throw Error('SOS HTTP '+r.status);return r.json()}).then(json=>{if(json.count!==314||json.items?.length!==314)throw Error('SOS inventory mismatch');eoppepSos=new Map(json.items.map(x=>[x.id,x]));return eoppepSos}).catch(err=>{eoppepSosPromise=null;console.warn('SOS',err);const host=$('#catalogReaderReadySos');if(host)host.textContent='Τα έτοιμα SOS δεν φορτώθηκαν. Δοκίμασε ενημέρωση της εφαρμογής.'});
 eoppepSosPromise.then(()=>{if(eoppepSos&&catalogSelectedId===questionId){renderReadySos(questionId);refreshCatalogActions(questionId)}});
}

const progressStore=review.progressStore(STORAGE,additionalIds);
function editProgress(change){
 const result=progressStore.edit(latest=>{
  state=latest;
  return change();
 });
 if(result.saved)window.dispatchEvent(new Event('ekab:progress-changed'));
 return result.value;
}
function editQuestion(q,change){return editProgress(()=>change(st(q)))}
function visit(q){
 return editQuestion(q,s=>{s.seen=(Number(s.seen)||0)+1;return s});
}
function st(q){return state[q.id]||(state[q.id]={seen:0,weak:0,selfCorrect:0,selfAttempts:0,streak:0,draft:''})}
function qSourceLink(q){return `eoppep-source.pdf#page=${Number(q.page)||1}`}
function addLink(parent,href,label){if(typeof href!=='string'||!/^https:\/\//i.test(href)&&!/^eoppep-source\.pdf(?:#page=\d+)?$/.test(href))return null;const a=document.createElement('a');a.href=href;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';parent.append(a);return a}
const groupLetter=g=>({A:'Α',B:'Β'})[g]||g;
function hasDocumentedReview(q){return Boolean(q.sourceChecked||q.reviewAudit20261026||q.reviewAudit20261026Followup||q.finalAudit20261026||q.webResearch20261026)}
function scoped(){const qtype=$('#qtype')&&!$('#qtypeField').hidden?$('#qtype').value:'written',group=$('#group').value,topic=$('#topic').value,status=$('#statusFilter').value,find=$('#search').value.trim().toLocaleLowerCase('el');return bank.filter(q=>(qtype==='mixed'||(qtype==='mcq')===(q.group==='S'))&&(group==='all'||q.group==='S'||q.group===group)&&(topic==='all'||q.studyTopic===topic)&&(status==='all'||(status==='directly_checked'&&Boolean(q.sourceChecked))||(status==='documented_review'&&hasDocumentedReview(q))||(status==='passage_check_pending'&&q.sourceReview?.status==='citation_indexed_pending_passage_check')||q.answerStatus===status)&&(!find||q.question.toLocaleLowerCase('el').includes(find)||q.id.toLowerCase().includes(find)))}
function labelStatus(q){const status=q.sourceReview?.status;if(status==='documented_source_check')return 'Απάντηση · καταγεγραμμένος έλεγχος πηγής ⓘ';if(status==='historical_targeted_review')return 'Απάντηση · ιστορική ανασκόπηση ⓘ';if(status==='citation_indexed_pending_passage_check')return 'Απάντηση με πηγή ⓘ';if(hasDocumentedReview(q))return 'Απάντηση · ιστορικό ανασκόπησης ⓘ';return 'Εκπαιδευτική απάντηση · δείτε την τεκμηρίωση ⓘ'}
// A question is learned only after successful recalls on separate dates.
function learning(q){return scheduler.evaluate(state[q.id])}
function isStudied(q){return learning(q).studied}
function isRead(q){return typeof state[q.id]?.readCompletedAt==='string'&&Number.isFinite(Date.parse(state[q.id].readCompletedAt))}
function isMastered(q){return learning(q).mastered}
function needsReview(q){const s=state[q.id];return Boolean(s&&scheduler.isDue(s))}
function renderDueToday(){
 const container=$('#dueTodayList'),count=$('#dueTodayCount');
 if(!container||!count)return;
 const due=bank.filter(needsReview).sort((a,b)=>{
  const x=state[a.id]||{},y=state[b.id]||{};
  return (Number(y.weak)||0)-(Number(x.weak)||0)||Date.parse(x.nextReviewAt||'9999-01-01')-Date.parse(y.nextReviewAt||'9999-01-01');
 });
 count.textContent=String(due.length);
 container.replaceChildren();
 if(!due.length){const p=document.createElement('p');p.className='small muted';p.textContent='Δεν υπάρχουν προγραμματισμένες επαναλήψεις τώρα. Όταν απαντάς σωστά ή δυσκολεύεσαι, η εφαρμογή θα σου προτείνει πότε να επανέλθεις.';container.append(p);return}
 for(const q of due.slice(0,8)){
  const button=document.createElement('button');button.type='button';button.className='due-item';
  const preview=q.question.length>105?q.question.slice(0,105)+'…':q.question;
  button.textContent=`Ομάδα ${groupLetter(q.group)} · ${q.number} — ${preview}`;
  button.addEventListener('click',()=>openScheduledQuestion(q.id));
  container.append(button);
 }
 if(due.length>8){const more=document.createElement('p');more.className='small muted';more.textContent=`Εμφανίζονται οι 8 πιο επείγουσες από ${due.length} εκκρεμείς επαναλήψεις.`;container.append(more)}
}
function updateMetrics(){
 $('#seenCount').textContent=bank.filter(isStudied).length;
  $('#readCount').textContent=String(bank.filter(isRead).length);
 $('#allCount').textContent=bank.length;
 $('#verifiedCount').textContent=bank.filter(q=>q.answerStatus==='reviewed_educational').length;
 const old=bank.filter(q=>{const s=state[q.id];return s&&(s.selfCorrect||0)>0&&!(Array.isArray(s.reviewHistory)&&s.reviewHistory.length)}).length;
 const oldNotice=$('#legacyProgressNotice');
 if(oldNotice){oldNotice.hidden=old===0;oldNotice.textContent=old?`${old} ερωτήσεις έχουν παλαιότερες σωστές προσπάθειες χωρίς ημερομηνίες. Το ιστορικό διατηρείται, αλλά δεν θεωρείται αυτόματα επιτυχία με χρονική απόσταση.`:''}
 const target=$('#groupProgress');target.replaceChildren();
 for(const [g,title] of [['A','Γενικές Ερωτήσεις'],['B','Ειδικές Ερωτήσεις']]){
  const items=bank.filter(q=>q.group===g),studied=items.filter(isStudied).length,opened=items.filter(q=>(state[q.id]?.seen||0)>0).length,mastered=items.filter(isMastered).length,weak=items.filter(needsReview).length;
  const percent=items.length?Math.round(100*studied/items.length):0;
  const node=document.createElement('div');node.className='progress-row';
  const top=document.createElement('div');top.className='line';
  const name=document.createElement('strong');name.textContent=`Ομάδα ${groupLetter(g)} · ${title}`;
  const label=document.createElement('strong');label.textContent=percent+'%';top.append(name,label);
  const progress=document.createElement('div');progress.className='bar';progress.setAttribute('role','progressbar');
  progress.setAttribute('aria-label',`Μελετημένες ερωτήσεις ομάδας ${g}`);
  progress.setAttribute('aria-valuenow',studied);progress.setAttribute('aria-valuemax',items.length);progress.setAttribute('aria-valuemin','0');
  const fill=document.createElement('span');fill.style.width=percent+'%';progress.append(fill);
  const detail=document.createElement('div');detail.className='detail';
  const left=document.createElement('span');left.textContent=`${studied} / ${items.length} μελετημένες · ${opened} ανοιγμένες`;
  const right=document.createElement('span');right.textContent=`${mastered} εμπεδωμένες · ${weak} για επανάληψη`;
  detail.append(left,right);node.append(top,progress,detail);target.append(node);
 }
 const bytopic=$('#topicProgress');bytopic.replaceChildren();
 for(const topic of [...new Set(bank.map(q=>q.studyTopic))].sort((a,b)=>a.localeCompare(b,'el'))){
  const subset=bank.filter(q=>q.studyTopic===topic),studied=subset.filter(isStudied).length,opened=subset.filter(q=>(state[q.id]?.seen||0)>0).length,mastered=subset.filter(isMastered).length,weak=subset.filter(needsReview).length;
  const percent=subset.length?Math.round(100*studied/subset.length):0;
  const wrap=document.createElement('div');wrap.className='topic-row';
  const title=document.createElement('div');title.className='title';title.textContent=topic;
  const details=document.createElement('div');details.className='detail';
  details.textContent=`${studied}/${subset.length} μελετημένες (${percent}%) · ${opened} ανοιγμένες · ${mastered} εμπεδωμένες · ${weak} για επανάληψη`;
  wrap.append(title,details);bytopic.append(wrap);
 }
 renderDueToday();
}
function updateMatches(){$('#matches').textContent=`${scoped().length} ερωτήσεις με αυτές τις επιλογές`}
function shuffle(list){return list.map(q=>({q,r:Math.random()})).sort((a,b)=>a.r-b.r).map(x=>x.q)}
function makePool(all=scoped()){
 const mode=$('#order').value;
 if(mode==='number')return all;
 // Smart order: the shared learning model (ability θ, Bayes posterior × memory) puts first the questions closest to
 // ~70% chance of a correct answer, the ones being forgotten and new ones, balanced between the two groups.
 if(mode==='smart'&&window.EkabLearningModel){const M=window.EkabLearningModel,items=M.eoppepItems(all.map(q=>q.id),state),byId=new Map(all.map(q=>[q.id,q])),ab=M.ability(M.eoppepItems(bank.map(q=>q.id),state));return M.orderAdaptive(items,{theta:ab.theta,se:ab.se,ability:ab}).map(it=>byId.get(it.id))}
 if(mode==='weak')return all.slice().sort((a,b)=>Number(needsReview(b))-Number(needsReview(a))||(st(b).weak*4-st(b).streak*2)-(st(a).weak*4-st(a).streak*2));
 const unseen=all.filter(q=>!st(q).seen),due=all.filter(q=>st(q).seen&&needsReview(q)),practicing=all.filter(q=>st(q).seen&&!isStudied(q)&&!needsReview(q)),learned=all.filter(q=>isStudied(q)&&!needsReview(q));
 return [...shuffle(unseen),...shuffle(due).sort((a,b)=>(st(b).weak||0)-(st(a).weak||0)),...shuffle(practicing),...shuffle(learned)];
}
function sourceModal(q){
 const area=$('#sourceDialogContent');area.replaceChildren();
 const text=(str)=>{let p=document.createElement('p');p.textContent=str;area.append(p);return p};
 text(`Πρωτότυπη ερώτηση: ΕΟΠΠΕΠ, Ομάδα ${groupLetter(q.group)}, αριθμός ${q.number}, σελίδα ${q.page} του 18σέλιδου καταλόγου.`);
 const base=document.createElement('p');addLink(base,qSourceLink(q),'Άνοιγμα πρωτότυπου PDF στην αντίστοιχη σελίδα');area.append(base);
 if(q.answerStatus==='reviewed_educational'){
  text(hasDocumentedReview(q)?'Υπάρχει παλαιότερη καταγεγραμμένη στοχευμένη ανασκόπηση, διαφορετικού βάθους και πιθανώς με επιφυλάξεις. Αυτό δεν αποτελεί επίσημη απάντηση ή ανεξάρτητη επιστημονική πιστοποίηση.':'Υπάρχει εκπαιδευτική απάντηση με βιβλιογραφικό σύνδεσμο, αλλά δεν υπάρχει ξεχωριστή καταγραφή στοχευμένης ανασκόπησης για το συγκεκριμένο θέμα. Αυτό δεν αποδεικνύει ότι κανείς δεν το διάβασε παλιότερα.');
 }else{
  text('Η απάντηση είναι ΠΡΟΣΧΕΔΙΟ σε εκκρεμή επιστημονικό έλεγχο και δεν βαθμολογείται.');
 }
 if(q.sourceReview){const titles={documented_source_check:'Καταγεγραμμένος έλεγχος πηγής',historical_targeted_review:'Παλαιότερη στοχευμένη ανασκόπηση',citation_indexed_pending_passage_check:'Πηγή καταχωρισμένη — εκκρεμεί επαλήθευση σχετικού χωρίου'};text('Ατομική καρτέλα τεκμηρίωσης: '+(titles[q.sourceReview.status]||'Καταγραφή πηγής'));text(q.sourceReview.reviewNote||'');if(q.sourceReview.sourceKind?.startsWith('γενική'))text('Σημείωση: η παρούσα παραπομπή είναι γενική και χρειάζεται ακριβέστερη υποενότητα.');text('Ο έλεγχος δεν αποτελεί επίσημη λύση ή κλινική πιστοποίηση.');}
 if(q.sourceUrl){const p=document.createElement('p');addLink(p,q.sourceUrl,'Άνοιγμα βιβλιογραφικής πηγής');area.append(p)}
 if(q.sourceLocation)text(`Παραπομπή: ${q.sourceLocation}`);
 if(q.sourceChecked)text(`Καταγραφή ελέγχου: ${q.sourceChecked}`);
 if(q.reviewAudit20261026?.finding)text(`Παλαιότερος στοχευμένος έλεγχος: ${q.reviewAudit20261026.finding}`);
 if(q.reviewAudit20261026Followup?.finding)text(`Επανέλεγχος: ${q.reviewAudit20261026Followup.finding}`);
 if(q.finalAudit20261026?.finding)text(`Τελική επανεξέταση: ${q.finalAudit20261026.finding}`);
 if(q.webResearch20261026?.qualification)text(`Διευκρίνιση: ${q.webResearch20261026.qualification}`);
 if(q.reviewNote)text(`Σημείωση επιστημονικού ελέγχου: ${q.reviewNote}`);
 if(q.answerProvenance)text(q.answerProvenance);
 $('#sourceDialog').showModal();
}
function showHome(){leaveDraft();if(new URLSearchParams(location.search).get('section')==='practice'||new URLSearchParams(location.search).get('mode')==='exam'){showExam();return;}$('#homeView').classList.remove('hidden');$('#examView').classList.add('hidden');updateMetrics();window.scrollTo({top:0,behavior:'smooth'})}
function showExam(){offerSession();resetReview();$('#homeView').classList.add('hidden');$('#examView').classList.remove('hidden');$('#setup').classList.remove('hidden');$('#study').classList.add('hidden');updateMatches();window.scrollTo({top:0,behavior:'smooth'})}
function offerTopicChange(container){
 const route=new URLSearchParams(location.search);
 if(route.get('quick')!=='1'&&route.get('resume')!=='1')return;
 const button=$('#quickTopic')||document.createElement('button');
 button.id='quickTopic';button.type='button';button.className='btn secondary';
 button.textContent='Αλλαγή θέματος';
 button.onclick=()=>{
  if(gradingPending)return;
  leaveDraft();
  offerSession();
  $('#study').classList.add('hidden');
  $('#setup').classList.remove('hidden');
  $('#topic').focus({preventScroll:true});
  $('#topic').scrollIntoView({block:'center',behavior:'instant'});
 };
 container.prepend(button);
}
// A mixed sequence can switch renderers before the regular question is drawn.
function resetQuestionSources(){
 $('#examReferences').open=false;
 $('#examReferences .compact-sources-body').replaceChildren();
 $('#sourceLine').replaceChildren();
 $('#qOriginal').removeAttribute('href');
 $('#sourceDialogContent').replaceChildren();
 $('#supplementaryPanel details.compact-sources')?.remove();
}
function present(resuming=false){
 leaveDraft();
 resetQuestionSources();
 if(!pool.length){$('#study').classList.add('hidden');$('#setup').classList.remove('hidden');return}
 const q=pool[index];
 if(q.supplementary){
  if(!resuming)rememberSession();
  window.EkabAdditionalQuestion(q,index+1,pool.length,advance,{
   selected:selectedChoices.get(q.id),
   onAnswer(value){selectedChoices.set(q.id,value);saveReview()}
  });
  offerTopicChange($('#supplementaryPanel'));
  $('#study').scrollIntoView({block:'start'});
  return;
 }
 offerTopicChange($('#study'));
 delete $('#study').dataset.supplementary;const extraPanel=$('#supplementaryPanel');if(extraPanel)extraPanel.hidden=true;
 const s=resuming?st(q):visit(q);
 updateMetrics();shownAnswer=false;
 $('#eoppepAIResult').hidden=true;$('#eoppepGradeAI').disabled=false;$('#eoppepGradeAI').hidden=false;$('#showAnswer').hidden=false;$('#showAnswer').disabled=false;$('#eoppepGradeAI').textContent='Υποβολή αξιολόγησης';
 $('#qmeta').textContent=`Ομάδα ${groupLetter(q.group)} · Θέμα ${q.number}`;
 $('#reviewFeedback').textContent='';
 $('#qOriginal').href=qSourceLink(q);
 $('#qcount').textContent=`${index+1} / ${pool.length}`;
 if(!resuming)rememberSession();
 $('#qstatus').textContent=labelStatus(q);
 $('#qstatus').classList.toggle('review',q.answerStatus==='editorial_review_needed');
 setReportQuestion($('#qtitle'),q);
 practiceReading=new AbortController();
 attachPracticeNote(q,$('#qtitle'));
 $('#solution').replaceChildren();
 $('#qtopic').textContent=q.studyTopic+' · βοηθητική θεματική';
 $('#draft').value=s.draft||'';$('#draft').readOnly=lockedThisRun.has(q.id);
 restoreDraft(q);
 $('#answerPanel').classList.add('hidden');$('#assessment').classList.add('hidden');$('#prev').disabled=index===0;
 if(lockedThisRun.has(q.id)){
  showAnswer();lockExamAnswer();
  const previous=gradedFeedback.get(q.id);
  if(previous&&window.EkabAIGrade)window.EkabAIGrade.render($('#eoppepAIResult'),previous);
 }
 $('#study').scrollIntoView({behavior:'smooth',block:'start'});
}
function lockExamAnswer(){
 $('#draft').readOnly=true;
 $('#eoppepGradeAI').disabled=true;$('#eoppepGradeAI').hidden=true;
 $('#showAnswer').disabled=true;$('#showAnswer').hidden=true;
 $('#assessment').classList.add('hidden');
}
function showAnswer(){
 const q=pool[index];
 shownAnswer=true;
 $('#answerPanel').classList.remove('hidden');
 const known=q.answerStatus==='reviewed_educational',draft=q.answerStatus==='editorial_review_needed';
 const solution=$('#solution');
 solution.classList.toggle('hidden',!(known||draft));
 solution.classList.toggle('review',!known);
 $('#nosolution').classList.toggle('hidden',known||draft);
 $('#assessment').classList.toggle('hidden',!known);
 if((known||draft)&&!solution.firstChild){
  const passage=document.createElement('span');
  passage.id='solutionText';
  renderPublishedText(passage,q.answer||'');
  solution.replaceChildren((known?'Ενδεικτική εκπαιδευτική απάντηση — όχι επίσημη λύση:\n\n':'ΠΡΟΣΧΕΔΙΟ — σε ειδικό έλεγχο, χωρίς βαθμολογία:\n\n'),passage);
  if(q.answer)attachPracticeNote(q,passage);
 }
 const p=$('#sourceLine');
 p.replaceChildren();
 if(!addLink(p,q.sourceUrl,'Βιβλιογραφική πηγή'))p.textContent='Πηγή μη διαθέσιμη';
}
function assess(result){
 const q=pool[index];if(!q||!shownAnswer||q.answerStatus!=='reviewed_educational')return;
 const outcome=editQuestion(q,s=>scheduler.record(s,result));
 (window.__ekabLearnQ||=[]).push({e:'question_result',p:{q_id:String(q.id),verdict:result==='assisted'?'partial':result,source:'eoppep_theory'}});
 updateMetrics();
 $('#assessment').classList.add('hidden');
 const label=result==='correct'?'Ανάκληση χωρίς βοήθεια':result==='assisted'?'Χρειάστηκα βοήθεια':'Δεν το θυμήθηκα';
 const next=outcome.nextReviewAt?scheduler.dateLabel(outcome.nextReviewAt):'';
 $('#reviewFeedback').textContent=`${label} καταχωρίστηκε.${next?' Επόμενη επανάληψη: '+next+'.':''}`;
}
function openScheduledQuestion(questionId){
 $('#group').value='all';$('#statusFilter').value='all';$('#topic').value='all';$('#search').value='';$('#order').value='weak';
 const due=bank.filter(needsReview);
 pool=due.length?due:bank.slice();
 index=pool.findIndex(q=>q.id===questionId);
 if(index<0){pool=bank.slice();index=pool.findIndex(q=>q.id===questionId)}
 if(index<0)return;
 showExam();$('#setup').classList.add('hidden');$('#study').classList.remove('hidden');present();
}
// R4-66: the practice run (which questions, which one) is kept for 12 hours so a reload after a phone call puts the user back on the same question.
const SESSION_KEY='ekab.eoppep.session.v1';
function persistRun(data){
 const raw=JSON.stringify({...data,at:Date.now(),startedAt:runStart,context:review.context(),
  review:review.snapshot(pool,selectedChoices,lockedThisRun,gradedFeedback)});
 localStorage.setItem(SESSION_KEY,raw);
 storedRun=raw;
}
function rememberSession(){
 try{
  // A second tab may have started a different run while this one was open.
  if(storedRun&&(localStorage.getItem(SESSION_KEY)!==storedRun||!review.current(JSON.parse(storedRun))))return;
  persistRun({ids:pool.map(q=>q.id),i:index,group:$('#group').value,qtype:$('#qtype')?.value,
   topic:$('#topic').value,status:$('#statusFilter').value,order:$('#order').value});
 }catch{/* Optional device storage. */}
}
function saveReview(){
 if(storedRun)rememberSession();
}
function hasStoredSession(){
 try{return Boolean(localStorage.getItem(SESSION_KEY))}catch{return false}
}
function savedSession(){
 try{
  const raw=localStorage.getItem(SESSION_KEY);
  const sv=JSON.parse(raw||'null');
  if(!sv||!Array.isArray(sv.ids)||!review.current(sv))return null;
  if(!Number.isInteger(sv.i)||sv.i<0||sv.i>=sv.ids.length||sv.ids.length>bank.length)return null;
  const byId=new Map(bank.map(q=>[q.id,q])),list=sv.ids.map(id=>byId.get(id));
  if(list.some(q=>!q)||new Set(sv.ids).size!==list.length)return null;
  const groups=new Set(list.filter(q=>!q.supplementary).map(q=>q.group));
  const group=['A','B','all'].includes(sv.group)?sv.group:groups.size===1?[...groups][0]:'all';
  const qtype=['written','mixed','mcq'].includes(sv.qtype)?sv.qtype:!groups.size?'mcq':list.some(q=>q.supplementary)?'mixed':'written';
  const choice=(id,value,fallback)=>[...$(id).options].some(o=>o.value===value)?value:fallback;
  return {list,index:sv.i,raw,startedAt:Number.isSafeInteger(sv.startedAt)?sv.startedAt:sv.at,review:sv.review,group,qtype,
   topic:choice('#topic',sv.topic,'all'),status:choice('#statusFilter',sv.status,'all'),order:choice('#order',sv.order,'smart')};
 }catch{return null}
}
function offerSession(){
 $('#resumeTheory')?.remove();
 const session=savedSession();
 if(!session)return;
 const button=document.createElement('button');
 button.type='button';button.className='btn secondary';button.id='resumeTheory';
 $('#setup h2').after(button);
 button.textContent='Συνέχισε · ερώτηση '+(session.index+1)+' από '+session.list.length;
 button.onclick=()=>{
  const latest=savedSession();
  if(latest?.raw!==session.raw){offerSession();return}
  resumeSession(latest);
 };
}
function resumeSession(session){
 if(!session){
  const nav=performance.getEntriesByType?.('navigation')?.[0]?.type;
  if(nav!=='reload'&&nav!=='back_forward')return false;
  session=savedSession();
 }
 if(!session)return false;
 pool=session.list;index=session.index;
 // Restore only selections from the available options. Free text stays out of storage.
 $('#search').value='';
 for(const [id,value] of Object.entries({group:session.group,qtype:session.qtype,topic:session.topic,statusFilter:session.status,order:session.order})){
  const input=$('#'+id);
  if(input){input.value=value;input.dispatchEvent(new Event('change'))}
 }
 showExam();
 leaveSearchResult();
 storedRun=session.raw;
 runStart=session.startedAt;
 review.restore(pool,session.review,selectedChoices,lockedThisRun,gradedFeedback);
 $('#setup').classList.add('hidden');$('#study').classList.remove('hidden');
 present(true);
 return true;
}
function advance(n){
 index+=n;
 if(index>=pool.length){
  // Reorder only the active set. Rebuilding from the form loses searches after reload.
  const active=new Set(pool.map(q=>q.id));
  pool=makePool(bank.filter(q=>active.has(q.id)));
  selectedChoices.clear();
  index=0;
 }
 if(index<0)index=0;
 present();
}
// The 314-question catalog is a READER, not the exam/self-assessment flow.
// Read-only 314-question catalog. Page results so the bottom is never clipped.
let allQuestionsRendered=false,catalogVisibleLimit=24;
function normalizeCatalogText(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ')}
function renderAllQuestions(){
 const host=$('#allQuestionsList');
 if(!host||allQuestionsRendered)return;
 if(!bank.length){host.textContent='Φόρτωση ερωτήσεων…';return}
 host.replaceChildren();
 for(const group of ['A','B']){
  const heading=document.createElement('h3');heading.className='all-questions-heading';
  heading.textContent=group==='A'?'Ομάδα Α · Γενικές (105)':'Ομάδα Β · Ειδικές (209)';
  host.append(heading);
  const list=document.createElement('ol');list.className='all-questions-group';
  for(const q of bank.filter(q=>q.group===group).sort((x,y)=>Number(x.number)-Number(y.number))){
   const li=document.createElement('li'),button=document.createElement('button');
   button.type='button';button.className='all-question-item';
   button.dataset.questionId=q.id;button.dataset.group=q.group;
   button.textContent=String(q.number)+'. '+q.question;
   button.addEventListener('click',()=>openCatalogQuestion(q.id));
   li.append(button);list.append(li);
  }
  host.append(list);
 }
 allQuestionsRendered=true;filterCatalog();
}
function filterCatalog(){
 const q=normalizeCatalogText($('#catalogSearch')?.value||'').trim();
 const group=$('#catalogGroupFilter')?.value||'all';
 const root=$('#allQuestionsList');if(!root)return;
 const all=[...root.querySelectorAll('.all-question-item')];
 let total=0,visible=0;
 for(const btn of all){
  const matches=(group==='all'||btn.dataset.group===group)&&(!q||q.split(/\s+/).every(w=>normalizeCatalogText(btn.textContent).includes(w)));
  if(matches){total++;const show=total<=catalogVisibleLimit;btn.parentElement.hidden=!show;if(show)visible++}
  else btn.parentElement.hidden=true;
 }
 for(const heading of root.querySelectorAll('.all-questions-heading')){
  const list=heading.nextElementSibling;
  heading.hidden=!Array.from(list?.children||[]).some(li=>!li.hidden);
 }
 const count=$('#catalogResultInfo');if(count)count.textContent=total?`Εμφανίζονται ${visible} από ${total} αποτελέσματα · κύλισε τη σελίδα για τα υπόλοιπα.`:'Δεν βρέθηκε αντίστοιχη ερώτηση.';
 const more=$('#catalogMore');if(more){more.hidden=total<=catalogVisibleLimit;more.textContent=`Εμφάνιση ${Math.min(24,total-catalogVisibleLimit)} ακόμη ερωτήσεων`;}
 updateCatalogReaderNavigation();
}
// Catalog navigation uses the same group/search filters as the visible question list.
// Pagination only limits rendering; it must not block moving to later matches.
function catalogNavigationSequence(){
 const group=$('#catalogGroupFilter')?.value||'all';
 const terms=normalizeCatalogText($('#catalogSearch')?.value||'').trim().split(/\s+/).filter(Boolean);
 const buttons=Array.from(document.querySelectorAll('#allQuestionsList .all-question-item'));
 const matching=buttons.filter(btn=>(group==='all'||btn.dataset.group===group)&&terms.every(term=>normalizeCatalogText(btn.textContent).includes(term)));
 const candidates=matching.map(btn=>btn.dataset.questionId);
 if(catalogSelectedId&&candidates.includes(catalogSelectedId))return candidates;
 // A direct link or changed filter must never trap the reader outside the catalog.
 return buttons.map(btn=>btn.dataset.questionId);
}
function updateCatalogReaderNavigation(){
 const prev=$('#catalogReaderPrevious'),next=$('#catalogReaderNext');
 if(!prev||!next)return;
 const sequence=catalogNavigationSequence();
 const current=sequence.indexOf(catalogSelectedId);
 prev.disabled=current<=0;
 next.disabled=current<0||current>=sequence.length-1;
}
function moveCatalogQuestion(direction){
 if(!catalogSelectedId)return;
 const sequence=catalogNavigationSequence(),position=sequence.indexOf(catalogSelectedId);
 const nextId=sequence[position+direction];
 if(!nextId)return;
 // Make a matching question visible in the catalog even beyond the first 24 results.
 const nextIndex=sequence.indexOf(nextId);
 if(nextIndex>=catalogVisibleLimit){
  catalogVisibleLimit=Math.ceil((nextIndex+1)/24)*24;
  filterCatalog();
 }
 openCatalogQuestion(nextId);
}
function renderCatalogReader(q){
 const reader=$('#catalogReader');if(!reader)return;
 reader.classList.remove('hidden');
 $('#catalogReaderPlaceholder').hidden=true;
 $('#catalogReaderContent').hidden=false;
 $('#catalogReaderNumber').textContent=`Ομάδα ${groupLetter(q.group)} · Ερώτηση ${q.number} / ${q.group==='A'?105:209}`;
 const prompt=$('#catalogReaderQuestion');
 prompt.textContent=q.question;
 prompt.dataset.reportQuestion=q.id;
 for(const node of [prompt,$('#catalogReaderAnswer')]){
  delete node.dataset.catalogPoint;
  node.classList.remove('ls-marked');
 }
 for(const old of document.querySelectorAll('#catalogReaderContent .catalog-actions,#catalogReaderContent [data-actions-error]'))old.remove();
 $('#catalogReaderTopic').textContent=q.studyTopic||'ΕΟΠΠΕΠ · Θεωρία';
 renderPublishedText($('#catalogReaderAnswer'),q.answer||'Δεν υπάρχει καταχωρισμένη απάντηση.');
 loadReadySos(q.id);
 refreshCatalogActions(q.id);
 const caution=$('#catalogReaderCaution');
 caution.textContent=q.answerStatus==='reviewed_educational'?'Ενδεικτική εκπαιδευτική απάντηση, όχι επίσημη λύση ΕΟΠΠΕΠ.':'ΠΡΟΣΟΧΗ: Η ενδεικτική απάντηση παραμένει σε εκπαιδευτικό/επιστημονικό έλεγχο.';
 caution.classList.toggle('review',q.answerStatus!=='reviewed_educational');
 $('#catalogReferences').open=false;
 const sources=$('#catalogReaderSources');sources.replaceChildren();
 const p=document.createElement('p');addLink(p,qSourceLink(q),'Πρωτότυπη ερώτηση στο PDF (σελ. '+(Number(q.page)||1)+')');sources.append(p);
 if(q.sourceUrl){const p2=document.createElement('p');addLink(p2,q.sourceUrl,'Βιβλιογραφική πηγή');sources.append(p2)}
 if(q.sourceLocation){const p3=document.createElement('p');p3.textContent='Παραπομπή: '+q.sourceLocation;sources.append(p3)}
 if(q.reviewNote){const p4=document.createElement('p');p4.textContent='Σημείωση ελέγχου: '+q.reviewNote;sources.append(p4)}
 paintCatalogProgress(q);
 for(const btn of document.querySelectorAll('#allQuestionsList .all-question-item')){
  const active=btn.dataset.questionId===q.id;
  btn.classList.toggle('selected',active);
  btn.setAttribute('aria-pressed',String(active));
 }
 updateCatalogReaderNavigation();
}
function syncField(selector,value){
 const field=$(selector);
 if(field&&field.value!==(value||''))field.value=value||'';
}
function paintCatalogProgress(q){
 syncField('#catalogReaderSosNotes',state[q.id]?.sosNotes);
 syncField('#catalogReaderPersonalNotes',state[q.id]?.readerNotes);
 const read=isRead(q),markRead=$('#catalogReaderMarkRead');
 markRead.textContent=read?'✓ Διαβάστηκε · Αναίρεση':'✓ Σημείωσε ως διαβασμένη';
 markRead.setAttribute('aria-pressed',String(read));
 markRead.classList.toggle('is-read',read);
 const previous=$('#catalogReaderReviewState');
 previous.textContent=needsReview(q)?'Είναι ήδη στη λίστα επανάληψης.':'';
}
function updateCatalogLink(id){
 const url=new URL(location.href);
 if(!url.searchParams.has('question')&&!url.hash.startsWith('#L-e-'))return;
 if(id)url.searchParams.set('question',id);
 else url.searchParams.delete('question');
 if(url.hash.startsWith('#L-e-'))url.hash='';
 try{history.replaceState(history.state,'',url)}catch{ /* History may be disabled. Keep the reader usable. */ }
}
function openCatalogQuestion(questionId,linked=false){
 const q=bank.find(item=>item.id===questionId);
 if(!q)return;
 catalogSelectedId=questionId;
 if(!linked)updateCatalogLink(questionId);
 if(!linked||!location.hash.startsWith('#L-e-')){
  visit(q);
 }
 renderCatalogReader(q);updateMetrics();
 $('#catalogReader').scrollIntoView({behavior:linked?'instant':'smooth',block:'start'});
}
$('#catalogReaderPrevious').addEventListener('click',()=>moveCatalogQuestion(-1));
$('#catalogReaderNext').addEventListener('click',()=>moveCatalogQuestion(1));
$('#catalogReaderMarkRead').addEventListener('click',()=>{
  const q=bank.find(item=>item.id===catalogSelectedId);if(!q)return;
  const undo=isRead(q);
  editQuestion(q,progress=>{
    if(undo)delete progress.readCompletedAt;
    else progress.readCompletedAt=new Date().toISOString();
  });
  renderCatalogReader(q);updateMetrics();
});
$('#catalogReaderClose').addEventListener('click',()=>{
 $('#catalogReaderContent').hidden=true;
 $('#catalogReaderPlaceholder').hidden=false;
 if(!$('#homeView').classList.contains('catalog-open-desktop'))$('#catalogReader').classList.add('hidden');
 if(catalogSelectedId){const btn=Array.from(document.querySelectorAll('#allQuestionsList .all-question-item')).find(x=>x.dataset.questionId===catalogSelectedId);if(btn){btn.classList.remove('selected');btn.setAttribute('aria-pressed','false');btn.focus()}}
 catalogSelectedId=null;
 updateCatalogLink(null);
 delete $('#catalogReaderQuestion').dataset.reportQuestion;
 updateCatalogReaderNavigation();
});
$('#catalogReaderSourceInfo').addEventListener('click',()=>{const q=bank.find(item=>item.id===catalogSelectedId);if(q)sourceModal(q)});
$('#catalogReaderMarkReview').addEventListener('click',()=>{
 const q=bank.find(item=>item.id===catalogSelectedId);if(!q)return;
 editQuestion(q,s=>scheduler.markReview(s));updateMetrics();renderCatalogReader(q);
});
for(const [field,key] of [['#catalogReaderSosNotes','sosNotes'],['#catalogReaderPersonalNotes','readerNotes']]){
 $(field)?.addEventListener('input',()=>{
  const q=bank.find(item=>item.id===catalogSelectedId);if(!q)return;
  editQuestion(q,s=>{s[key]=$(field).value.slice(0,15000)});
 });
}
$('#catalogSearch').addEventListener('input',()=>{catalogVisibleLimit=24;filterCatalog()});
$('#catalogGroupFilter').addEventListener('change',()=>{catalogVisibleLimit=24;filterCatalog()});
$('#catalogMore').addEventListener('click',()=>{catalogVisibleLimit+=24;filterCatalog()});
const allQuestionsPanel=$('#allQuestionsPanel'),allQuestionsToggle=$('#allQuestionsToggle');
if(allQuestionsPanel&&allQuestionsToggle){
 const home=$('#homeView'),reader=$('#catalogReader');
 const originalParent=allQuestionsPanel.parentNode,originalReaderParent=reader.parentNode;
 const listAnchor=document.createComment('catalog-original-position'),readerAnchor=document.createComment('reader-original-position');
 allQuestionsPanel.after(listAnchor);reader.after(readerAnchor);
 const desktop=window.matchMedia('(min-width:960px)');
 function syncCatalogLayout(){
  const aside=desktop.matches&&allQuestionsPanel.open;
  if(aside){
   if(reader.parentNode!==home)home.insertBefore(reader,home.firstChild);
   if(allQuestionsPanel.parentNode!==home)home.insertBefore(allQuestionsPanel,home.querySelector('#topicsFold'));
   reader.classList.remove('hidden');
   if(!catalogSelectedId){$('#catalogReaderContent').hidden=true;$('#catalogReaderPlaceholder').hidden=false}
  }else{
   if(reader.parentNode!==originalReaderParent)originalReaderParent.insertBefore(reader,readerAnchor);
   if(allQuestionsPanel.parentNode!==originalParent)originalParent.insertBefore(allQuestionsPanel,listAnchor);
   if(!catalogSelectedId)reader.classList.add('hidden');
  }
  allQuestionsPanel.classList.toggle('catalog-side-panel',aside);
  home.classList.toggle('catalog-open-desktop',aside);
  allQuestionsToggle.setAttribute('aria-expanded',String(allQuestionsPanel.open));
 }
 desktop.addEventListener('change',syncCatalogLayout);
 allQuestionsPanel.addEventListener('toggle',()=>{if(allQuestionsPanel.open)renderAllQuestions();syncCatalogLayout()});
 allQuestionsToggle.addEventListener('click',()=>{
  allQuestionsPanel.open=!allQuestionsPanel.open;
  if(allQuestionsPanel.open){renderAllQuestions();catalogVisibleLimit=24;filterCatalog()}
  syncCatalogLayout();
  if(allQuestionsPanel.open&&!desktop.matches)allQuestionsPanel.scrollIntoView({behavior:'smooth',block:'start'});
 });
 syncCatalogLayout();
}
$('#openExam').onclick=showExam;$('#goHome').onclick=showHome;
function leaveSearchResult(){
 const url=new URL(location.href);
 if(!url.searchParams.has('exercise'))return;
 url.searchParams.delete('exercise');
 if(url.hash.startsWith('#L-x-'))url.hash='';
 if(url.searchParams.get('view')==='explanation')url.searchParams.delete('view');
 try{history.replaceState(history.state,'',url)}catch{ /* History may be disabled. Keep the reader usable. */ }
}
$('#begin').onclick=()=>{
 if(gradingPending)return;
 clearEstimate();
 pool=makePool();
 if(!pool.length)return updateMatches();
 leaveSearchResult();
 resetReview();
 index=0;
 $('#setup').classList.add('hidden');
 $('#study').classList.remove('hidden');
 present();
};
$('#end').onclick=()=>{
 if(gradingPending)return;
 try{if(localStorage.getItem(SESSION_KEY)===storedRun)localStorage.removeItem(SESSION_KEY)}catch{/* optional */}
 resetReview();
 positions?.clearPosition(SESSION_KEY);
 offerSession();
 $('#study').classList.add('hidden');
 $('#setup').classList.remove('hidden');
 updateMatches();
};
$('#resetFilters').onclick=()=>{$('#group').value='all';$('#statusFilter').value='all';$('#topic').value='all';$('#order').value='smart';$('#search').value='';updateMatches()};
for(const el of ['#group','#qtype','#topic','#order','#statusFilter','#search']){
 $(el)?.addEventListener('input',updateMatches);
 $(el)?.addEventListener('change',updateMatches);
}
$('#draft').oninput=e=>{if(pool[index]){editQuestion(pool[index],s=>{s.draft=e.target.value});draftCursor?.remember()}};
$('#qstatus').onclick=()=>{if(pool[index])sourceModal(pool[index])};
$('#closeDialog').onclick=()=>$('#sourceDialog').close();$('#sourceDialog').onclick=e=>{if(e.target===$('#sourceDialog'))$('#sourceDialog').close()};
$('#eoppepGradeAI').onclick=async ()=>{
 const q=pool[index];if(q?.supplementary)return;const service=window.EkabAIGrade,button=$('#eoppepGradeAI'),output=$('#eoppepAIResult');
 if(!q||!service||gradingPending||lockedThisRun.has(q.id))return;
 if(q.answerStatus!=='reviewed_educational'){output.hidden=false;output.textContent='Η εκπαιδευτική λύση δεν έχει επαληθευτεί. Δεν μπορεί να καταχωριστεί βαθμός.';return}
 const answer=$('#draft').value.trim();
 if(answer.length<3){output.hidden=false;output.textContent='Γράψε πρώτα τη δική σου απάντηση.';return}
 if(shownAnswer){output.hidden=false;output.textContent='Η ενδεικτική λύση έχει ήδη εμφανιστεί. Συνέχισε στην επόμενη ερώτηση.';return}
 const qid=q.id,started=index;
 gradingPending=true;button.disabled=true;button.textContent='Γίνεται αξιολόγηση…';
 $('#draft').readOnly=true;$('#showAnswer').disabled=true;
 output.hidden=false;output.textContent='Ελέγχεται η απάντησή σου…';
 try{
  const result=await service.evaluate({section:'eoppep',questionId:qid,answer});
  if(pool[index]?.id!==qid||index!==started)return;
  state=progressStore.read();
  if(!review.sameDraft(state[qid],answer)){
   syncField('#draft',state[qid]?.draft);
   output.textContent='Η απάντηση άλλαξε. Δεν καταχωρίστηκε βαθμός για το παλιό κείμενο.';
   return;
  }
  showAnswer();
  if(result.verdict==='correct')assess('correct');
  else if(result.verdict==='partial')assess('assisted');
  else if(result.verdict==='incorrect')assess('incorrect');
  // Even an uncertain response ends this attempt without a grade.
  lockedThisRun.add(qid);gradedFeedback.set(qid,result);saveReview();
  service.render(output,result);
  lockExamAnswer();
 }catch(err){
  if(pool[index]?.id!==qid||index!==started)return;
  output.hidden=false;output.className='ai-grading-result ai-grading-unavailable';
  output.textContent=err?.userMessage||'Η αξιολόγηση δεν ολοκληρώθηκε. Η απάντησή σου διατηρείται.';
 }finally{
  gradingPending=false;
  if(pool[index]?.id===qid&&index===started){
   const locked=lockedThisRun.has(qid);
   button.disabled=locked;button.hidden=locked;button.textContent='Υποβολή αξιολόγησης';
   $('#draft').readOnly=locked;$('#showAnswer').disabled=locked;
  }
 }
};
$('#showAnswer').onclick=()=>{
 const q=pool[index];if(!q||gradingPending||lockedThisRun.has(q.id))return;
 showAnswer();lockedThisRun.add(q.id);lockExamAnswer();saveReview();
};$('#markReview').onclick=()=>{const q=pool[index];if(!q)return;editQuestion(q,s=>scheduler.markReview(s));updateMetrics();$('#reviewFeedback').textContent='Σημειώθηκε για επανάληψη.'};
$('#selfCorrect').onclick=()=>{};$('#selfAssisted').onclick=()=>{};$('#selfIncorrect').onclick=()=>{};
$('#next').onclick=()=>advance(1);$('#prev').onclick=()=>advance(-1);
// Older pages may still have the legacy single-section export button.
if ($('#export')) $('#export').onclick=()=>{let blob=new Blob([JSON.stringify({schema:'ekab-official-progress-v19',date:new Date().toISOString(),progress:state},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ekab-eoppep-progress-v19.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
// A search result is a standalone visit. Do not overwrite an unfinished exam.
function openPracticeResult(id){
 const questions=bank.filter(item=>item.supplementary);
 const start=questions.findIndex(item=>item.id===id);
 if(start<0)return false;
 showExam();
 $('#setup').classList.add('hidden');
 $('#study').classList.remove('hidden');
 function render(position){
  const item=questions[position];
  resetQuestionSources();
  window.EkabAdditionalQuestion(item,position+1,questions.length,()=>{
   const next=(position+1)%questions.length;
   const url=new URL(location.href);
   url.searchParams.set('exercise',questions[next].id);
   if(url.hash.startsWith('#L-x-'))url.hash='';
   if(url.searchParams.get('view')==='explanation')url.searchParams.delete('view');
   try{history.replaceState(history.state,'',url)}catch{ /* History may be disabled. Keep the reader usable. */ }
   render(next);
  },new URLSearchParams(location.search).get('view')==='explanation' ? {explanationOnly:true} : review.direct(item));
  const title=$('#supplementaryPanel h2');
  title.tabIndex=-1;
  title.focus({preventScroll:true});
  $('#study').scrollIntoView({block:'start'});
 }
 render(start);
 return true;
}
async function init(){state=progressStore.read();try{const response=await fetch(BANK_URL);if(!response.ok)throw Error('HTTP '+response.status);bank=await response.json();positions=await positionTools;if(bank.length!==314||bank.filter(q=>q.group==='A').length!==105||bank.filter(q=>q.group==='B').length!==209)throw Error('Ασυμφωνία πλήθους επίσημων θεμάτων.')}catch(err){console.error(err);$('#examLoadError').textContent='Δεν φορτώθηκε η επίσημη τράπεζα ερωτήσεων. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.';return}const routeMode=new URLSearchParams(location.search);
 if(routeMode.get('section')==='practice'&&routeMode.get('mode')==='exam'&&!routeMode.has('question')){
  try{
   const response=await fetch('supplementary_exercises.json');if(!response.ok)throw Error('Supplementary bank HTTP '+response.status);
   const extra=await response.json();if(!Array.isArray(extra)||extra.length!==121||extra.some(q=>!q.id||bank.some(o=>o.id===q.id)||!Array.isArray(q.options)||!Number.isInteger(q.answer)||q.answer<0||q.answer>=q.options.length))throw Error('Supplementary inventory mismatch');
   for(const [i,q] of extra.entries()){additionalIds.add(q.id);bank.push({...q,supplementary:true,group:'S',number:i+1,studyTopic:q.category});}
   const qt=$('#qtypeField');if(qt)qt.hidden=false;const want=routeMode.get('type');if(['mixed','written','mcq'].includes(want))$('#qtype').value=want;
  }catch(error){$('#examLoadError').textContent='Δεν φορτώθηκαν οι συμπληρωματικές ασκήσεις. Ανανέωσε τη σελίδα.';console.error(error);return;}
 }
 for(const topic of [...new Set(bank.map(q=>q.studyTopic))].sort((a,b)=>a.localeCompare(b,'el'))){let option=document.createElement('option');option.value=topic;option.textContent=topic;$('#topic').append(option)}const documentedOption=$('#statusFilter option[value="documented_review"]');if(documentedOption)documentedOption.textContent=`Ιστορικό στοχευμένης ανασκόπησης (${bank.filter(hasDocumentedReview).length})`;const directOption=$('#statusFilter option[value="directly_checked"]');if(directOption)directOption.textContent=`Καταγεγραμμένος έλεγχος πηγής / sourceChecked (${bank.filter(q=>Boolean(q.sourceChecked)).length})`;const pendingOption=$('#statusFilter option[value="passage_check_pending"]');if(pendingOption)pendingOption.textContent=`Περιμένουν αντιπαραβολή χωρίου (${bank.filter(q=>q.sourceReview?.status==='citation_indexed_pending_passage_check').length})`;updateMetrics();updateMatches();if($('#allQuestionsPanel')?.open)renderAllQuestions();
 // Global search opens the selected question in the READER, never in exam mode.
 const requested=new URLSearchParams(location.search).get('question');
 if(requested&&/^EOP-[AB]-\d{3}$/.test(requested)&&bank.some(q=>q.id===requested)){
  const catalog=$('#allQuestionsPanel');
  if(catalog){catalog.open=true;renderAllQuestions();requestAnimationFrame(()=>openCatalogQuestion(requested,true));}
 }

 // Shortcuts from the new EOPPEP hub: select reading or active recall.
 if(!requested){
  const route=new URLSearchParams(location.search);
  if(route.has('exercise')&&route.get('type')==='mcq'){
   if(openPracticeResult(route.get('exercise')))return;
   if(route.get('mode')==='exam'){showExam();return}
  }
  if(route.get('mode')==='exam'&&route.get('resume')==='1'){
   const active=savedSession();
   if(active&&(!route.has('group')||route.get('group')===active.group)&&resumeSession(active))return;
  }else if(!route.get('view')&&resumeSession())return;
  const group=['A','B'].includes(route.get('group'))?route.get('group'):'all';
  if(route.get('mode')==='exam'){
   showExam();$('#group').value=group;updateMatches();
   if(route.get('section')==='practice'&&route.get('quick')==='1'){
    const active=savedSession();
    if(active)resumeSession(active);
    else if(!hasStoredSession())$('#begin').click();
   }
  }else if(route.get('view')==='catalog'){
   $('#catalogGroupFilter').value=group;
   const button=$('#allQuestionsToggle');
   if(button&&!$('#allQuestionsPanel').open)button.click();
   else {renderAllQuestions();filterCatalog()}
  }
 }
}
const bankReady=init(); // Service worker registration is managed by updates.js on every page.

// Refresh only the fields in the open reader. Rebuilding the whole article
// would close its references, reset its scroll position and disturb typing.
let metricsTimer;
function reflectProgress(){
 state=progressStore.read();
 if(!bank.length)return;
 const q=bank.find(item=>item.id===catalogSelectedId);
 if(q)paintCatalogProgress(q);
 const current=pool[index];
 if(current&&!current.supplementary&&!lockedThisRun.has(current.id)){
  syncField('#draft',state[current.id]?.draft);
 }
 // Note input in another tab can produce a storage event per keystroke.
 clearTimeout(metricsTimer);
 metricsTimer=setTimeout(updateMetrics,150);
}
window.addEventListener('storage',event=>{
 if(!event.key||event.key===STORAGE)reflectProgress();
});
window.addEventListener('pageshow',reflectProgress);
window.addEventListener('ekab:cloud-applied',reflectProgress);

// One line under each test setting says what it does.
(function(){
 const H={qtype:{mixed:'Ερωτήσεις ανάπτυξης (οι 314 επίσημες) και πολλαπλής επιλογής (121), ανακατεμένες. Κάθε ερώτηση μία φορά.',written:'Οι 314 επίσημες ερωτήσεις: γράφεις απάντηση και τη συγκρίνεις ή ζητάς αξιολόγηση με AI.',mcq:'121 ερωτήσεις πολλαπλής επιλογής με εξήγηση μετά την απάντηση. Δεν μετρούν στην επίσημη πρόοδο.'},
  group:{all:'Και οι δύο ομάδες του επίσημου καταλόγου.',A:'Ομάδα Α: 105 γενικές ερωτήσεις.',B:'Ομάδα Β: 209 ειδικές ερωτήσεις.'},
  order:{smart:'Πρώτα όσες βρίσκεις σωστά περίπου 7 στις 10, όσες αρχίζεις να ξεχνάς και νέες, με βάση την ικανότητά σου.',coverage:'Μετά ακολουθεί επανάληψη όσων έχεις ήδη δει.',number:'Από την πρώτη ερώτηση του επίσημου καταλόγου.',weak:'Όσες σημείωσες για επανάληψη ή απάντησες λάθος.'},
  topic:{all:'Όλες οι θεματικές. Οι θεματικές είναι ταξινόμηση της εφαρμογής, όχι επίσημες.'}};
 for(const id of Object.keys(H)){const s=document.getElementById(id);if(!s)continue;const p=document.createElement('p');p.className='b-opt-help';p.setAttribute('aria-live','polite');s.after(p);
  const upd=()=>{p.textContent=H[id][s.value]||(id==='topic'?'Μόνο ερωτήσεις αυτής της θεματικής.':'')};s.addEventListener('change',()=>{upd();if(typeof updateMatches==='function')updateMatches()});upd()}
})();

function clearEstimate(){
 $('#eoppepMockResult')?.remove();
 const note=$('#eoppepFinishNote');
 if(note)note.textContent='';
}
// Practice test (section=practice): written answers are graded together at the end ("Ολοκλήρωση και αξιολόγηση"),
// one request for the whole run; if every free AI is busy or the student is not signed in, they wait in the
// device queue and are graded automatically later. The per-question AI button is not shown in this mode.
(function(){
 const route=new URLSearchParams(location.search);if(route.get('section')!=='practice'||route.get('mode')!=='exam')return;
 const finish=$('#eoppepFinish'),note=$('#eoppepFinishNote'),ai=window.EkabAIGrade;
 if(!finish)return;finish.hidden=false;const single=$('#eoppepGradeAI');if(single)single.hidden=true;
 const style=document.createElement('style');style.textContent='#eoppepGradeAI{display:none!important}';document.head.append(style);
 const eligible=q=>!q.supplementary&&q.answerStatus==='reviewed_educational';
 const matches=item=>review.sameDraft(state[item.questionId],item.answer);
 const queued=()=>ai.queue.all().filter(j=>j.section==='eoppep');
 function apply(item,result){
  const q=bank.find(x=>x.id===item.questionId);
  if(!q||!eligible(q)||!matches(item)||lockedThisRun.has(q.id))return;
  const verdict=result.verdict;
  if(verdict!=='uncertain')scheduler.record(st(q),verdict==='correct'?'correct':verdict==='partial'?'assisted':'incorrect');
  lockedThisRun.add(q.id);
  gradedFeedback.set(q.id,result);
  if(pool[index]===q){
   showAnswer();lockExamAnswer();
   ai.render($('#eoppepAIResult'),result);
  }
 }
 function waitingIds(){
  return new Set(queued().flatMap(job=>job.items.filter(matches).map(item=>item.questionId)));
 }
 function pending(){
  const waiting=waitingIds();
  return pool.filter(q=>eligible(q)&&!lockedThisRun.has(q.id)&&!waiting.has(q.id)&&st(q).draft?.trim().length>=3);
 }
 async function summary(){
  const active=pool;
  const {eoppepMock}=await import('./encouragement.mjs');
  if(active!==pool||$('#study').classList.contains('hidden'))return;
  clearEstimate();
  const questions=pool.filter(eligible);
  const waiting=waitingIds();
  const results=questions.map(q=>gradedFeedback.get(q.id)?.verdict);
  const count=v=>results.filter(x=>x===v).length;
  const correct=count('correct'),partial=count('partial'),answered=correct+partial+count('incorrect');
  const left=questions.filter(q=>waiting.has(q.id)).length;
  note.textContent='Αξιολογήθηκαν '+answered+' από '+questions.length+' γραπτές απαντήσεις. Σωστές '+correct+', μερικώς σωστές '+partial+'.';
  if(left)note.textContent+=' Σε αναμονή '+left+'. Η αξιολόγηση θα συνεχιστεί όταν είναι διαθέσιμη η υπηρεσία και έχεις συνδεθεί.';
  if(count('uncertain'))note.textContent+=' Χωρίς ασφαλή βαθμό '+count('uncertain')+'.';
  if(left||count('uncertain')||!answered||pending().length)return;
  const box=document.createElement('p');
  box.id='eoppepMockResult';box.className='b-opt-help';
  box.textContent=eoppepMock(correct,partial,questions.length).text;
  if(answered<questions.length)box.textContent+=' Οι αναπάντητες ερωτήσεις μετρούν ως μηδέν.';
  note.after(box);
 }
 function commit(batch){
  editProgress(()=>batch.items.forEach((item,i)=>apply(item,batch.results[i])));
  updateMetrics();saveReview();
 }
 async function evaluate(job){
  const {evaluateSaek,splitBatch}=await import('../grading/saek-batch.mjs');
  return splitBatch(job,await evaluateSaek(ai,job.items));
 }
 function retain(job,batch){
  if(!batch.pending.length){ai.queue.remove(job.id);return true}
  const jobs=ai.queue.all();
  if(jobs.length>=20&&!jobs.some(j=>j.id===job.id))return false;
  ai.queue.add({...job,items:batch.pending});
  return queued().some(j=>j.id===job.id&&j.items.length===batch.pending.length);
 }
 let draining=false;
 finish.onclick=async()=>{
  if(gradingPending||draining)return;
  if(!ai?.evaluateBatch){note.textContent='Δεν φορτώθηκε η υπηρεσία αξιολόγησης. Ανανέωσε τη σελίδα.';return}
  const todo=pending();
  if(!todo.length){
   const waiting=waitingIds();
   if(pool.some(q=>waiting.has(q.id))){await drain();await summary()}
   else if(!$('#eoppepMockResult'))note.textContent='Δεν υπάρχουν νέες γραπτές απαντήσεις για αξιολόγηση.';
   return;
  }
  const items=todo.map(q=>({section:'eoppep',questionId:q.id,answer:st(q).draft.trim()}));
  const job={id:'eoppep-'+Date.now(),section:'eoppep',items};
  gradingPending=true;finish.disabled=true;finish.textContent='Αξιολόγηση '+items.length+' απαντήσεων…';
  clearEstimate();
  try{
   const batch=await evaluate(job);
   commit(batch);
   batch.pending=batch.pending.filter(matches);
   if(batch.pending.length&&!retain(job,batch)){
    note.textContent='Η αναμονή δεν αποθηκεύτηκε. Δοκίμασε ξανά πριν φύγεις.';return;
   }
   await summary();
  }catch{note.textContent='Δεν ολοκληρώθηκε η αξιολόγηση. Δοκίμασε ξανά.'}
  finally{
   gradingPending=false;
   finish.disabled=false;
   finish.textContent='Ολοκλήρωση και αξιολόγηση';
   reflectProgress();
  }
 };
 async function drain(){
  if(!ai?.queue||draining||gradingPending||document.hidden||navigator.onLine===false)return;
  draining=true;
  try{
   for(const job of queued()){
    const batch=await evaluate(job);
    if(!batch.items.length||!queued().some(j=>j.id===job.id))continue;
    const done=readDone();
    const previous=done[job.id];
    done[job.id]={section:'eoppep',items:[...(previous?.items||[]),...batch.items],results:[...(previous?.results||[]),...batch.results]};
    localStorage.setItem(doneKey,JSON.stringify(done));
    retain(job,batch);
    showDone();
    if(batch.items.some(item=>pool.some(q=>q.id===item.questionId)))await summary();
   }
  }catch{/* Retry when connectivity returns. */}
  finally{draining=false}
 }
 const doneKey='ekab.ai.done.v1';
 const readDone=()=>JSON.parse(localStorage.getItem(doneKey)||'{}');
 function dismiss(id,job,details){
  try{
   const done=readDone();
   if(JSON.stringify(done[id])!==JSON.stringify(job))return showDone();
   delete done[id];
   localStorage.setItem(doneKey,JSON.stringify(done));
   details.remove();
  }catch{note.textContent='Δεν αποθηκεύτηκε η αλλαγή.'}
 }
 function reviewItem(details,item,result){
  const q=bank.find(x=>x.id===item.questionId);
  const title=document.createElement('h3');
  title.textContent=q?.question||item.questionId;
  const panel=document.createElement('div');
  ai.render(panel,{...result,studentAnswer:item.answer});
  details.append(title,panel);
 }
 function applyReady(id,item,result){
  const q=bank.find(x=>x.id===item.questionId);
  if(!q||!matches(item))return false;
  if(st(q).lastBatch===id){
   lockedThisRun.add(q.id);gradedFeedback.set(q.id,result);
   if(pool[index]===q){showAnswer();lockExamAnswer();ai.render($('#eoppepAIResult'),result)}
   return false;
  }
  if(lockedThisRun.has(q.id))return false;
  apply(item,result);
  st(q).lastBatch=id;
  return true;
 }
 function showDone(){
  editProgress(displayResults);
 }
 function displayResults(){
  let list=$('#eoppepReady');
  if(!list){
   list=document.createElement('div');list.id='eoppepReady';
   $('#setup').before(list);
  }
  list.replaceChildren();
  let changed=false;
  for(const [id,job] of Object.entries(readDone())){
   if(job.section!=='eoppep'||!Array.isArray(job.items)||!Array.isArray(job.results))continue;
   const details=document.createElement('details'),label=document.createElement('summary');
   label.textContent='Αξιολόγηση ΕΟΠΠΕΠ · '+job.results.length+' απαντήσεις';
   details.append(label);
   job.items.forEach((item,i)=>{
    const result=job.results[i];
    if(!result?.ok)return;
    if(applyReady(id,item,result))changed=true;
    reviewItem(details,item,result);
   });
   const button=document.createElement('button');
   button.type='button';button.className='btn secondary';
   button.textContent='Το διάβασα · αφαίρεση από τη λίστα';
   button.onclick=()=>dismiss(id,job,details);
   details.append(button);list.append(details);
  }
  if(changed){updateMetrics();saveReview()}
 }
 async function restore(){
  await bankReady;
  if(!bank.length||!ai?.queue)return;
  try{
   showDone();
   if(pool.some(q=>gradedFeedback.has(q.id)))await summary();
  }catch{/* Leave unread results on this device. */}
  setTimeout(drain,2500);
  addEventListener('online',drain);
  addEventListener('storage',event=>{if(event.key===doneKey)showDone()});
  setInterval(()=>{if(!document.hidden&&queued().length)void drain()},120000);
 }
 void restore();
})();
