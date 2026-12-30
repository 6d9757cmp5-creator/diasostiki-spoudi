import {attachStudyPoint, snapshot} from './standard-actions.mjs?v=21';
import {revealNote} from './note-return.mjs?v=2';
import {internationalLocation} from '../../services/report/international-parts.mjs';
import {isGlobalPoint, isGlobalPassage} from '../../services/report/global-points.mjs';

const page = 'global-standard.html';
const labels = {
  CH:'Κύριο πρόβλημα', AG:'Στοιχεία περιστατικού', VT:'Ζωτικά σημεία', EC:'ΗΚΓ',
  HR:'Καρδιακή συχνότητα', BP:'Αρτηριακή πίεση', RR:'Αναπνοές', OX:'SpO₂',
  ET:'EtCO₂', TC:'Θερμοκρασία', GC:'GCS', FM:'Τύπος', SL:'Λυμένη πορεία',
  WH:'Εξήγηση', MD:'Πρότυπη απάντηση'
};
const vitalCodes = {hr:'HR', bp:'BP', rr:'RR', spo2:'OX', etco2:'ET', temp:'TC', gcs:'GC'};

// Attach only to published text. The checkboxes and student inputs stay outside.
export function studyFields(root, q) {
  const notes = snapshot();
  function add(row, code, host = row) {
    if (!row || row.dataset.studyPoint) return;
    const id = 'G-' + q.id + '-' + code;
    if (!internationalLocation(id)) return;
    const label = labels[code] || 'Κριτήριο ' + code.slice(1);
    attachStudyPoint(row, id, label, {notes, actionsHost:host});
  }
  for (const [selector,code] of [
    ['.gs-chief','CH'], ['.gs-age','AG'], ['.gs-ecg','EC'], ['.gs-vitals-note','VT'],
    ['.gs-formula','FM'], ['.gs-why','WH'], ['.gs-model > span',q.type==='calc'?'SL':'MD']
  ]) add(root.querySelector(selector),code);
  for (const v of root.querySelectorAll('.gs-vit[data-vital]')) add(v,vitalCodes[v.dataset.vital]);
  root.querySelectorAll('.gs-chk').forEach((label,i)=>{
    const text=label.querySelector(':scope > span');
    if (!text || text.dataset.studyPoint) return;
    const host=document.createElement('div');
    // The shared training-text handler suppresses the checkbox click after a long press.
    host.className='gs-criterion training-text';
    label.before(host);
    host.append(label);
    add(text,'C'+(i+1),host);
  });
}

export function reviewTarget(point,data) {
  const prompt = internationalLocation(point)?.prompt || point;
  if (!isGlobalPoint(prompt,page) || isGlobalPassage(prompt)) return;
  const id = prompt.slice(2);
  for (const [level,group] of data.levels.entries()) {
    for (const lesson of group.lessons) {
      const q=lesson.quiz.find(row=>row.id===id);
      if(q)return {lesson,q,level,point};
    }
  }
  for(const exam of data.exams) {
    const q=exam.questions.find(row=>row.id===id);
    if(q)return {exam,q,point};
  }
}

// Never run the graded renderer in a review or restore a student's private input.
export function renderReview(host,target,makeContext,examNotice) {
  const {lesson,exam,q,point}=target;
  const card=document.createElement('article');
  card.className='gs-card gs-review';
  function text(tag,cls,value) {
    const node=document.createElement(tag);
    node.className=cls;
    node.textContent=value;
    card.append(node);
    return node;
  }
  text('h2','gs-h3','Ανασκόπηση ερώτησης');
  if(exam)card.append(examNotice());
  if(q.ctx)card.append(makeContext(q));
  const prompt=text('p','gs-q',q.q);
  attachStudyPoint(prompt,'G-'+q.id,'Ερώτηση',{});
  // Keep the published order and letters without loading a saved choice or grading it.
  if(q.options?.length){
    const choices=document.createElement('ol');
    choices.className='gs-review-options';
    choices.setAttribute('aria-label','Επιλογές απάντησης');
    choices.setAttribute('role','list');
    q.options.forEach((value,i)=>{
      const option=document.createElement('li');
      option.dataset.letter='ΑΒΓΔΕΣΤ'[i] || String(i+1);
      option.textContent=value;
      choices.append(option);
    });
    card.append(choices);
  }
  if(q.formula)text('div','gs-formula','').innerHTML=q.formula;
  const suffix=point.slice(point.lastIndexOf('-')+1);
  if(suffix==='WH'&&q.why){
    text('h3','gs-result-name',labels.WH);
    if(q.safety)text('p','gs-safety','Κρίσιμο σημείο ασφάλειας');
    text('p','gs-why',q.why);
  }
  if(suffix==='SL'||suffix==='MD'){
    const model=text('div','gs-model','');
    const title=document.createElement('b');
    title.textContent=labels[suffix];
    const value=document.createElement('span');
    value.textContent=suffix==='SL'?q.solution:q.model;
    model.append(title,value);
  }
  if(/^C[1-4]$/.test(suffix)){
    text('h3','gs-result-name','Κριτήριο '+suffix.slice(1));
    const row=text('p','gs-review-criterion',q.critical[Number(suffix.slice(1))-1]);
    attachStudyPoint(row,point,'Κριτήριο '+suffix.slice(1),{});
  }
  studyFields(card,q);
  const back=text('a','b-btn ghost',lesson?'Στο μάθημα':'Στο σετ ερωτήσεων');
  back.href=lesson?page+'#'+lesson.id:page+'?view=exam&set='+encodeURIComponent(exam.key);
  host.replaceChildren(card);
  const row=[...card.querySelectorAll('[data-study-point]')].find(el=>el.dataset.studyPoint===point);
  const focus=row?.querySelector('.gs-passage');
  if(focus)revealNote(focus);
}
