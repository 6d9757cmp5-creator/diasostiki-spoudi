import {ROLES,SC,GEN,seats,roster,playerCard} from './deck-greece.js'
import qr from './deck-qr.js'
import page from './deck-page.js'
const token=()=>crypto.randomUUID().replaceAll('-','')
const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
export async function deck(request,env){
 const {pathname,origin}=new URL(request.url)
 if(pathname==='/deck'&&request.method==='GET')return new Response(page,{headers:{
 'content-type':'text/html;charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer',
 'content-security-policy':"default-src 'self'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
 }})
 if(pathname!=='/deck/api'||request.method!=='POST'||request.headers.get('origin')!==origin||request.headers.get('content-type')!=='application/json')return reply({},403)
 if(Number(request.headers.get('content-length')||0)>4096)return reply({},413)
 try{
 const raw=await request.text()
 if(raw.length>4096)return reply({},413)
 const d=JSON.parse(raw)
 if(d.op==='config')return reply(run({},d,origin))
 if(d.op==='create')d.id=token()
 if(typeof d.id!=='string'||!/^[a-f0-9]{32}$/.test(d.id))return reply({error:'Το δωμάτιο δεν βρέθηκε.'},404)
 const room=env.CHANNELS.get(env.CHANNELS.idFromName('deck:'+d.id))
 return await room.fetch('https://deck.internal/room',{method:'POST',body:JSON.stringify({d,origin})})
 }catch{return reply({error:'Η σύνδεση απέτυχε. Δοκίμασε ξανά.'},400)}
}
export async function roomRequest(instance,request){
 const {d,origin}=await request.json()
 try{return reply(run(instance,d,origin))}catch(e){return reply({error:e.message},400)}
}
// A separate object per random invitation. No names or messages written to storage.
function run(instance,d,origin){
 let r=instance.deckRoom
 if(r&&Date.now()>=r.expires)r=instance.deckRoom=null
 const host=['config','create'].includes(d.op)||!!(r&&d.admin===r.admin)
const time=()=>Math.floor((r.ms+(r.start?Date.now()-r.start:0))/1000)
const allowed=(s,id)=>roster(s).some(x=>x.id===id)
const check=(ok,msg='Μη έγκυρη επιλογή')=>{if(!ok)throw Error(msg)}
function api(){
 const {op,id,key,role}=d
 if(host&&op==='config')return {cases:SC.map(s=>({title:s.title,source:s.source,mass:!!s.mass,roles:roster(s).map(x=>x.id)})),roles:[...ROLES,...seats],gen:GEN,id:r?.id}
 if(host&&op==='create'){
  const s=SC[d.index]
  check(!r&&Number.isInteger(d.index)&&s&&(!s.mass||d.roles?.length>=6)&&[0,1,2].includes(d.diff)&&Array.isArray(d.roles)&&d.roles.length>0&&new Set(d.roles).size===d.roles.length&&d.roles.every(x=>allowed(s,x)))
  const id=d.id,url=origin+'/deck#'+id,q=qr(0,'M');q.addData(url);q.make()
  r={id,admin:token(),expires:Date.now()+14400000,s,diff:d.diff,url,qr:q.createDataURL(6,24),roles:roster(s).filter(x=>d.roles.includes(x.id)),players:new Map(),log:[],stage:0,ms:0,start:0,rev:0}
  return {id,admin:r.admin}
 }
 check(r&&r.id===id,'Το δωμάτιο έκλεισε ή ο σύνδεσμος δεν ισχύει.')
 if(!host&& !['state','join','leave'].includes(op))throw Error('Μόνο ο αρχηγός μπορεί να εκτελέσει αυτή την ενέργεια.')
 if(host){
  if(op==='close'){r=null;return {}}
  if(op==='remove'){r.players.delete(role);r.rev++}
  if(op==='timer'){if(r.start){r.ms+=Date.now()-r.start;r.start=0}else r.start=Date.now()}
  if(op==='stage'){check(Number.isInteger(d.value)&&r.s.stages[d.value]);r.stage=d.value;r.rev++}
  if(op==='send'){
   const txt=String(d.text||'').trim(),targets=role==='all'?[...r.players.values()]:[r.players.get(role)].filter(Boolean)
   check(txt&&txt.length<=400&&targets.length,'Έλεγξε μήνυμα και παραλήπτη')
   const m={text:txt,at:time(),to:role==='all'?'Όλοι':targets[0].name}
   for(const p of targets){p.messages.unshift(m);p.messages.length=Math.min(50,p.messages.length)}
   r.log.unshift(m);r.log.length=Math.min(100,r.log.length);r.rev++
  }
 }
 const slots=r.roles.map(({id,name})=>{const p=r.players.get(id);return {id,name,taken:!!p,...(host&&p?{user:p.name,online:Date.now()-p.last<14000}: {})}})
 const common={sec:time(),running:!!r.start,rev:r.rev}
 if(host)return {...common,slots,url:r.url,qr:d.known?undefined:r.qr,arrest:r.s.id==="arrest",title:r.s.title,scene:r.s.arrival,stage:r.stage,stages:r.s.stages,log:r.log,goals:r.s.goals}
 if(op==='join'){
  const name=String(d.name||'').trim()
  check(name&&name.length<=32&&slots.some(x=>x.id===role),'Δώσε όνομα και ρόλο')
  check(!r.players.has(role),'Ο ρόλος μόλις καλύφθηκε. Διάλεξε άλλον.')
  check(![...r.players.values()].some(p=>p.name.toLowerCase()===name.toLowerCase()),'Το όνομα χρησιμοποιείται ήδη.')
  const p={name,key:token(),last:Date.now(),messages:[]};r.players.set(role,p);r.rev++;return {key:p.key}
 }
 const p=r.players.get(role)
 if(!p||key!==p.key)return {slots,rev:r.rev}
 if(op==='leave'){r.players.delete(role);r.rev++;return {}}
 p.last=Date.now()
 if(d.rev===r.rev)return {...common,unchanged:true}
 return {...common,name:p.name,role:r.roles.find(x=>x.id===role).name,scene:r.s.arrival,event:r.s.stages[r.stage].event,card:playerCard(r.s,role,r.stage,r),messages:p.messages}
}

 const result=api()
 instance.deckRoom=r
 return result
}
