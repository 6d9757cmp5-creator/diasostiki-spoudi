/* Weekly question on the home page: «Πόσο σε βοήθησε η εφαρμογή αυτή την εβδομάδα;» 1–5. Shown once per week, only to students who studied on at least two days, until answered or put off
   with «Όχι τώρα». Sent through the same channel as «Αναφορά λάθους»; nothing about the student is sent. */
import {postReport} from './report.mjs?v=15';
const KEY='ekab.feedback.week.v1';
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};

/** ISO week, e.g. 2026-W49. */
export function isoWeek(d=new Date()){
 const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=t.getUTCDay()||7;
 t.setUTCDate(t.getUTCDate()+4-day);const y=t.getUTCFullYear(),w=Math.ceil(((t-Date.UTC(y,0,1))/86400000+1)/7);
 return y+'-W'+String(w).padStart(2,'0');
}
function due(){
 if(get(KEY)===isoWeek())return false;
 let days=[];try{days=JSON.parse(get('ekab.study.days.v1')||'[]')}catch{}
 return Array.isArray(days)&&new Set(days).size>=2;
}
function ratingControl(group, onSelect) {
 const choices = [...group.querySelectorAll('[data-r]')];
 function select(button) {
  if (!button || button.disabled) return;
  for (const option of choices) {
   option.setAttribute('aria-checked', String(option === button));
   option.tabIndex = option === button ? 0 : -1;
  }
  onSelect(Number(button.dataset.r));
 }
 for (const [i, button] of choices.entries()) {
  button.tabIndex = i === 0 ? 0 : -1;
  button.addEventListener('click', () => select(button));
  button.addEventListener('keydown', event => {
   if (event.altKey || event.ctrlKey || event.metaKey) return;
   const last = choices.length - 1;
   const next = {ArrowRight:i+1, ArrowDown:i+1, ArrowLeft:i-1, ArrowUp:i-1, Home:0, End:last};
   if (!Object.hasOwn(next, event.key)) return;
   event.preventDefault();
   const target = choices[(next[event.key] + choices.length) % choices.length];
   target.focus();
   select(target);
  });
 }
}
function mount(){
 const after=document.querySelector('main section[aria-labelledby="cont-h"]');
 if(!after||!due()||document.getElementById('weekly'))return;
 const box=document.createElement('section');box.id='weekly';box.className='b-section b-weekly';box.setAttribute('aria-labelledby','weekly-h');
 box.innerHTML=`<div class="b-weekly-card">
  <h2 id="weekly-h">Πόσο σε βοήθησε η εφαρμογή αυτή την εβδομάδα;</h2>
  <div class="b-weekly-rate" role="radiogroup" aria-label="Από 1 (καθόλου) έως 5 (πολύ)">${[1,2,3,4,5].map(n=>`<button type="button" role="radio" aria-checked="false" data-r="${n}">${n}</button>`).join('')}</div>
  <p class="b-weekly-ends"><span>Καθόλου</span><span>Πολύ</span></p>
  <p>Για προτάσεις: <a href="mailto:diasostikii+support@gmail.com">Υποστήριξη</a>.</p>
  <p class="b-weekly-msg" role="status" aria-live="polite"></p>
  <div class="b-weekly-act"><button type="button" class="b-btn ghost" data-later>Όχι τώρα</button><button type="button" class="b-btn" data-send disabled>Αποστολή</button></div>
 </div>`;
 after.after(box);
 let rating=0;
 const controls=box.querySelectorAll('button');
 function lock(sending){for(const control of controls)control.disabled=sending}
 const msg=box.querySelector('.b-weekly-msg'),send=box.querySelector('[data-send]');
 ratingControl(box.querySelector('.b-weekly-rate'), value => {
  msg.textContent='';
  rating=value;
  send.disabled=false;
 });
 box.querySelector('[data-later]').onclick=()=>{set(KEY,isoWeek());box.remove()};
 send.onclick=async()=>{
  if(send.disabled||!rating||!box.isConnected)return;
  const week=isoWeek();
  if(get(KEY)===week){box.remove();return}
  lock(true);msg.textContent='Αποστολή…';
  try{await postReport({kind:'feedback',rating,week});
   set(KEY,week);box.querySelector('.b-weekly-card').innerHTML='<h2 id="weekly-h">Ευχαριστούμε</h2><p class="b-weekly-msg">Η γνώμη σου στάλθηκε. Θα σε ξαναρωτήσουμε την επόμενη εβδομάδα.</p>';
   setTimeout(()=>box.remove(),4000);
  }catch(err){msg.textContent=err.message||'Δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.';lock(false)}
 };
}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',mount,{once:true});else mount();
