import {HISTORY_KEY,record} from '../../services/study-plan/pentalepto.mjs?v=3';

// Only a question and its matching in-app chapter may supply a review destination.
export function chapterReview(topic){
  const match=/^saek-(0[1-9]|1[0-9]|20)-([1-9]\d?)$/.exec(topic?.id);
  if(!match||topic.section!=='saek')return null;
  const [,course,chapter]=match;
  const page='saek-course-'+course+'.html';
  if(topic.href!==page+'#lesson-'+chapter)return null;
  return {href:page+'?review=answer#lesson-'+chapter,label:'Μάθημα '+Number(course)+' · Κεφάλαιο '+chapter+' · Ενδεικτική απάντηση'};
}

export function reviewDestination(topic){
  if(topic?.section!=='eoppep')return chapterReview(topic);
  const match=/^EOP-([AB])-(\d{3})$/.exec(topic.id);
  if(!match)return null;
  const number=Number(match[2]);
  if(!number||number>(match[1]==='A'?105:209))return null;
  const group=match[1]==='A'?'Α':'Β';
  return {href:'theory.html?section=study&question='+topic.id,label:'Ομάδα '+group+' · Ερώτηση '+number+' · Μελέτη και πηγές'};
}

// Only newly assessed mistakes enter the review queue. Never replay a grade on reload.
export function scheduleReviews(exam,results,storage,now=Date.now()){
  if(exam.type!=='saek'||!Number.isSafeInteger(exam.endedAt)||exam.endedAt>now)return;
  try{
    storage??=localStorage;
    let history=JSON.parse(storage.getItem(HISTORY_KEY)||'{}');
    if(!history||typeof history!=='object'||Array.isArray(history))return;
    let changed=false;
    for(const topic of exam.topics){
      if(!chapterReview(topic))continue;
      const id=topic.id;
      const prior=exam.results?.[id];
      const next=results[id];
      if(prior?.ok&&['correct','partial','incorrect'].includes(prior.verdict))continue;
      if(next?.ok!==true||!['incorrect','partial'].includes(next.verdict))continue;
      if(history[id]?.at>=exam.endedAt)continue;
      history=record(history,id,false,now);
      changed=true;
    }
    if(changed)storage.setItem(HISTORY_KEY,JSON.stringify(history));
  }catch{ /* A blocked local review queue must not interfere with the exam. */ }
}
