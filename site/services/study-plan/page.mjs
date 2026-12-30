import {planPoint} from '../report/method-points.mjs';
import {enableMethods} from './methods.mjs?v=1';
import {theoryBank} from './theory-bank.mjs?v=1';
/** Exam calendar page. Reads local progress, writes only the exam list and practical ticks. */
import {STORAGE_KEY,EXAM_TYPES,SAEK_COURSES,SOURCES,STUDY_TECHNIQUES,calendarDate,daysUntil,reviewGap,examItems,parseExams} from './plan.mjs?v=2';
import {taskReturn} from './task-return.mjs?v=1';
const $=id=>document.getElementById(id);
import {agendaFor,completed,PRACTICAL_KEY,THEORY_KEY as EOPPEP_KEY} from './agenda.mjs';
const read=(key,fallback)=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(key,value);return true}catch{return false}};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const DATE_LABEL={day:'numeric',month:'long',year:'numeric'};
const dateLabel=(iso,opts=DATE_LABEL)=>new Intl.DateTimeFormat('el-GR',opts).format(new Date(iso+'T12:00:00'));
// The selected day is local to this page. Previewing a date never advances
// progress or changes the tasks shown on Home.
const selections=new Map();
const returning=taskReturn($('plan-list'),selections);
const compactDate=new Intl.DateTimeFormat('el-GR',{weekday:'short',day:'numeric',month:'short'});
const longDate=new Intl.DateTimeFormat('el-GR',{weekday:'long',day:'numeric',month:'long'});
const monthTitle=new Intl.DateTimeFormat('el-GR',{month:'long',year:'numeric'});
const button=(text,label,action)=>{
 const b=el('button','',text);
 b.type='button';
 b.setAttribute('aria-label',label);
 b.addEventListener('click',action);
 return b;
};

