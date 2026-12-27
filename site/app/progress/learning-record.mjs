import { canonicalLearnerProfile } from '../../atla/student/profile.mjs';
import { inspectLog, watchPractice, hoursText } from '../exams/practice-log.mjs?v=4';

const subjects = new Map([['saek','ΣΑΕΚ'],['eoppep','ΕΟΠΠΕΠ'],['pharma','Φαρμακολογία'],['gs','Διεθνές πρότυπο (τοπικά)'],['labs','Ασκήσεις εργαλείων (τοπικά)'],
  ...['bls','pbls','ils','phtls','als'].map(k => [k,k.toUpperCase()])]);
const activity = /^ekab\.activity\.v1\.[a-f0-9]{32}\.([a-z]+)\.(study|exam|review|case)$/;
const dateText = value => {
  const d = new Date(value);
  return value && Number.isFinite(d.getTime()) ? d.toLocaleDateString('el-GR') : '—';
};
function exact(seconds) {
  const rest = seconds % 60;
  const minutes = hoursText(Math.floor(seconds / 60));
  if (!rest) return minutes;
  return (seconds >= 60 ? minutes + ' ' : '') + rest + ' δευτ.';
}
const validSeconds = value => Number.isSafeInteger(value) && value > 0 && value <= 315360000;

export function activeTime(storage) {
  const time = new Map();
  const local = storage.getItem('ekab.sync.device.v1');
  let incomplete = false;
  const breakdown = { review: 0, case: 0 };
  for (let i=0;i<storage.length;i++) {
    const key = storage.key(i);
    const match = activity.exec(key);
    if (!match || !subjects.has(match[1])) continue;
    if (match[1] === 'labs' && match[2] !== 'exam') continue;
    if (['gs','labs'].includes(match[1]) && (!local || !key.startsWith('ekab.activity.v1.'+local+'.') || !['study','exam'].includes(match[2]))) continue;
    const seconds = Number(storage.getItem(key));
    if (!validSeconds(seconds)) continue;
    if (match[2] === 'review' || match[2] === 'case') {
      if (!local || !key.startsWith('ekab.activity.v1.' + local + '.')) continue;
      // A local subtotal must fit its own parent counter, not a synced
      // total from another device or another subject.
      const parent = match[2] === 'review' ? 'study' : 'exam';
      const total = Number(storage.getItem(key.slice(0,key.lastIndexOf('.')+1)+parent));
      if (validSeconds(total) && seconds <= total) breakdown[match[2]] += seconds;
      else incomplete = true;
      continue;
    }
    const row = time.get(match[1]) || {study:0,exam:0};
    row[match[2]] += seconds;
    time.set(match[1],row);
  }
  const hours = [...time].map(([key,row]) => [subjects.get(key),exact(row.study),exact(row.exam)]);
  let study = 0, exam = 0;
  for (const row of time.values()) {
    study += row.study;
    exam += row.exam;
  }
  return {hours, breakdown, incomplete, totals:{study, exam, seconds:study+exam}};
}

export function timeSummary({study, exam, seconds}) {
  if (!seconds) return 'Δεν έχει καταγραφεί ακόμα ενεργός χρόνος στην εφαρμογή.';
  return 'Ενεργός χρόνος ' + exact(seconds) + ' · Μελέτη ' + exact(study) + ' · Εξάσκηση ' + exact(exam);
}

function examName(row){
  if(row.type!=='saek')return subjects.get(row.type);
  if(['Α','Β','Γ','Δ'].includes(row.semester))return 'ΣΑΕΚ · '+row.semester+'΄ εξάμηνο';
  return row.semester==='all'?'ΣΑΕΚ · Όλα τα εξάμηνα':'ΣΑΕΚ · Χωρίς καταγραφή εξαμήνου';
}

export function learningRecord(storage, courses) {
  const lessons = courses.map(({id,title,semester:term,chapters:count}) => {
    let read = 0;
    for (let i=1;i<=count;i++) if (storage.getItem(`ekab.saek.read.v1.${id}.${i}`)==='1') read++;
    return [term+'΄',title,read+' / '+count];
  });
  const {hours, breakdown, incomplete, totals} = activeTime(storage);
  let history;
  try { history = JSON.parse(storage.getItem('ekab.examsim.history.v1') || '[]'); }
  catch { history = []; }
  const grades = (Array.isArray(history) ? history : []).filter(r => ['saek','eoppep'].includes(r?.type)
    && Number.isFinite(r.grade) && r.grade>=0 && r.grade<=20).reverse().map(r =>
      [dateText(r.date),examName(r),r.grade.toLocaleString('el-GR')+' / 20']);
  return {lessons,hours,grades,...practiceRecord(storage),breakdown,incomplete,totals};
}

