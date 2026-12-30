import {exercise} from './deck-bank.js'
import {initPlay,activity,extraCard,historyOf,crewOf} from './deck-play.js'
import {ROLES,SC,GEN,seats,roster,playerCard} from './deck-greece.js'
import qr from './deck-qr.js'
const site='https://6d9757cmp5-creator.github.io'
const entry=site+'/diasostiki-spoudi/case-roleplay.html'
const token=()=>crypto.randomUUID().replaceAll('-','')
const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
export async function deck(request,env){
 const {pathname}=new URL(request.url)
 // Browsers retain an existing room fragment when following this redirect.
 if(/^[/]deck[/]?$/.test(pathname)&&request.method==='GET'){
  return new Response(null,{status:302,headers:{location:entry+'?live=1','cache-control':'no-store'}})
 }
 if(pathname!=='/deck/api'||request.headers.get('origin')!==site)return reply({},403)
 const headers={'Access-Control-Allow-Origin':site,'Vary':'Origin',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type',
  'Access-Control-Max-Age':'600'}
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
 const response=await handle(request,env)
 const out=new Response(response.body,response)
 for(const [name,value] of Object.entries(headers))out.headers.set(name,value)
 return out
}
async function handle(request,env){
 if(request.method!=='POST'||request.headers.get('content-type')!=='application/json')return reply({},403)
 if(Number(request.headers.get('content-length')||0)>4096)return reply({},413)
 try{
 const raw=await request.text()
 if(raw.length>4096)return reply({},413)
 const d=JSON.parse(raw)
 if(d.op==='config')return reply(run({},d))
 if(d.op==='create')d.id=token().slice(0,16)
 if(typeof d.id!=='string'||!/^[a-f0-9]{16}$/.test(d.id))return reply({error:'Το δωμάτιο δεν βρέθηκε.'},404)
 const room=env.CHANNELS.get(env.CHANNELS.idFromName('deck:'+d.id))
 return await room.fetch('https://deck.internal/room',{method:'POST',body:JSON.stringify({d})})
 }catch{return reply({error:'Η σύνδεση απέτυχε. Δοκίμασε ξανά.'},400)}
}
export async function roomRequest(instance,request){
 const {d}=await request.json()
 try{return reply(run(instance,d))}catch(e){return reply({error:e.message},400)}
}
// A separate object per random invitation. No names or messages written to storage.
function run(instance,d){
 let r=instance.deckRoom
 if(r&&Date.now()>=r.expires)r=instance.deckRoom=null
 const host=['config','create'].includes(d.op)||!!(r&&d.admin===r.admin)
const time=()=>Math.floor((r.ms+(r.start?Date.now()-r.start:0))/1000)
const allowed=(s,id)=>roster(s).some(x=>x.id===id)
const check=(ok,msg='Μη έγκυρη επιλογή')=>{if(!ok)throw Error(msg)}
function api(){
 const {op,id,key,role}=d
 if(host&&op==='config')return {cases:SC.map(s=>({title:s.title,tag:s.tag,source:s.source,mass:!!s.mass,roles:roster(s).map(x=>x.id)})),roles:[...ROLES,...seats],gen:GEN,id:r?.id}
 if(host&&op==='create'){
  let s=SC[d.index]
  if(d.custom){
   check(Array.isArray(d.custom)&&d.custom.length===5&&d.custom.every(x=>typeof x==='string'&&x.trim()&&x.length<=180))
   s=exercise('Δικό μου',...d.custom)
  }
  check(!r&&Number.isInteger(d.index)&&s&&(!s.mass||d.roles?.length>=6)&&[0,1,2].includes(d.diff)&&Array.isArray(d.roles)&&d.roles.length>0&&new Set(d.roles).size===d.roles.length&&d.roles.every(x=>allowed(s,x)))
  const id=d.id,url=entry+'#'+id,q=qr(0,'M');q.addData(url);q.make()
  r={id,admin:token(),expires:Date.now()+14400000,s,diff:d.diff,url,qr:q.createDataURL(6,24),roles:roster(s).filter(x=>d.roles.includes(x.id)),players:new Map(),log:[],stage:0,ms:0,start:0,rev:0}
  initPlay(r)
  return {id,admin:r.admin}
 }
 check(r&&r.id===id,'Το δωμάτιο έκλεισε ή ο σύνδεσμος δεν ισχύει.')
 if(!host&& !['state','join','leave','ack'].includes(op))throw Error('Μόνο ο αρχηγός μπορεί να εκτελέσει αυτή την ενέργεια.')
 activity(r,d,host,time(),check)
 if(host){
  if(op==='close'){r=null;return {}}
  if(op==='remove'){r.players.delete(role);r.rev++}
  if(op==='timer'){if(r.start){r.ms+=Date.now()-r.start;r.start=0}else r.start=Date.now()}
  if(op==='stage'){check(Number.isInteger(d.value)&&r.s.stages[d.value]);r.stage=d.value;r.rev++}
 }
 const slots=r.roles.map(({id,name})=>{const p=r.players.get(id);return {id,name,crew:crewOf(id),taken:!!p,...(host&&p?{user:p.name,assignment:p.assignment,online:Date.now()-p.last<14000}: {})}})
 const common={sec:time(),running:!!r.start,rev:r.rev}
 if(host)return {...common,assessments:r.assessments||{},slots,mass:!!r.s.mass,patients:r.cases.map(x=>({...x,hidden:historyOf(r,x.id)})),timeline:r.timeline,pending:r.pending,auto:r.auto,url:r.url,qr:d.known?undefined:r.qr,arrest:r.s.id==="arrest",title:r.s.title,scene:r.s.arrival,stage:r.stage,stages:r.s.stages,log:r.log,goals:r.s.goals}
 if(op==='join'){
  const name=String(d.name||'').trim()
  check(name&&name.length<=32&&slots.some(x=>x.id===role),'Δώσε όνομα και ρόλο')
  check(!r.players.has(role),'Ο ρόλος μόλις καλύφθηκε. Διάλεξε άλλον.')
  check(![...r.players.values()].some(p=>p.name.toLowerCase()===name.toLowerCase()),'Το όνομα χρησιμοποιείται ήδη.')
  const p={name,assignment:r.rev+1,key:token(),last:Date.now(),messages:[]};r.players.set(role,p);r.timeline.unshift({at:time(),text:name+" · "+slots.find(x=>x.id===role).name});r.timeline.length=Math.min(r.timeline.length,150);r.rev++;return {key:p.key}
 }
 const current=[...r.players.keys()].find(id=>r.players.get(id).key===key)
 const p=r.players.get(current)
 if(!p)return {slots,rev:r.rev}
 if(op==='ack'){
  for(const row of p.messages)if(!row.seen&&row.m.id===d.item){row.seen=true;row.m.read++;r.rev++}
 }
 if(op==='leave'){r.players.delete(current);r.rev++;return {}}
 p.last=Date.now()
 if(d.rev===r.rev)return {...common,unchanged:true}
 const messages=p.messages.map(row=>{
  if(!row.received){row.m.delivered++;row.received=true}
  const {id,text,to,at}=row.m
  return {id,text,to,at,seen:row.seen}
 })
 return {...common,name:p.name,current,crew:crewOf(current),role:r.roles.find(x=>x.id===current).name,scene:r.s.arrival,event:r.s.stages[r.stage].event,card:extraCard(r,current,playerCard(r.s,current,r.stage,r)),messages}
}

 const result=api()
 instance.deckRoom=r
 return result
}
