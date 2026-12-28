import {attachStudyPoint,snapshot} from '../app/study/standard-actions.mjs?v=16';
import {revealNote,takeReturn} from '../app/study/note-return.mjs?v=2';
import {trainingLocation} from '../services/report/training-points.mjs';

export function requestedTraining() {
  const point=trainingLocation(location.hash.slice(1));
  if(!point || !location.pathname.endsWith('/'+point.page))return;
  const query=new URLSearchParams(location.search);
  if(point.topic!==query.get('topic') || (point.incident||null)!==query.get('case'))return;
  return point;
}

export function fromNote(){
  const target=requestedTraining();
  return !!target&&!!takeReturn(target.href);
}

export function forgetTraining() {
  if(!trainingLocation(location.hash.slice(1)))return;
  const url=new URL(location.href);
  url.hash='';
  history.replaceState(history.state,'',url);
}

// Each region has its own lifetime. A change of question must not invalidate
// the independent practice panel or carry a pending long press into the next row.
export function trainingReader() {
  let controller,notes;
  function reset(){
    controller?.abort();
    controller=new AbortController();
    notes=snapshot();
  }
  window.addEventListener('ekab:progress-changed',()=>{notes=snapshot();});
  function attach(row,point,title,actionsHost=row){
    if(!row||!point)return;
    actionsHost.classList.add('training-text');
    attachStudyPoint(row,point.id,title,{section:'Δεξιότητες',signal:controller.signal,notes,actionsHost});
  }
  // Wrap only the published label. The input, its options and the learner's
  // current response stay outside the selectable passage and its menu.
  function field(label,point,title){
    const group=document.createElement('div');
    label.before(group);
    group.append(label);
    const text=document.createElement('span');
    const words=[...label.childNodes].filter(n=>n.nodeType===3||n.tagName==='SPAN');
    words[0].before(text);
    text.append(...words);
    attach(text,point,title,group);
  }
  return {reset,attach,field};
}

export function visitTraining(point) {
  if(!point)return;
  const text=document.querySelector('[data-study-point="'+point.id+'"] .gs-passage');
  if(!text)return;
  takeReturn(point.href);
  revealNote(text);
}