function practiceRecord(storage) {
  const {state,rows}=inspectLog(storage);
  const log=rows.sort((a,b)=>b.date.localeCompare(a.date))
    .map(r=>[r.date.split('-').reverse().join('/'),r.skill,hoursText(Number(r.minutes))]);
  return {log,logState:state,logMinutes:rows.reduce((total,row)=>total+Number(row.minutes),0)};
}

function showPractice(root,{log,logMinutes,logState}) {
  root.replaceChildren();
  const empty=logState==='ok'?'Δεν υπάρχουν εγγραφές στο ημερολόγιο πρακτικής.':'Δεν υπάρχουν αναγνώσιμες εγγραφές.';
  section(root,'Πρακτική · δικές μου καταγραφές',['Ημερομηνία','Δεξιότητα','Διάρκεια'],log,empty);
  if(logState==='damaged')root.append(node('p','Το ημερολόγιο δεν διαβάστηκε ολόκληρο. Το σύνολο αφορά μόνο τις γραμμές του πίνακα.'));
  if(logState==='unavailable')root.append(node('p','Δεν υπάρχει πρόσβαση στο αποθηκευμένο ημερολόγιο.'));
  if(log.length){
    root.append(node('p','Σύνολο πρακτικής · '+hoursText(logMinutes)+'. Οι ώρες αυτές δεν προστίθενται στον ενεργό χρόνο της εφαρμογής. Οι σημειώσεις δεν περιλαμβάνονται.'));
  }
  root.append(node('h3','Πρακτική · επιβεβαίωση από φορέα'),node('p','Υπό κατασκευή. Δεν εκδίδονται υπογραφές ή βεβαιώσεις.'));
}