function calendar(exam,agenda,taskList){
 const root=el('div','plan-calendar');
 const picker=el('section','plan-picker');
 const box=el('section','plan-today');
 const title=el('h3');
 title.tabIndex=-1;
 const last=agenda.plan.days.length;
 const base=new Date();
 const at=i=>new Date(base.getFullYear(),base.getMonth(),base.getDate()+i,12);
 const saved=selections.get(exam.id);
 let index=saved?daysUntil(saved,base):0;
 if(index<0||index>last)index=0;
 const activeButton=()=>[...picker.querySelectorAll('[aria-pressed="true"]')].find(b=>b.getClientRects().length);
 const choose=(i,focusDay=false)=>{
  index=i;
  selections.set(exam.id,calendarDate(i,base));
  draw();
  const focus=focusDay?title:(activeButton()||title);
  focus.focus({preventScroll:true});
  if(focusDay)title.scrollIntoView({block:'start'});
 };
 function dateButton(i,month){
  const date=at(i),label=longDate.format(date);
  const day=agenda.plan.days[i];
  const count=day?day.add.length+day.review.length:0;
  const detail=!day?'Εξέταση':count===1?'1 εργασία':count?count+' εργασίες':'Χωρίς εργασίες';
  const text=month?String(date.getDate()):compactDate.format(date);
  const b=button(text,month?label+' · '+detail:text+' '+detail+' · '+label,()=>choose(i,!month));
  b.dataset.day=String(i);
  b.setAttribute('aria-pressed',String(i===index));
  if(!i)b.setAttribute('aria-current','date');
  if(!day)b.classList.add('plan-exam-day');
  if(!month)b.append(el('span','',detail));
  if(month&&count)b.classList.add('plan-has-tasks');
  return b;
 }
 function drawPicker(month){
  const date=at(index);
  const start=month?index-date.getDate()+1:Math.floor(index/7)*7;
  const end=month?start+new Date(date.getFullYear(),date.getMonth()+1,0).getDate()-1:Math.min(start+6,last);
  const range=month?monthTitle.format(date):dateLabel(calendarDate(start,base),{day:'numeric',month:'short'})+' – '+dateLabel(calendarDate(end,base),{day:'numeric',month:'short'});
  const view=el('div',month?'plan-month':'plan-week');
  const bar=el('div','plan-turn');
  const prev=button('‹',month?'Προηγούμενος μήνας':'Προηγούμενη εβδομάδα',()=>choose(Math.max(0,month?start-1:start-7)));
  const next=button('›',month?'Επόμενος μήνας':'Επόμενη εβδομάδα',()=>choose(end+1));
  prev.disabled=start<=0;
  next.disabled=end>=last;
  bar.append(prev,el('strong','',range),next);
  const grid=el('div',month?'plan-grid':'plan-days');
  if(month){
   for(const name of ['Δε','Τρ','Τε','Πε','Πα','Σα','Κυ'])grid.append(el('span','plan-weekday',name));
   const blanks=(at(start).getDay()+6)%7;
   for(let j=0;j<blanks;j++)grid.append(el('span'));
  }
  for(let i=start;i<=end;i++){
   grid.append(i<0||i>last?el('span','plan-outside',at(i).getDate()):dateButton(i,month));
  }
  view.append(bar,grid);
  if(month&&end>=last)view.append(el('p','plan-key','Εξέταση · '+dateLabel(exam.date)));
  picker.append(view);
 }
 function draw(){
  root.dataset.date=calendarDate(index,base);
  picker.replaceChildren();
  drawPicker(true);
  drawPicker(false);
  const day=agenda.dayAt(index);
  title.textContent=(index?'':'Σήμερα · ')+longDate.format(at(index));
  box.replaceChildren(title);
  const showWeek=button('Εβδομάδα','Εβδομάδα μελέτης',()=>{
   activeButton().focus({preventScroll:true});
   picker.scrollIntoView({block:'start'});
  });
  showWeek.className='plan-show-week';
  box.append(showWeek);
  if(index)box.append(button('Σήμερα','Επιστροφή στο σήμερα',()=>choose(0,true)));
  if(!day){box.append(el('p','plan-label','Ημέρα εξέτασης'));return}
  if(day.final&&!day.add.length)box.append(el('p','plan-label','Τελική επανάληψη'));
  if(day.add.length)box.append(el('p','plan-label','Νέα μελέτη ('+day.add.length+')'),taskList(day.add,'add'));
  if(day.review.length)box.append(el('p','plan-label','Επανάληψη ('+day.review.length+')'),el('p','small','Απάντησε πριν δεις τη λύση.'),taskList(day.review,'review'));
  if(!day.add.length&&!day.review.length)box.append(el('p','muted','Δεν υπάρχουν προγραμματισμένες εργασίες για αυτή τη μέρα.'));
  if(exam.type==='eoppep-theory'){
   const a=el('a','btn compact','Εξάσκηση με ερωτήσεις');
   a.href='theory.html?mode=exam';
   box.append(a);
  }
 }
 picker.setAttribute('aria-label','Επιλογή ημέρας μελέτης');
 draw();
 root.append(picker,box);
 return root;
}

let exams=parseExams(read(STORAGE_KEY,'[]')),bank=null;
let loading=false;
const theory='eoppep-theory';
const retry=$('plan-retry');
function bankState(){
 const selected=$('plan-type').value===theory;
 const existing=exams.some(e=>e.type===theory&&daysUntil(e.date)>0);
 $('plan-bank').hidden=!!bank||(!selected&&!existing);
 $('plan-bank-status').textContent=loading?'Φόρτωση ερωτήσεων ΕΟΠΠΕΠ…':'Δεν φορτώθηκαν οι ερωτήσεις θεωρίας ΕΟΠΠΕΠ.';
 retry.hidden=loading||!!bank;
 $('plan-form').querySelector('[type=submit]').disabled=selected&&!bank;
}
async function loadBank(){
 if(loading||bank)return;
 loading=true;
 bankState();
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch('official_questions.json',{signal:controller.signal});
  if(response.ok)bank=theoryBank(await response.json());
 }catch{ /* The retry keeps the date and course selections. */ }
 finally{
  clearTimeout(timeout);
  loading=false;
  bankState();
 }
 if(bank&&exams.some(e=>e.type===theory))render();
}
retry.addEventListener('click',async()=>{
 await loadBank();
 if(document.activeElement===document.body)(bank?$('plan-type'):retry).focus();
});

