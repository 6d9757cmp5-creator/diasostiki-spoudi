/**
 * Initial assessment (placement): 20–50 questions per route, then one concrete next step.
 * Pure functions, no storage or network. The page reads and writes the state under STORAGE_KEY.
 * It never changes scores or progress elsewhere: it only suggests where to start.
 */
export const STORAGE_KEY='ekab.placement.v1';
export const ROUTES=Object.freeze({
 saek:{label:'ΣΑΕΚ',count:40,min:20},
 eoppep:{label:'ΕΟΠΠΕΠ',count:20,min:20}
});
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
/** Small seeded generator: the same seed always gives the same order, so a saved assessment resumes identically. */
export function rng(seed){let a=hash(seed);return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}};
function shuffle(list,seed){const r=rng(seed),a=list.slice();for(let i=a.length-1;i>0;i--){const k=Math.floor(r()*(i+1));[a[i],a[k]]=[a[k],a[i]]}return a}

/**
 * Question ids for a route. ΣΑΕΚ: the same number from every course (round-robin), so each course is measured.
 * ΕΟΠΠΕΠ: half from group Α, half from group Β.
 */
export function pickQuestions(route,bank,{count,seed}={}){
 const n=Math.max(20,Math.min(50,count||ROUTES[route].count));
 if(route==='eoppep'){
  const g=x=>shuffle(bank.filter(q=>q.group===x),seed+':'+x).map(q=>q.id);
  const a=g('A'),b=g('B'),out=[];
  for(let i=0;out.length<n&&(i<a.length||i<b.length);i++){if(i<a.length&&out.length<n)out.push(a[i]);if(i<b.length&&out.length<n)out.push(b[i])}
  return shuffle(out,seed+':order');
 }
 const by=new Map();
 for(const q of bank){if(!by.has(q.courseId))by.set(q.courseId,[]);by.get(q.courseId).push(q)}
 const lists=[...by.keys()].sort((x,y)=>String(x).localeCompare(String(y))).map(id=>shuffle(by.get(id),seed+':'+id));
 const out=[];
 for(let round=0;out.length<n&&round<50;round++)for(const l of lists){if(out.length<n&&l[round])out.push(l[round].id)}
 return shuffle(out,seed+':order');
}
/** Four options for a ΣΑΕΚ question: the correct answer and three wrong ones, in a seeded order. */
export function buildOptions(q,mcq,seed){
 const wrong=Array.isArray(mcq?.[q.id])?mcq[q.id].slice(0,3):[];
 if(wrong.length<3)return null;
 return shuffle([{text:q.answer,right:true},...wrong.map(text=>({text,right:false}))],seed+':'+q.id);
}
const COURSE_ORDER=id=>Number(id)||99;
/** Result and one next step. Different answers give a different next step. */
export function summarize(route,state,bank){
 const byId=new Map(bank.map(q=>[q.id,q]));
 const asked=state.ids.map(id=>byId.get(id)).filter(Boolean);
 const done=asked.filter(q=>state.answers[q.id]);
 const right=done.filter(q=>state.answers[q.id].ok).length;
 const pct=done.length?Math.round(right/done.length*100):0;
 const level=pct<40?'Ξεκινάς από τα βασικά':pct<70?'Έχεις μια βάση':'Η βάση σου είναι δυνατή';
 if(route==='eoppep'){
  const stat={A:{right:0,total:0},B:{right:0,total:0}};
  for(const q of done){const s=stat[q.group];s.total++;if(state.answers[q.id].ok)s.right++}
  const ratio=x=>stat[x].total?stat[x].right/stat[x].total:1;
  const weak=ratio('A')<=ratio('B')?'A':'B';
  const missed=done.find(q=>q.group===weak&&!state.answers[q.id].ok);
  const next=missed
   ?{href:'theory.html?section=study&question='+encodeURIComponent(missed.id),label:'Ομάδα '+(weak==='A'?'Α':'Β')+' · Ερώτηση '+missed.number,
     why:'Απάντησες σωστά '+stat[weak].right+' από '+stat[weak].total+' ερωτήσεις της Ομάδας '+(weak==='A'?'Α':'Β')+'.'}
   :{href:'theory.html?mode=exam',label:'Εξάσκηση ΕΟΠΠΕΠ',why:'Τα πήγες καλά σε όλες τις ερωτήσεις. Συνέχισε με εξάσκηση.'};
  return {route,right,total:done.length,pct,level,groups:stat,next};
 }
 const courses={};
 for(const q of done){const c=courses[q.courseId]??={id:q.courseId,course:q.course,right:0,total:0,firstMissed:null};
  c.total++;if(state.answers[q.id].ok)c.right++;else if(!c.firstMissed)c.firstMissed=q;}
 const list=Object.values(courses).sort((a,b)=>a.right/a.total-b.right/b.total||COURSE_ORDER(a.id)-COURSE_ORDER(b.id));
 const weak=list.find(c=>c.firstMissed);
 const next=weak
  ?{href:weak.firstMissed.href,label:weak.course+' · Κεφάλαιο '+weak.firstMissed.chapter,
    why:'Απάντησες σωστά '+weak.right+' από '+weak.total+' ερωτήσεις αυτού του μαθήματος.'}
  :{href:'saek-exams.html',label:'Εξετάσεις ΣΑΕΚ',why:'Τα πήγες καλά σε όλα τα μαθήματα. Συνέχισε με εξάσκηση.'};
 return {route,right,total:done.length,pct,level,courses:list,next};
}
