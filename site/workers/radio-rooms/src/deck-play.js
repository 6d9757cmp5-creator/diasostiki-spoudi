import {playerCard} from './deck-greece.js'
import {linesFor} from './deck-bank.js'

export const crewOf=id=>id.startsWith('team')?Math.ceil(Number(id.slice(4))/2):['medic1','medic2','driver','lead'].includes(id)?1:id==='crew2'?2:0
const clampText=(v,n=100)=>typeof v==='string'?v.trim().slice(0,n):''
const labels=['Σκηνή','Διαλογή','Φροντίδα','Διακομιδή','Υποδοχή']
const events=['Αλλάζει το σημείο συνάντησης. Επιβεβαιώστε την πρόσβαση.','Το κέντρο ζητά σύντομη αναφορά.','Ο συνοδός δίνει αντικρουόμενη πληροφορία.','Υπάρχει καθυστέρηση στην παραλαβή. Επανεκτιμήστε.','Η επικοινωνία διακόπηκε. Επαναλάβετε την τελευταία εντολή.']
export function initPlay(r){
 r.timeline=[];r.pending=[];r.auto=0;r.serial=0;r.cases=[]
 for(const x of r.roles.filter(x=>/^victim\d+$/.test(x.id)||x.id==='patient')){
  r.cases.push({id:x.id,name:x.name,zone:0,color:0,crew:'',dest:'',condition:'Αρχική εικόνα',values:['','','',''],vis:false,history:false,attempt:0})
 }
 if(!r.cases.length&&!r.s.mass)r.cases.push({id:'patient',name:'Ασθενής',zone:0,color:0,crew:'',dest:'',condition:'Αρχική εικόνα',values:['','','',''],vis:false,history:false,attempt:0})
}
export function activity(r,d,host,now,check){
 const {op,role}=d
 const record=text=>{r.timeline.unshift({at:now,text});r.timeline.length=Math.min(150,r.timeline.length);r.rev++}
 function send(to,text){
  const group=to.startsWith('group-')?Number(to.slice(6)):0
  const targets=[...r.players].filter(([id])=>to==='all'||id===to||(group&&crewOf(id)===group)).map(([,p])=>p)
  if(!targets.length)return false
  const name=to==='all'?'Όλοι':group?'Πλήρωμα '+group:targets[0].name
  const m={id:++r.serial,text,at:now,to:name,total:targets.length,delivered:0,read:0}
  for(const p of targets){p.messages.unshift({m,received:false,seen:false});p.messages.length=Math.min(50,p.messages.length)}
  r.log.unshift(m);r.log.length=Math.min(100,r.log.length);record('Μήνυμα → '+name+' · '+text)
  return true
 }
 // A private message belongs to one player in one role, even after a swap.
 r.pending=r.pending.filter(item=>{
  if(item.assignment==null||r.players.get(item.role)?.assignment===item.assignment)return true
  record('Ακύρωση · άλλαξε ο παραλήπτης · '+item.to)
  return false
 })
 if(r.start){
  for(const x of r.cases)if(x.follow&&x.follow.at<=now){
   x.values=x.follow.values;x.condition=x.follow.condition;x.attempt++;x.follow=null
   record(x.name+' · Επανεκτίμηση · '+x.condition+' · '+x.values.map((v,i)=>v?['Σφύξεις ','Αναπνοές ','SpO₂ ','ΑΠ '][i]+v:'').filter(Boolean).join(' · '))
  }
  for(const item of r.pending.filter(x=>x.when<=now)){
   if(!send(item.role,item.text))record('Χωρίς παραλήπτη · '+item.text)
  }
  r.pending=r.pending.filter(x=>x.when>now)
  if(r.auto&&now>=r.next){send('all',events[Math.floor(Math.random()*events.length)]);r.next=now+r.auto}
 }
 if(!host)return
 if(op==='send'){
  const text=clampText(d.text,400)
  check(text&&typeof role==='string','Έλεγξε μήνυμα και παραλήπτη.')
  const player=r.players.get(role)
  if(role!=='all'&&!role.startsWith('group-')){
   check(player&&player.assignment===d.assignment,'Ο παραλήπτης άλλαξε. Επίλεξε ξανά παραλήπτη.')
  }
  if(d.delay){
   check(Number.isInteger(d.delay)&&d.delay>0&&d.delay<=3600&&r.pending.length<25)
   const to=player?player.name+' · '+r.roles.find(x=>x.id===role).name:(role==='all'?'Όλοι':'Πλήρωμα '+role.slice(6))
   r.pending.push({id:++r.serial,role,text,when:now+d.delay,to,assignment:player?.assignment})
   record('Προγραμματισμός σε '+d.delay+' δευτ.')
  }else check(send(role,text),'Δεν υπάρχει διαθέσιμος παραλήπτης.')
 }
 if(op==='cancel'){r.pending=r.pending.filter(x=>x.id!==d.item);record('Ακύρωση απροόπτου')}
 if(op==='auto'){check([0,60,120,300,600].includes(d.seconds));r.auto=d.seconds;r.next=now+d.seconds;record(r.auto?'Τυχαίο απρόοπτο ανά '+r.auto+' δευτ.':'Διακοπή τυχαίων απροόπτων')}
 if(op==='swap'){
  const a=r.players.get(role),b=r.players.get(d.other)
  check(a&&role!==d.other&&r.roles.some(x=>x.id===d.other))
  a.assignment=r.rev+1
  if(b)b.assignment=r.rev+1
  r.players.set(d.other,a);if(b)r.players.set(role,b);else r.players.delete(role)
  record('Αλλαγή ρόλου · '+a.name+' → '+r.roles.find(x=>x.id===d.other).name)
 }
 if(op==='update'){
  const x=r.cases.find(x=>x.id===role)
  check(x&&Number.isInteger(d.zone)&&labels[d.zone]&&Number.isInteger(d.color)&&d.color>=0&&d.color<=4)
  check(Array.isArray(d.values)&&d.values.length===4&&d.values.every(v=>typeof v==='string'&&/^[0-9.,/ ]{0,12}$/.test(v)))
  check(['Αρχική εικόνα','Βελτίωση','Σταθερή εικόνα','Επιδείνωση'].includes(d.condition))
  const action=clampText(d.action,180)
  let follow=null
  if(d.after){
   check([30,60,120,300].includes(d.after)&&['Βελτίωση','Σταθερή εικόνα','Επιδείνωση'].includes(d.nextCondition))
   check(Array.isArray(d.future)&&d.future.length===4&&d.future.every(v=>typeof v==='string'&&/^[0-9.,/ ]{0,12}$/.test(v)))
   follow={at:now+d.after,condition:d.nextCondition,values:d.future.map((v,i)=>v||d.values[i])}
  }
  x.follow=follow
  Object.assign(x,{zone:d.zone,color:d.color,crew:clampText(d.crew,25),dest:clampText(d.dest,60),condition:d.condition,values:d.values,vis:!!d.vis,history:!!d.history})
  x.attempt++
  if(follow)record(x.name+' · Προγραμματισμένη επανεκτίμηση σε '+d.after+' δευτ.')
  record([x.name,action,x.condition,labels[x.zone],['Χωρίς διαλογή','Κόκκινο','Κίτρινο','Πράσινο','Μαύρο'][x.color],x.crew,x.dest,x.values.map((v,i)=>v?['Σφύξεις ','Αναπνοές ','SpO₂ ','ΑΠ '][i]+v:'').filter(Boolean).join(' · ')].filter(Boolean).join(' / '))
 }
 if(op==='assess'){
  const criteria=['Ασφάλεια σκηνής','Συνεννόηση και ανάθεση','Επανεκτίμηση','Παράδοση',...r.s.goals]
  check(d.who==='Ομάδα'||[...r.players.values()].some(p=>'Παίκτης '+p.name===d.who))
  check(criteria.includes(d.item)&&['','Ολοκληρώθηκε','Χρειάζεται βελτίωση','Παράλειψη','Δεν εφαρμόζεται'].includes(d.value))
  r.assessments??={}
  r.assessments[d.who]??={}
  r.assessments[d.who][d.item]=d.value
  record(d.who+' · '+d.item+' · '+(d.value||'Δεν αξιολογήθηκε'))
 }
 if(op==='note'){const t=clampText(d.text,320);check(t);record(t)}
 if(op==='timer')record(r.start?'Παύση':'Έναρξη ή συνέχεια')
 if(op==='stage'&&r.s.stages[d.value])record('Στάδιο · '+r.s.stages[d.value].label)
 if(op==='remove'&&r.players.has(role))record('Αποσύνδεση · '+r.players.get(role).name)
}
export function patientLine(s,id){
 const n=Number(id.slice(6))-1
 return linesFor(s)?.[n]
}
export function extraCard(r,id,card){
 const pt=r.cases.find(x=>x.id===id)
 if(pt&&r.s.mass){
  const line=patientLine(r.s,id)
  if(line)card.parts[0].lines=[line]
 }
 if(!r.s.mass&&r.s.privateFact&&id==='relative')card.who='Είσαι ο συνοδός. Άφησε τους διασώστες να κάνουν τις ερωτήσεις.'
 if(!r.s.mass&&r.s.privateFact&&id==='patient')card.who='Υποδύσου το πρόσωπο της σκηνής. Για βρέφος ή άτομο χωρίς επαφή μίλησε ως συνοδός.'
 if(pt&&!r.s.mass&&r.s.privateFact)card.secret={h:'Μόνο αν ερωτηθείς',lines:[r.s.privateFact]}
 if(r.s.id==='arrest'&&r.stage<2&&id==='patient')card.parts=[{h:'Προσομοίωση',lines:['Μείνε χωρίς λεκτική ανταπόκριση. Οι πράξεις γίνονται μόνο σε πρόπλασμα.']}]
 const team=crewOf(id)
 for(const x of r.cases){
  const own=x.id===id
  if(!own&&!team&&!['triage','command','transport','count','reception','doctor','nurse','tepdoc'].includes(id))continue
  if(!x.attempt)continue
  const lines=[x.condition]
  if(!own){
   if(x.vis)lines.push(...x.values.map((v,i)=>v?['Σφύξεις / λεπτό','Αναπνοές / λεπτό','SpO₂ %','ΑΠ mmHg'][i]+' · '+v:'').filter(Boolean))
   if(x.history)lines.push(...historyOf(r,x.id))
   if(r.s.mass)lines.push(labels[x.zone],['','Κόκκινο','Κίτρινο','Πράσινο','Μαύρο'][x.color],x.crew,x.dest)
  }
  card.parts.unshift({h:x.name+' · Επανεκτίμηση '+x.attempt,lines})
 }
 return card
}
export function historyOf(r,id){
 const s=r.s
 return r.s.mass?[patientLine(s,id)||playerCard(s,id,r.stage,r).parts[0].lines[0]||s.arrival]:s.relative?.secret||[s.privateFact||s.patient.say||s.arrival]
}