function node(tag,text) {
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=text;
  return e;
}
function section(root,title,labels,rows,empty) {
  root.append(node('h3',title));
  if(!rows.length){root.append(node('p',empty));return}
  const table=node('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  table.setAttribute('aria-label',title);
  for(const label of labels){const th=node('th',label);th.scope='col';head.append(th)}
  for(const values of rows){
    const tr=body.insertRow();
    for(const text of values)tr.insertCell().textContent=text;
  }
  root.append(table);
}
async function addStandard(root,print){
  root.append(node('h3','Διεθνές πρότυπο'),node('p','Φόρτωση βαθμών…'));
  try{
    const {loadStandard,standardRecord}=await import('./overall-result.mjs?v=4');
    const data=await loadStandard();
    if(!root.isConnected)return;
    const {rows,result,missing}=standardRecord(data,localStorage);
    root.replaceChildren();
    section(root,'Διεθνές πρότυπο',['Γραπτό μέρος','Με βαθμό','Ποσοστό'],rows);
    root.append(node('p','Υπολογισμός από τον καλύτερο βαθμό κάθε ελέγχου σε αυτή τη συσκευή. Βάση 70% σε κάθε μέρος.'));
    root.append(node('strong',result));
    if(missing)root.append(node('p','Παλαιότερες καταγραφές χωρίς αντίστοιχο βαθμό · '+missing));
  }catch{
    root.replaceChildren(node('p','Οι βαθμοί του Διεθνούς προτύπου δεν φορτώθηκαν. Κλείσε την καρτέλα και δοκίμασε ξανά.'));
  }finally{print.disabled=false}
}

export function studySummary(storage) {
  const {saek,eoppep}=canonicalLearnerProfile(storage).stats;
  const ratio=(value,total)=>value+' / '+total;
  return [
    ['ΣΑΕΚ',ratio(saek.read,saek.readTotal)+' κεφάλαια',ratio(saek.attempted,saek.readTotal)],
    ['ΕΟΠΠΕΠ',ratio(eoppep.read,eoppep.readTotal)+' ερωτήσεις',ratio(eoppep.attempted,eoppep.readTotal)]
  ];
}

export function openRecord(courses) {
  const dialog=node('dialog'), title=node('h2','Καρτέλα μάθησης');
  title.id='learning-record-title';
  dialog.setAttribute('aria-labelledby',title.id);
  dialog.className='learning-record';
  const actions=node('div'), print=node('button','Εκτύπωση ή PDF'), close=node('button','Κλείσιμο');
  actions.className='record-actions';
  for(const b of [print,close]){b.type='button';b.className='b-btn';actions.append(b)}
  close.addEventListener('click',()=>dialog.close());
  print.addEventListener('click',()=>window.print());
  const copy=node('article');
  copy.className='learning-record record-print';
  const practice=node('section');
  practice.className='record-practice';
  const refresh=()=>showPractice(practice,practiceRecord());
  let stopWatching;
  const prepare=()=>{
    if(practice.isConnected)refresh();
    copy.replaceChildren(...Array.from(dialog.children).slice(1).filter(child=>!child.classList.contains('record-manage')).map(child=>{
      const clone=child.cloneNode(true);
      clone.removeAttribute('id');
      return clone;
    }));
    document.body.append(copy);
  };
  const clean=()=>copy.remove();
  window.addEventListener('beforeprint',prepare);
  window.addEventListener('afterprint',clean);
  dialog.addEventListener('close',()=>{
    stopWatching?.();
    window.removeEventListener('beforeprint',prepare);
    window.removeEventListener('afterprint',clean);
    clean();
    dialog.remove();
  },{once:true});
  dialog.append(actions,node('strong','Διασωστική Σπουδή · '+dateText(Date.now())),title,
    node('p','Προσωπική σύνοψη από τα δεδομένα αυτής της συσκευής. Δεν αποτελεί επίσημη βεβαίωση.'));
  try{
    const data=learningRecord(localStorage,courses);
    const summary=node('section');
    summary.className='record-study';
    section(summary,'Μελέτη και εξάσκηση',['Ύλη','Διάβασα','Αξιολόγησα'],studySummary(localStorage));
    summary.append(node('p','Στην εξάσκηση κάθε ερώτηση μετρά μία φορά, όσες φορές κι αν την απάντησα.'));
    dialog.append(summary);
    section(dialog,'Μαθήματα ΣΑΕΚ',['Εξάμ.','Μάθημα','Κεφάλαια που διάβασα'],data.lessons,'Δεν υπάρχουν μαθήματα.');
    if(['scores.v1','answers.v1','unlocked'].some(k=>localStorage.getItem('ekab.gs.'+k))){
      const standard=node('section');
      dialog.append(standard);
      print.disabled=true;
      void addStandard(standard,print);
    }
    section(dialog,'Βαθμοί προσομοίωσης',['Ημερομηνία','Εξέταση','Βαθμός'],data.grades,'Δεν υπάρχουν βαθμολογημένες προσομοιώσεις.');
    const time=node('section');
    time.className='record-time';
    dialog.append(time);
    section(time,'Ενεργός χρόνος στην εφαρμογή',['Ενότητα','Μελέτη','Εξάσκηση'],data.hours,'Δεν έχει καταγραφεί ενεργός χρόνος.');
    if(data.totals.seconds) time.append(node('p',timeSummary(data.totals)));
    const details=[];
    if(data.breakdown.review) details.push('Επανάληψη στη μελέτη · '+exact(data.breakdown.review));
    if(data.breakdown.case) details.push('Περιστατικά στην εξάσκηση · '+exact(data.breakdown.case));
    if(details.length) time.append(node('p','Οι παρακάτω χρόνοι αφορούν αυτή τη συσκευή και περιλαμβάνονται ήδη στο σύνολο. '+details.join(' — ')));
    if(data.incomplete) time.append(node('p','Η ανάλυση της συσκευής είναι ελλιπής. Εμφανίζονται μόνο οι επιμέρους χρόνοι που συμφωνούν με τα σύνολα της αντίστοιχης ενότητας.'));
    showPractice(practice,data);
    const manage=node('a','Άνοιγμα ημερολογίου για λήψη ή διαγραφή');
    manage.href='practice-log.html';
    manage.className='record-manage';
    dialog.append(practice,manage);
    stopWatching=watchPractice(refresh);
  }catch{
    print.remove();
    dialog.append(node('p','Δεν ήταν δυνατή η ανάγνωση των αποθηκευμένων δεδομένων.'));
  }
  document.body.append(dialog);
  dialog.showModal();
}
