import {layoutCSS,layoutJS} from './deck-layout.js'
import {styles,controls} from './deck-ui.js'
export default String.raw`<!doctype html><html lang="el"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Τράπουλα Περιστατικού · Live</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#edf3f4;color:#142f40;font:16px/1.5 system-ui;overflow-wrap:anywhere}header{background:#102e41;color:white;padding:16px 4%;display:flex;align-items:center;justify-content:space-between;gap:12px}header b{color:#7ee8cf;letter-spacing:2px}main{max-width:1060px;margin:auto;padding:18px}article,aside{background:white;border:1px solid #d5e0e4;border-radius:18px;padding:clamp(15px,3vw,26px);margin-bottom:16px;min-width:0}article:only-child{max-width:730px;margin:auto}h1,h2,h3,p{margin:0 0 .65em}h1{font-size:clamp(22px,4vw,31px)}h2{font-size:21px}h3,label,summary{font-size:15px;font-weight:650;color:#385866;display:block;margin:12px 0 5px}summary{cursor:pointer;display:list-item}button,select,input,textarea{font:inherit;border:1px solid #acbfc6;border-radius:10px;padding:10px;min-height:44px;background:white;color:inherit;max-width:100%}select,input,textarea{width:100%;margin-bottom:8px}button{cursor:pointer;margin:3px 4px 3px 0;font-weight:600}button:hover{border-color:#008676}button:disabled{opacity:.5;cursor:default}.primary,.active{background:#006c60;color:white;border-color:#006c60}.primary{padding:12px 20px}.danger,#err{color:#a52a21}small{color:#4d6671}.scene,.msg{padding:14px;background:#dff5ee;border-radius:12px;margin:10px 0;white-space:pre-wrap}.msg{background:#fff0d6;border-left:4px solid #de7815}.roles{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:4px}.roles label{background:#f1f6f7;padding:9px;border-radius:8px;margin:0;display:flex;align-items:center;gap:8px}.roles input{width:20px;min-height:20px;margin:0;accent-color:#006c60}img{display:block;width:245px;max-width:100%;margin:auto}#err:not(:empty){position:sticky;top:0;background:#fff2ec;padding:12px;z-index:3}#clock{font-variant-numeric:tabular-nums;white-space:nowrap}#team{max-height:48vh;overflow:auto}#team div{padding:9px 0;border-bottom:1px solid #dde7ea}#team button{font-size:14px}#log{max-height:300px;overflow:auto}#feed:not(:empty){max-height:35vh;overflow:auto}ul{padding-left:22px}li{margin-bottom:6px}@media(min-width:750px){.grid{display:grid;grid-template-columns:36% minmax(0,1fr);gap:16px;align-items:start}}
footer{text-align:center;padding:1rem}footer a{color:#175364}body{min-height:100vh;background:linear-gradient(155deg,#def1ed,#f2f6fa 65%)}article,aside{box-shadow:0 10px 32px #143b5010}.roles label:has(:checked){background:#daf5ed;color:#08544c;outline:1px solid #65b7a5}#create{width:100%}#quick button{font-size:.92rem}header{position:sticky;top:0;z-index:2}#err:not(:empty){top:60px}#copy{width:100%}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #ef9b27}#timer{margin-bottom:12px}
dialog{width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;background:#102e41;color:#fff;border:0;padding:5vw;font-size:clamp(20px,3vw,40px);margin:0}dialog button{color:#102e41;font-size:17px}dialog strong{color:#7ee8cf}dialog p{white-space:pre-line}dialog img{max-height:30vh;object-fit:contain}dialog::backdrop{background:#102e41}
@media(max-width:749px){.grid{display:flex;flex-direction:column}.grid>*{width:100%}.grid.playing article{order:-1}header{font-size:14px}}
main[aria-busy=true]{cursor:progress}main[aria-busy=true] button{opacity:.65}#send:disabled{background:#365668;opacity:1}
${styles}${layoutCSS}</style>
<header><div><b>LIVE</b>　Τράπουλα Περιστατικού</div><strong id="clock"></strong></header><div id="err" role="alert"></div><main>Σύνδεση…</main><footer><a href="https://6d9757cmp5-creator.github.io/diasostiki-spoudi/tools.html">‹ Διασωστική Σπουδή · Εργαλεία</a></footer>
<script>
const host=!location.hash, $=s=>document.querySelector(s),main=$('main'),err=$('#err')
let admin=host?sessionStorage.getItem('deckAdmin'):null,id=host?(sessionStorage.getItem('deckRoom')||''):location.hash.slice(1),key=sessionStorage.getItem(id),role=sessionStorage.getItem(id+'role'),cfg,prev='',busy=false,mode='',rev=-1
function el(tag,text,cls){let n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function btn(t,fn,c){let n=el('button',t,c);n.onclick=fn;return n}
function opt(s,t,v){s.add(new Option(t,v))}
function time(n){return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
async function api(op,args={}){const res=await fetch('/deck/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,key,role,op,admin,...args}),signal:AbortSignal.timeout(15000)});let d=await res.json();if(d.error)throw Error(d.error);return d}
${controls}
${layoutJS}
function error(e){err.textContent=e.name==='Error'?e.message:'Χάθηκε η σύνδεση. Αυτόματη επανασύνδεση…'}
let polling=null
async function run(fn){
 if(busy)return
 busy=true
 main.inert=true
 main.setAttribute('aria-busy','true')
 const modal=$('dialog[open]')
 if(modal)modal.inert=true
 try{
  if(polling)await polling.catch(()=>{})
  err.textContent=''
  await fn()
 }catch(e){error(e)}
 finally{
  main.inert=false
  if(modal)modal.inert=false
  main.removeAttribute('aria-busy')
  busy=false
 }
}
function setup(){
 main.innerHTML='<article><small>ΑΡΧΗΓΟΣ　 /　 ΝΕΑ ΑΣΚΗΣΗ</small><h1>Στήσε το δωμάτιο</h1><p>100 περιστατικά · 16 μαζικά για έως 32 παίκτες</p><label for="case">Περιστατικό</label><select id="case"></select><small id="source"></small><label for="level">Δυσκολία</label><select id="level"><option>Αρχάριος</option><option selected>Μέσο</option><option>Προχωρημένο</option></select><label for="size">Παίκτες χωρίς τον αρχηγό</label><select id="size"></select><h3 id="count"></h3><div class="roles"></div><p></p><button class="primary" id="create">Δημιουργία δωματίου QR</button><p></p><small>Συμμετοχή από οποιοδήποτε δίκτυο. Μέγιστη διάρκεια 4 ώρες. Κράτησε ανοιχτή την καρτέλα. Τα δεδομένα είναι προσωρινά και μπορεί να χαθούν με διακοπή σύνδεσης ή επανεκκίνηση της υπηρεσίας. Μία θέση ανά ρόλο. Χρησιμοποιήστε ψευδώνυμα και μόνο φανταστικά περιστατικά. Εκπαιδευτική προσομοίωση. Οι κάρτες δεν αποτελούν κλινικό πρωτόκολλο.</small><details><summary>Πηγές για τα ελληνικά σενάρια</summary><p>Οι θεματικές επιλέχθηκαν με βάση δημοσιευμένα στοιχεία. Η σύνθεση της τράπουλας δεν αποτυπώνει τη συχνότητα κλήσεων του ΕΚΑΒ.</p><ul><li><a href="https://www.statistics.gr/el/statistics/-/publication/SDT04/2024">ΕΛΣΤΑΤ · Οδικά τροχαία 2024</a></li><li><a href="https://www.statistics.gr/documents/20181/18897987/DT_ergatika_atyxhmata_2024_GR.pdf/82b517e2-55bf-30fe-29b8-2253b36cd66b">ΕΛΣΤΑΤ · Εργατικά ατυχήματα 2024</a></li><li><a href="https://www.eody.gov.gr/images/epidimiologikes_ektheseis/ethsies/2024/epidimiologika-dedomena_fwd_ellada-2004-2024.pdf">ΕΟΔΥ · Συρροές 2004–2024</a></li><li><a href="https://www.statistics.gr/el/statistics/-/publication/SHE12/2023">ΕΛΣΤΑΤ · Κατηγορίες νοσηλείας</a></li><li><a href="https://civilprotection.gov.gr/odigies-prostasias">Πολιτική Προστασία</a></li><li><a href="https://www.moh.gov.gr/articles/citizen/xrhsima-thlefwna-amp-dieythynseis/203-210-7793777-kentro-dhlhthriasewn">Κέντρο Δηλητηριάσεων</a></li><li><a href="https://www.statistics.gr/documents/20181/18684450/DT_Fysiki_kinisi_2024.pdf/2e465b2a-edd5-c129-05c4-38bd0b5c5cd2">ΕΛΣΤΑΤ · Φυσική κίνηση</a></li><li><a href="https://www.hcg.gr/documents/9209/ΒΙΒΛΙΟ_ΠΑΡΑΤΗΡΗΤΗΡΙΟΥ_2024.pdf">Λιμενικό · Παρατηρητήριο ατυχημάτων</a></li></ul></details></article>'
 cfg.cases.forEach((c,i)=>opt($('#case'),(c.mass?'ΜΑΖΙΚΟ · ':'')+(i+1)+' · '+c.title,i))
 const chosen=()=>[...document.querySelectorAll('input:checked')].map(n=>n.value)
 function count(){let n=chosen().length;$('#count').textContent='2. Ρόλοι · '+n+' / '+$('#size').value;$('#create').disabled=n!==+$('#size').value}
 function init(change){let size=$('#size'),scenario=cfg.cases[$('#case').value],n=change?.target?.id==='case'?(scenario.mass?12:4):+size.value||4;size.replaceChildren();let roles=scenario.roles
 $('#source').textContent=(scenario.mass?'6–32 παίκτες · ':'')+(scenario.source?'Θεματική αναφορά · '+scenario.source+' · υποθετικό σενάριο':'Εκπαιδευτικό σενάριο')
 const order=scenario.mass?roles:['medic1','patient','medic2','centre','relative','lead','driver','nurse','doctor','bystander','police','fire','tepdoc','crew2'].filter(x=>roles.includes(x))
 $('.roles').replaceChildren();order.forEach((v,i)=>{if(!scenario.mass||i>=5)opt(size,i+1,i+1);let l=el('label'),c=el('input');c.type='checkbox';c.checked=i<n;c.value=v;c.onchange=count;l.append(c,cfg.roles.find(x=>x.id===v).name);$('.roles').append(l)});size.value=Math.min(n,order.length);count()}
 $('#case').onchange=init;$('#size').onchange=init;init();extras();arrangeSetup()
 $('#create').onclick=()=>run(async()=>{const created=await api('create',{index:+$('#case').value,diff:$('#level').selectedIndex,roles:chosen(),custom:cfg.cases[$('#case').value].custom});id=created.id;admin=created.admin;sessionStorage.setItem('deckRoom',id);sessionStorage.setItem('deckAdmin',admin);await refresh()})
}
function command(op,args){return run(async()=>{await api(op,args);await refresh()})}
function dashboard(d){
 activeRoom=d
 if(!$('#team')){
 main.innerHTML='<div class="grid"><aside><h2>Συμμετοχή με QR</h2><small>Σάρωσε με την κάμερα ή άνοιξε τον σύνδεσμο.</small><img alt="QR δωματίου"><button id="copy">Αντιγραφή συνδέσμου</button><details><summary>Σύνδεσμος συμμετοχής</summary><p id="link"></p></details><h3 id="total"></h3><div id="team"></div><p></p><button class="danger" id="end">Κλείσιμο δωματίου</button></aside><article><small>ΠΙΝΑΚΑΣ ΑΡΧΗΓΟΥ</small><h1></h1><button id="timer" class="primary"></button><button id="present">Προβολή κοινού</button><dialog><strong></strong><p></p><img alt="QR συμμετοχής"><button id="back">Προηγούμενο</button><button id="next">Επόμενο</button><button id="exit">Έξοδος</button></dialog><div class="scene"></div><div id="stages"></div><hr><h2>Στείλε απρόοπτο</h2><label for="target">Παραλήπτης</label><select id="target"></select><div id="quick"></div><label for="txt">Μήνυμα · έτοιμο ή δικό σου</label><textarea rows="3" maxlength="400" id="txt"></textarea><button class="primary" id="send">Αποστολή</button><h3>Ιστορικό αποστολών</h3><div id="log"></div><details><summary>Στόχοι άσκησης</summary><ul></ul></details></article></div>'
 mountPanel(d);$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(d.url);$('#copy').textContent='Αντιγράφηκε ✓'}catch{$('#link').parentElement.open=true}};$('img').src=d.qr;$('#link').textContent=d.url;$('h1').textContent=d.title;d.goals.forEach(t=>$('ul').append(el('li',t)))
 $('#end').onclick=()=>{if(confirm('Να κλείσει η άσκηση για όλους;'))run(async()=>{await api('close');clearRoom();prev='';rev=-1;$('#clock').textContent='';setup()})}
 $('#timer').onclick=()=>{if(!activeRoom.running&&$('#tab1').getAttribute('aria-selected')==='true')$('#tab0').click();command('timer')}
 $('#present').onclick=()=>$('dialog').showModal()
 $('#exit').onclick=()=>$('dialog').close()
 $('dialog img').src=d.qr
 $('#target').onchange=()=>{let v=$('#target').value;$('#quick').replaceChildren();$('#txt').value='';if(!v)return;let list=(v==='all'||v.startsWith('group-'))?['Αλλάζει το σημείο συνάντησης','Ζητείται άμεση αναφορά','Έρχεται ενίσχυση']:d.arrest&&v==='patient'?['Ακολουθείς την κατάσταση του τρέχοντος σταδίου']:cfg.gen[v];list.forEach(t=>$('#quick').append(btn(t,()=>$('#txt').value=t)))}
 $('#send').onclick=()=>{
 const role=$('#target').value,text=$('#txt').value.trim(),button=$('#send')
 if(!role||!text){err.textContent='Επίλεξε παραλήπτη και γράψε ή διάλεξε μήνυμα.';return}
 button.disabled=true
 button.textContent='Αποστολή…'
 run(async()=>{
  if($('#target').value!==role)throw Error('Ο παραλήπτης άλλαξε. Έλεγξε ξανά την επιλογή.')
  await api('send',{role,text,delay:+$('#delay').value});$('#delay').value='0'
  $('#txt').value=''
  await refresh()
 }).finally(()=>{button.disabled=false;$('#delay').onchange()})
}
 }
 if(!$('#room'))arrangeRoom(d)
 $('#rosterStatus').textContent=d.slots.filter(s=>s.taken).length+' / '+d.slots.length+' θέσεις'
 $('dialog p').textContent=d.scene+'\n'+(d.stages[d.stage].event||'')
 $('#back').disabled=d.stage===0;$('#next').disabled=d.stage===d.stages.length-1
 $('#back').onclick=()=>command('stage',{value:d.stage-1})
 $('#next').onclick=()=>command('stage',{value:d.stage+1})
 $('#timer').textContent=d.running?'Παύση':d.sec?'Συνέχεια':'Έναρξη'
 let sig=JSON.stringify(d.slots)
 if(prev!==sig){prev=sig;let t=$('#target'),old=t.value;$('#team').replaceChildren();t.replaceChildren();opt(t,'Επίλεξε παραλήπτη','');opt(t,'Όλοι οι συμμετέχοντες','all')
 $('#total').textContent='Ομάδα · '+d.slots.filter(s=>s.taken).length+' / '+d.slots.length
 for(let s of d.slots){let row=el('div');row.style.setProperty('--team',palette[s.crew]);row.append(el('strong',s.name),el('span',s.taken?s.user+(s.online?' · online':' · εκτός σύνδεσης'):'Διαθέσιμος','user'));if(s.taken){opt(t,s.user+' · '+s.name,s.id);row.append(el('br'),btn('Ελευθέρωση',()=>{if(confirm('Αποσύνδεση για '+s.user+';'))command('remove',{role:s.id})}))}$('#team').append(row)}
 rosterExtras(d,t);t.value=old;if(t.selectedIndex<0){t.value='';t.onchange()}}
 const logSig=d.log.map(m=>[m.id,m.delivered,m.read].join('/')).join(',');if($('#log').dataset.sig!==logSig){$('#log').dataset.sig=logSig;$('#log').replaceChildren(...d.log.map(m=>el('p',time(m.at)+' · '+m.to+' — '+m.text+' · Παραδόθηκε '+m.delivered+'/'+m.total+' · Διαβάστηκε '+m.read+'/'+m.total)))}
 if(rev!==d.rev){redraw(d);rev=d.rev;$('.scene').textContent=d.scene+'\n'+(d.stages[d.stage].event||'');$('#stages').replaceChildren(...d.stages.map((s,i)=>btn(s.label,()=>command('stage',{value:i}),i===d.stage?'active':'')))}
}
function participant(d){
 if(!d.card){$('#clock').textContent='';latestMessage=0;
 if(mode!=='join'){mode='join';prev='';main.innerHTML='<article><h1>Μπες στην ομάδα</h1><p>Χρησιμοποίησε ψευδώνυμο. Μην καταχωρίζεις πραγματικά στοιχεία ασθενών.</p><label for="name">Όνομα ή ψευδώνυμο</label><input id="name" maxlength="32" autocomplete="off"><label for="role">Διαθέσιμος ρόλος</label><select id="role"></select><button class="primary">Πάρε την κάρτα σου</button></article>'
 $('main button').onclick=()=>run(async()=>{const v=$('#role').value;let j=await api('join',{name:$('#name').value,role:v});role=v;key=j.key;sessionStorage.setItem(id,key);sessionStorage.setItem(id+'role',role);await refresh()})}
 const sig=JSON.stringify(d.slots);if(sig!==prev){prev=sig;let select=$('#role'),old=select.value;select.replaceChildren();d.slots.filter(s=>!s.taken).forEach(s=>opt(select,s.name,s.id));if([...select.options].some(o=>o.value===old))select.value=old;$('main button').disabled=!select.length;if(!select.length)opt(select,'Το δωμάτιο γέμισε','')}
 return}
 if(mode==='play'&&rev===d.rev)return
 mode='play';rev=d.rev;let open=$('section details')?.open,opened=$('#past')?.open;const fresh=d.messages.length&&d.messages[0].id>latestMessage;if(fresh){latestMessage=d.messages[0].id;ping()}
 main.innerHTML='<article><small></small><h1></h1><div id="feed" aria-live="polite"></div><div class="scene"></div><section></section></article>'
 $('article').className='rolecard';$('article').style.setProperty('--team',palette[d.crew]);$('small').className='name';$('small').textContent=d.name;$('h1').textContent=d.role;$('.scene').textContent=d.scene+'\n'+(d.event||'')
 for(const m of d.messages){
  const n=el('div',time(m.at)+' · '+(m.to==='Όλοι'?'Ομάδα':m.to.startsWith('Πλήρωμα ')?m.to:'Προσωπικό')+'\n'+m.text,'msg'+(m.seen?' seen':''))
  if(!m.seen)n.append(btn('Διάβασα',()=>command('ack',{item:m.id})))
  $('#feed').append(n)
 }
 simplifyMessages(d,opened);if(fresh)window.scrollTo(0,0);let c=d.card,n=$('section');if(c.who!==d.role)n.append(el('p',c.who));if(c.mood)n.append(el('p',c.mood))
 for(let part of [...c.parts,c.secret].filter(Boolean)){let box=el(part===c.secret?'details':'div');if(part===c.secret)box.open=!!open;box.append(el(part===c.secret?'summary':'h3',part.h));let ul=el('ul');part.lines.filter(Boolean).forEach(l=>ul.append(el('li',l)));box.append(ul);n.append(box)}
 n.append(btn('Αποχώρηση',()=>{if(confirm('Απελευθέρωση ρόλου;'))command('leave')},'danger'))
}
let sync
function paintClock(){
 if(!sync)return
 const seconds=sync.sec+(sync.running?Math.floor((Date.now()-sync.at)/1000):0)
 $('#clock').textContent=time(seconds)+(sync.running?' ▶':' Ⅱ')
 if($('dialog strong'))$('dialog strong').textContent='ΑΣΚΗΣΗ  /  '+time(seconds)
}
setInterval(paintClock,250)
async function refresh(){let d=await api('state',{known:!!$('#team'),rev:mode==='play'?rev:-1});sync=d.sec==null?null:{at:Date.now(),sec:d.sec,running:d.running};if(host)dashboard(d);else if(!d.unchanged)participant(d);paintClock()}
async function poll(){if(!busy&&id){try{polling=refresh();await polling;if(err.textContent.startsWith('Χάθηκε'))err.textContent=''}catch(e){error(e);if(e.message.startsWith('Το δωμάτιο')){main.replaceChildren();if(host){clearRoom();setup()}else id=''}}finally{polling=null}}setTimeout(poll,document.hidden?5500:1800)}
function clearRoom(){sync=null;id='';admin=null;sessionStorage.removeItem('deckAdmin');sessionStorage.removeItem('deckRoom')}
async function start(){if(host){cfg=await api('config');if(!id)setup()}else if(!id)err.textContent='Σάρωσε το QR του αρχηγού.';poll()}
window.addEventListener('hashchange',()=>location.reload())
start().catch(e=>{error(e);main.replaceChildren(btn('Νέα προσπάθεια σύνδεσης',()=>location.reload(),'primary'))})
</script></html>
`