function examCard(exam){
 const card=el('article','plan-exam');card.id='exam-'+exam.id;card.tabIndex=-1;
 const left=daysUntil(exam.date);
 const head=el('div','plan-exam-head');
 head.append(el('h2','',EXAM_TYPES[exam.type]),el('p','plan-date',dateLabel(exam.date)+(left>=1?' · σε '+left+(left===1?' ημέρα':' ημέρες'):left===0?' · σήμερα':' · έχει περάσει')));
 const remove=el('button','btn compact ghost','Διαγραφή');remove.type='button';
 remove.addEventListener('click',()=>{if(saveExams(exams.filter(e=>e.id!==exam.id)))selections.delete(exam.id)});
 card.append(head);
 const info=el('details','plan-info');
 info.append(el('summary','','Ρυθμός μελέτης και εκτίμηση'));
 if(exam.type==='saek')info.append(el('p','muted small','Μαθήματα: '+exam.courses.join(', ')));
 if(!(left>=1)){card.append(el('p','muted','Δεν υπάρχουν ημέρες μελέτης πριν από την εξέταση.'),remove);return card}
 if(exam.type===theory&&!bank){
  card.append(el('p','muted','Το πρόγραμμα θα εμφανιστεί μόλις φορτωθούν οι ερωτήσεις θεωρίας.'),remove);
  return card;
 }
 const agenda=agendaFor(exam,bank,read),{items,done,plan}=agenda,gap=reviewGap(left);
 const stats=el('p','plan-stats');
 const days=n=>n+(n===1?' ημέρα':' ημέρες');
 const peak=plan.days.reduce((max,d)=>Math.max(max,d.add.length),0);
 stats.append(el('strong','',done.size+'/'+items.length),' μελετημένα · έως ',el('strong','',peak),(peak===1?' νέο':' νέα')+' την ημέρα · επανάληψη κάθε ',el('strong','',days(gap.use)),
  ' (εύρος '+gap.min+'–'+gap.max+')'+(plan.finalDays?' · τελική επανάληψη για '+days(plan.finalDays):''));
 info.append(stats);
 // Forecast from the learning model: chance of passing on the exam date at your pace, and the pace for 80%.
 const M=window.EkabLearningModel;
 if(M&&(exam.type==='eoppep-theory'||exam.type==='saek')){
  const f=el('p','plan-forecast');info.append(f);
  forecastFor(exam,M).then(r=>{if(!r){f.textContent='Η πρόβλεψη επιτυχίας ξεκινά μετά τις πρώτες απαντήσεις σε τεστ.';return}
   f.replaceChildren(el('strong','',Math.round(r.keep*100)+'%'),' εκτίμηση την ημέρα της εξέτασης με τον ρυθμό σου · ',
    r.need===0?'με επαναλήψεις αρκεί για 80%.':r.reachable?el('strong','',r.need+' νέες ερωτήσεις/ημέρα'):'το 80% δεν φτάνεται — δώσε προτεραιότητα στα αδύναμα.',r.need>0&&r.reachable?' για 80%.':'')}).catch(()=>{f.remove()});
 }
 const practical=exam.type==='eoppep-practical';
 const taskList=(tasks,group)=>{
  let limit=Math.max(5,returning.limit(exam.id,group));
  const overdue=group==='overdue';
  const ul=el('ul','plan-items');
  ul.dataset.group=group;
  const more=el('button');
  more.type='button';
  more.addEventListener('click',appendBatch);
  let offset=0;
  function appendBatch(){
   const focus=more===document.activeElement;
   more.parentElement?.remove();
   const first=ul.children.length;
   for(const {item:x,why,postponedTo} of tasks.slice(offset,offset+limit)){
     const li=el('li');
     if(practical){
      const label=el('label');const box=el('input');box.type='checkbox';box.checked=done.has(x.id);
      box.addEventListener('change',()=>{
       let ticks;
       try{ticks=JSON.parse(read(PRACTICAL_KEY,'{}'))}catch{ticks=null}
       if(!ticks||typeof ticks!=='object'||Array.isArray(ticks)||!write(PRACTICAL_KEY,JSON.stringify({...ticks,[x.id]:box.checked}))){
        box.checked=!box.checked;
        $('plan-msg').textContent='Δεν αποθηκεύτηκε η αλλαγή.';
        return;
       }
       render();
      });
      label.append(box,' ',x.title);li.append(label,' ');
      const a=el('a','',' ›');a.href=x.href;a.setAttribute('aria-label','Άνοιγμα: '+x.title);li.append(a);
     }else{const a=el('a','',x.title+(x.course?' · '+x.course:''));a.href=x.href;li.append(a)}
     li.querySelector('a').dataset.task=x.id;
     if(overdue&&left>1){
      const b=el('button','btn compact ghost',postponedTo?'Αναβλήθηκε ως '+dateLabel(postponedTo,{day:'numeric',month:'short'}):'Αναβολή για αύριο');b.type='button';b.disabled=!!postponedTo;
      b.addEventListener('click',()=>{const postponed={...exam.postponed,[x.id]:calendarDate(1)};
       saveExams(exams.map(e=>e===exam?{...e,postponed}:e));
      });
      li.append(' ',b);
     }
     if(overdue)li.append(el('span','plan-why small muted',' '+why));
     ul.append(li);
    }
   offset+=limit;
   limit=25;
   if(offset<tasks.length){
    more.textContent='Δες περισσότερα ('+(tasks.length-offset)+')';
    const row=el('li');
    row.append(more);
    ul.append(row);
   }
   if(focus)ul.children[first]?.querySelector('a,input')?.focus();
  }
  appendBatch();
  return ul;
 };
 card.append(calendar(exam,agenda,taskList));
 if(agenda.overdue.length){
  const od=el('section','plan-overdue');od.append(el('h3','','Εκκρεμότητες ('+agenda.overdue.length+')'));
  od.append(el('p','muted small','Ύλη που είχε προγραμματιστεί για προηγούμενες ημέρες και δεν έχει μελετηθεί. Η αναβολή δεν τη σβήνει από εδώ.'));
  od.append(taskList(agenda.overdue,'overdue'));card.append(od);
 }
 card.append(info,remove);
 return card;
}
let saekBank=null;
async function forecastFor(exam,M){
 const examAt=Date.parse(exam.date+'T09:00:00');let items;
 if(exam.type==='eoppep-theory'){let st={};try{st=JSON.parse(read(EOPPEP_KEY,'{}'))||{}}catch{}items=M.eoppepItems(bank.map(q=>q.id),st)}
 else{if(!saekBank)saekBank=(await (await fetch('saek-exams-bank.json')).json()).items||[];let h={};try{h=JSON.parse(read('ekab.saek.exams.v1','{}')).history||{}}catch{}
  items=M.saekItems(saekBank.filter(q=>!exam.courses.length||exam.courses.includes(q.courseId)),h)}
 if(!items.length||items.reduce((a,i)=>a+i.n,0)<6)return null;
 const ab=M.ability(items),days=JSON.parse(read('ekab.study.days.v1','[]')||'[]')||[],seen=items.filter(i=>i.n).length;
 const recent=days.filter(d=>(Date.now()-Date.parse(d+'T12:00:00'))/M.DAY<=28).length,pace=days.length?seen/days.length*(recent/28):0;
 const keep=M.forecastExam(items,ab,{examAt,pace}).keep.pPass,rp=M.requiredPace(items,ab,{examAt,target:.8});
 return {keep,need:rp.pace,reachable:rp.reachable};
}
function saveExams(next){
 if(!write(STORAGE_KEY,JSON.stringify(next))){
  $('plan-msg').textContent='Δεν αποθηκεύτηκε η αλλαγή στη συσκευή.';
  return false;
 }
 exams=next;
 render();
 return true;
}
function render(){
 const list=$('plan-list');list.replaceChildren();
 bankState();
 if(!exams.length)return;
 for(const e of exams.slice().sort((a,b)=>a.date.localeCompare(b.date)))list.append(examCard(e));
 returning.painted();
}
function semesterOptions(sem){
 const fold=el('details');
 const heading=el('summary');
 const group=el('div');
 const all=el('button','btn compact ghost');
 all.type='button';
 const boxes=[];
 function update(){
  const count=boxes.filter(b=>b.checked).length;
  heading.textContent=sem+'΄ εξάμηνο'+(count?' · '+count+' από '+boxes.length:'');
  all.textContent=count===boxes.length?'Καθαρισμός επιλογών':'Όλο το εξάμηνο';
 }
 all.addEventListener('click',()=>{
  const select=!boxes.every(b=>b.checked);
  for(const box of boxes)box.checked=select;
  update();
 });
 group.append(all);
 for(const c of SAEK_COURSES.filter(x=>x.semester===sem)){
  const label=el('label'),box=el('input');
  box.type='checkbox';
  box.value=c.id;
  boxes.push(box);
  label.append(box,' '+c.id+' · '+c.title);
  group.append(label);
 }
 group.addEventListener('change',update);
 fold.append(heading,group);
 $('plan-courses').append(fold);
 update();
 return ()=>{
  for(const box of boxes)box.checked=false;
  fold.open=false;
  update();
 };
}
function form(){
 const type=$('plan-type'),date=$('plan-date'),courses=$('plan-courses');
 date.min=calendarDate(1);
 const resets=['Α','Β','Γ','Δ'].map(semesterOptions);
 const sync=()=>{
  courses.hidden=type.value!=='saek';
  $('plan-msg').textContent='';
  bankState();
 };
 type.addEventListener('change',sync);
 sync();
 $('plan-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(type.value===theory&&!bank)return;
  const picked=[...courses.querySelectorAll('input:checked')].map(i=>i.value);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date.value)||!(daysUntil(date.value)>=1)){$('plan-msg').textContent='Διάλεξε ημερομηνία μετά από σήμερα.';return}
  if(type.value==='saek'&&!picked.length){$('plan-msg').textContent='Διάλεξε τα μαθήματα της εξέτασης.';return}
  const same=exams.find(e=>e.type===type.value&&e.date===date.value&&
   (type.value!=='saek'||(e.courses.length===picked.length&&e.courses.every(c=>picked.includes(c)))));
  if(same){
   $('plan-msg').textContent='Έχεις ήδη προσθέσει αυτή την εξέταση.';
   return;
  }
  const created={id:String(Date.now()),type:type.value,date:date.value,courses:type.value==='saek'?picked:[],postponed:{}};
  created.done0=[...completed(created.type,examItems(created,bank),read)];
  const saved=saveExams([...exams,created]);
  $('plan-msg').textContent=saved?'✓ Η εξέταση προστέθηκε.':'Η αποθήκευση δεν είναι διαθέσιμη σε αυτή τη συσκευή.';
  if(saved){
   for(const reset of resets)reset();
   const card=$('exam-'+created.id);
   card?.focus({preventScroll:true});
   card?.scrollIntoView({block:'start'});
  }
 });
}
function sources(){
 const tech=$('plan-techniques'),rate={high:'υψηλή',moderate:'μέτρια',low:'χαμηλή',example:'παράδειγμα'};
 if(tech)for(const t of STUDY_TECHNIQUES){const li=el('li');li.dataset.method=t.id;li.append(el('strong','',`${t.title} (${rate[t.rating]}): `),document.createTextNode(t.text));tech.append(li)}
 const ul=$('plan-sources');
 for(const s of SOURCES){const li=el('li');const a=el('a','',s.text);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';li.append(a);
  const items=STUDY_TECHNIQUES.filter(t=>t.source===s.id);
  li.dataset.source=s.id;
  li.dataset.points=[s.id==='cepeda2008'?'spacing':'recall',...items.map(t=>t.id)].map(k=>planPoint(k).id).join(' ');
  li.append(el('p','',s.id==='cepeda2008'?'Περίληψη, τελευταίες δύο προτάσεις για το διάστημα επανάληψης.':'Περίληψη, αξιολόγηση της χρησιμότητας των δέκα τεχνικών.'));
  const related=items.map(t=>t.title);
  if(related.length)li.append(el('p','',related.join(' · ')));
  ul.append(li)}
}
void loadBank();
form();sources();render();
enableMethods(document.querySelector('.plan-method'));
function refresh(){
 $('plan-date').min=calendarDate(1);
 exams=parseExams(read(STORAGE_KEY,'[]'));
 render();
}
window.addEventListener('pageshow',refresh);
window.addEventListener('storage',e=>{
 if(!e.key||[STORAGE_KEY,PRACTICAL_KEY,EOPPEP_KEY].includes(e.key)||e.key.startsWith('ekab.saek.read.v1.'))refresh();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
