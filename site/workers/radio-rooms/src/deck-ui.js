export const styles=String.raw`
header{flex-wrap:wrap;padding:9px 4%;gap:5px}header button{background:#23435b;color:#fff;border:0;font-size:14px;padding:8px}header div{flex:1}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}details{margin:10px 0;padding:4px 12px;border:1px solid #ccdce1;border-radius:12px}summary{margin:6px 0;padding:5px 0}details[open]>summary{color:#006c60}
#code{display:block;font:700 19px/2 monospace;letter-spacing:1px;text-align:center}#map{display:grid;gap:6px;margin:12px 0}#map>div{background:#edf4f6;padding:8px;border-radius:8px}#map b{display:block;font-size:.85rem}#map button{border-left:7px solid var(--mark);font-size:.88rem}
#history,#timeline{max-height:300px;overflow:auto}#timeline p,#log p{border-bottom:1px solid #bcd0d3;padding:6px 0;margin:0;font-size:.92rem}label input[type=checkbox]{width:20px;min-height:20px;vertical-align:middle;margin:0 6px 0 0}
#team>div,.rolecard{border-left:6px solid var(--team,#00796b);padding-left:12px}.rolecard{border-top:5px solid var(--team)}.rolecard h3{font-size:1.04rem}.rolecard section>div{border-top:1px solid #bfd4d9}.msg button{display:block;margin-top:8px}.msg.seen{background:#eef3f6;border-color:#789}
#notice{position:sticky;top:0;background:#16364c;color:white;text-align:center;z-index:4}#notice:not(:empty){padding:8px}#setupExtras{margin-bottom:12px}#joinCode{text-transform:uppercase}
#assessment button.active{outline:2px solid currentColor}.night{color-scheme:dark;background:#0a1a28;color:#ebf3f5}.night article,.night aside,.night details,.night #map>div{background:#122c3e;border-color:#385970}.night input,.night textarea,.night select,.night button:not(.primary,.active){background:#19394d;color:#eef6fa;border-color:#557185}.night details[open]>summary,.night summary,.night small,.night label,.night h3,.night footer a,.night a{color:#b6dfeb}.night .roles label,.night .msg.seen{background:#1b3a4b}.night .scene,.night .roles label:has(:checked){background:#12483e;color:#bff8e4}.night .msg{color:#fff3dc;background:#503820}.night #err:not(:empty){background:#542819;color:white}.night .danger{color:#ffb5af!important}.night option{color:#fff;background:#123047}
@media(max-width:520px){header div{font-size:.8rem}main{padding:9px}.pair{grid-template-columns:1fr}#map{grid-template-columns:1fr}#code{font-size:16px}#present{font-size:.88rem}.roles{grid-template-columns:1fr 1fr}.roles label{font-size:.87rem;padding:7px;min-width:0}.roles input{flex-shrink:0}}
`
export const controls=String.raw`
const palette=['#00796b','#2362b3','#9e4f0e','#763db3','#b33658','#247045']
const zones=['Σκηνή','Διαλογή','Φροντίδα','Διακομιδή','Υποδοχή']
const colors=['Χωρίς διαλογή','Κόκκινο','Κίτρινο','Πράσινο','Μαύρο']
const shortCode=()=>id.toUpperCase().match(/.{1,4}/g).join(' ')
let activeRoom,latestMessage=0,sound=false,audioCtx
const storage=(key,defaultValue)=>{try{return JSON.parse(localStorage.getItem('deck.'+key))??defaultValue}catch{return defaultValue}}
function saveLocal(key,value){try{localStorage.setItem('deck.'+key,JSON.stringify(value))}catch{err.textContent='Δεν είναι διαθέσιμη η τοπική αποθήκευση.'}}
const theme=btn('Σκούρο',()=>{document.body.classList.toggle('night');saveLocal('night',document.body.classList.contains('night'));themeName()})
function themeName(){theme.textContent=document.body.classList.contains('night')?'Φωτεινό':'Σκούρο'}
document.body.classList.toggle('night',storage('night',matchMedia('(prefers-color-scheme: dark)').matches));themeName()
$('header').append(theme)
const alertButton=btn('Ήχος: όχι',async()=>{
 sound=!sound;alertButton.textContent=sound?'Ήχος: ναι':'Ήχος: όχι'
 if(sound){try{audioCtx??=new AudioContext();await audioCtx.resume()}catch{}ping()}
})
if(!host)$('header').append(alertButton)
function ping(){
 if(!sound)return
 try{navigator.vibrate?.([120,60,120])}catch{}
 if(!audioCtx)return
 const osc=audioCtx.createOscillator(),gain=audioCtx.createGain()
 gain.gain.value=.08;gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.22)
 osc.frequency.value=790;osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+.23)
}
function extras(){
 const block=el('div');block.id='setupExtras'
 block.innerHTML='<details><summary>Έχω κωδικό συμμετοχής</summary><label for="joinCode">Κωδικός δωματίου</label><input id="joinCode" autocomplete="off" maxlength="24"><button id="joinByCode">Συμμετοχή</button></details><div class="pair"><label>Αναζήτηση<input type="search" id="searchCase" placeholder="π.χ. πτώση"></label><label>Επιλογή λίστας<select id="filter"><option value="">Όλα</option><option value="mass">Μαζικά</option><option value="fav">Αγαπημένα</option></select></label></div><button id="fav"></button><button id="shuffle">Τυχαίο περιστατικό</button><details id="custom"><summary>Γράψε δική σου κάρτα</summary><p>Μόνο φανταστικό υλικό. Δημιουργεί μία άσκηση με έναν ασθενή.</p></details>'
 $('label[for=case]').before(block)
 $('#joinByCode').onclick=()=>{const code=$('#joinCode').value.replace(/[ -]/g,'').toLowerCase();if(!/^[a-f0-9]{16}$/.test(code)){err.textContent='Ο κωδικός έχει 16 χαρακτήρες.';return}location.hash=code}
 for(const text of ['Τίτλος','Εικόνα άφιξης','Ατάκα ασθενούς','Κρυφό ιστορικό','Τι αλλάζει']){let l=el('label',text),input=el('input');input.maxLength=180;l.append(input);$('#custom').append(l)}
 $('#custom').append(btn('Χρήση κάρτας',()=>{const fields=[...document.querySelectorAll('#custom input')].map(e=>e.value.trim());if(fields.some(x=>!x)){err.textContent='Συμπλήρωσε όλα τα στοιχεία.';return}
 const i=cfg.cases.length
 cfg.cases.push({title:fields[0],source:'Δικό μου',custom:fields,roles:cfg.cases[33].roles})
 $('#filter').value='';$('#searchCase').value='';filter(i);$('#custom').open=false;err.textContent=''}))
 $('#case').after($('#fav'),$('#shuffle'),$('#custom'))
 const fav=new Set(storage('fav',[]))
 const normal=t=>t.toLocaleLowerCase('el').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ς','σ')
 const select=$('#case')
 function filter(preferred){
  const f=$('#filter').value,q=normal($('#searchCase').value),old=preferred??+select.value
  select.replaceChildren()
  cfg.cases.forEach((s,i)=>{if((f==='mass'&&!s.mass)||(f==='fav'&&!fav.has(i))||!normal(s.title+' '+(s.tag||'')).includes(q))return
   opt(select,(s.mass?'ΜΑΖΙΚΟ · ':'')+(i+1)+' · '+s.title,i)})
  const empty=!select.length
  if(empty)opt(select,'Δεν βρέθηκε περιστατικό','')
  if([...select.options].some(o=>+o.value===old))select.value=old
  select.disabled=empty;$('#size').disabled=empty;$('#shuffle').disabled=empty
  if(!empty)select.dispatchEvent(new Event('change'))
  else{$('.roles').replaceChildren();$('#count').textContent='';$('#create').disabled=true;$('#source').textContent=''}
  mark()
 }
 function mark(){$('#fav').textContent=fav.has(+select.value)?'Αφαίρεση από αγαπημένα':'Στα αγαπημένα';$('#fav').disabled=select.disabled||+select.value>=100}
 $('#fav').onclick=()=>{const i=+select.value;if(fav.has(i))fav.delete(i);else fav.add(i);saveLocal('fav',[...fav]);mark();if($('#filter').value==='fav')filter()}
 $('#shuffle').onclick=()=>{const n=select.length;select.selectedIndex=(select.selectedIndex+1+Math.floor(Math.random()*Math.max(n-1,1)))%n;select.dispatchEvent(new Event('change'))}
 $('#searchCase').oninput=()=>filter();$('#filter').onchange=()=>filter();select.addEventListener('change',mark);mark()
}
function mountPanel(d){
 const code=el('strong',shortCode());code.id='code';$('#copy').before(code)
 const details=el('details');details.id='clinic'
 details.innerHTML='<summary>Κάρτες ασθενών · ζωτικά και εξέλιξη</summary><p>Ο εκπαιδευτής επιλέγει την αντίδραση στην ενέργεια της ομάδας. Εισάγονται μόνο υποθετικές μετρήσεις.</p><div id="map"></div><label>Κάρτα<select id="person"></select></label><div id="hiddenFact" class="scene"></div><label>Ενέργεια ή παράλειψη<textarea id="action" maxlength="180" rows="2"></textarea></label><label>Εξέλιξη<select id="condition"><option>Αρχική εικόνα</option><option>Βελτίωση</option><option>Σταθερή εικόνα</option><option>Επιδείνωση</option></select></label><div id="vitals" class="pair"></div><label><input type="checkbox" id="vis">Δείξε τις μετρήσεις στο πλήρωμα</label><label><input type="checkbox" id="reveal">Αποκάλυψε το ιστορικό στο πλήρωμα</label><div id="assign" class="pair"><label>Διαλογή<select id="color"></select></label><label>Ζώνη<select id="zone"></select></label><label>Όχημα / πλήρωμα<input id="car" maxlength="25"></label><label>Νοσοκομείο<input id="dest" maxlength="60"></label></div><button class="primary" id="apply">Ενημέρωση κάρτας</button><small id="saved" role="status"></small>'
 $('#stages').after(details)
 details.hidden=!d.patients.length
 $('#assign').style.display=d.mass?'grid':'none'
 d.patients.forEach(x=>opt($('#person'),x.name,x.id))
 colors.forEach((x,i)=>opt($('#color'),x,i));zones.forEach((x,i)=>opt($('#zone'),x,i))
 for(const label of ['Σφύξεις / λεπτό','Αναπνοές / λεπτό','SpO₂ %','Πίεση mmHg']){
  const l=el('label',label),v=el('input');v.maxLength=12;v.placeholder='Δεν μετρήθηκε';l.append(v);$('#vitals').append(l)
 }
 const measurements=[...document.querySelectorAll('#vitals input')]
 const follow=el('details')
 follow.innerHTML='<summary>Επόμενη μέτρηση με χρονόμετρο</summary><label>Μετά την ενέργεια της ομάδας<select id="after"><option value="0">Χωρίς επόμενη μέτρηση</option><option value="30">Σε 30 δευτερόλεπτα</option><option value="60">Σε 1 λεπτό</option><option value="120">Σε 2 λεπτά</option><option value="300">Σε 5 λεπτά</option></select></label><label>Αναμενόμενη εικόνα της άσκησης<select id="then"><option>Σταθερή εικόνα</option><option>Βελτίωση</option><option>Επιδείνωση</option></select></label><small>Για κενά πεδία διατηρείται η προηγούμενη τιμή. Νέα ενημέρωση αντικαθιστά την εκκρεμή μέτρηση.</small>'
 const future=$('#vitals').cloneNode(true);future.id='future';follow.append(future);$('#apply').before(follow)
 $('#apply').after(el('p',null,'followStatus'))
 $('#person').onchange=()=>{
  for(const b of document.querySelectorAll('#map button'))b.setAttribute('aria-pressed',String(b.dataset.patient===$('#person').value))
  const x=activeRoom.patients.find(x=>x.id===$('#person').value);if(!x)return
  $('#after').value='0';future.querySelectorAll('input').forEach(v=>v.value='')
  $('.followStatus').textContent=x.follow?'Επόμενη μέτρηση · '+time(x.follow.at):''
  $('#hiddenFact').textContent='Μόνο για τον αρχηγό · '+x.hidden.join(' ')
  $('#action').value='';$('#saved').textContent='';$('#condition').value=x.condition
  measurements.forEach((v,i)=>v.value=x.values[i])
  $('#vis').checked=x.vis;$('#reveal').checked=x.history;$('#color').value=x.color;$('#zone').value=x.zone;$('#car').value=x.crew;$('#dest').value=x.dest
 }
 $('#person').onchange()
 $('#apply').onclick=()=>run(async()=>{
  const args={after:+$('#after').value,then:$('#then').value,future:[...future.querySelectorAll('input')].map(v=>v.value.trim()),role:$('#person').value,condition:$('#condition').value,values:measurements.map(v=>v.value.trim()),vis:$('#vis').checked,history:$('#reveal').checked,color:+$('#color').value,zone:+$('#zone').value,crew:$('#car').value,dest:$('#dest').value,action:$('#action').value}
  await api('update',args);await refresh();$('#person').onchange();$('#saved').textContent=' Η κάρτα ενημερώθηκε · '+time(activeRoom.sec)
 })
 const manage=el('details')
 manage.innerHTML='<summary>Αλλαγή ρόλων</summary><label>Παίκτης<select id="from"></select></label><label>Νέος ρόλος<select id="to"></select></label><small>Αν η θέση είναι κατειλημμένη, οι δύο παίκτες ανταλλάσσουν ρόλους.</small><button id="swap">Αλλαγή</button>'
 $('#team').after(manage)
 $('#swap').onclick=()=>command('swap',{role:$('#from').value,other:$('#to').value})
 const schedule=el('details')
 schedule.innerHTML='<summary>Προγραμματισμός και τυχαία απρόοπτα</summary><label>Αποστολή μηνύματος<select id="delay"><option value="0">Τώρα</option><option value="30">Σε 30 δευτερόλεπτα</option><option value="60">Σε 1 λεπτό</option><option value="120">Σε 2 λεπτά</option><option value="300">Σε 5 λεπτά</option></select></label><label>Τυχαίο σε όλους<select id="auto"><option value="0">Ανενεργό</option><option value="60">Κάθε λεπτό</option><option value="120">Κάθε 2 λεπτά</option><option value="300">Κάθε 5 λεπτά</option><option value="600">Κάθε 10 λεπτά</option></select></label><small>Ο χρόνος μετρά μόνο όταν τρέχει η άσκηση. Τα μηνύματα ακολουθούν τον επιλεγμένο ρόλο.</small><div id="pending"></div>'
 $('#send').before(schedule);$('#auto').value=d.auto;$('#auto').onchange=()=>command('auto',{seconds:+$('#auto').value})
 $('#delay').onchange=()=>$('#send').textContent=+$('#delay').value?'Προγραμματισμός':'Αποστολή'
 const review=el('details')
 review.innerHTML='<summary>Αξιολόγηση και ανασκόπηση</summary><label>Αξιολόγηση<select id="who"></select></label><div id="assessment"></div><label>Παράλειψη ή θέμα συζήτησης<textarea id="note" maxlength="220"></textarea></label><button id="record">Καταγραφή σημείωσης</button><h3>Τι κρατάμε; Τι αλλάζουμε στην επόμενη άσκηση;</h3><div id="timeline"></div><button id="export">Αποθήκευση ανασκόπησης</button>'
 $('#log').after(review)
 $('#record').onclick=()=>{if($('#note').value.trim())command('note',{text:$('#who').value+' · '+$('#note').value.trim()}).then(()=>$('#note').value='')}
 $('#who').onchange=()=>{
  const box=$('#assessment');box.replaceChildren()
  for(const item of ['Ασφάλεια σκηνής','Συνεννόηση και ανάθεση','Επανεκτίμηση','Παράδοση',...d.goals]){
   const label=el('label',item),selection=el('select')
   const prefix=$('#who').value+' · '+item+' · '
   for(const v of ['Δεν αξιολογήθηκε','Ολοκληρώθηκε','Χρειάζεται βελτίωση','Παράλειψη'])opt(selection,v,v)
   const past=activeRoom.timeline.find(x=>x.text.startsWith(prefix));if(past)selection.value=past.text.slice(prefix.length)
   selection.onchange=()=>command('note',{text:prefix+selection.value})
   label.append(selection);box.append(label)
  }
 }
 $('#export').onclick=()=>{
  const a=el('a'),text=[activeRoom.title,'Ανασκόπηση άσκησης · μόνο για την ομάδα',...activeRoom.timeline.slice().reverse().map(x=>time(x.at)+'  '+x.text)].join('\n')
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download='askisi.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
}
function rosterExtras(d,t){
 const from=$('#from'),to=$('#to'),who=$('#who'),keep=[from.value,to.value,who.value]
 for(const s of [from,to,who])s.replaceChildren()
 opt(who,'Ομάδα','Ομάδα')
 for(const slot of d.slots){
  opt(to,slot.name,slot.id)
  if(slot.taken){opt(from,slot.user+' · '+slot.name,slot.id);opt(who,slot.user+' · '+slot.name,'Παίκτης '+slot.user)}
 }
 ;[from,to,who].forEach((s,i)=>{if([...s.options].some(o=>o.value===keep[i]))s.value=keep[i]})
 $('#who').onchange()
 for(const n of new Set(d.slots.filter(s=>s.taken&&s.crew).map(s=>s.crew)))opt(t,'Πλήρωμα '+n+' · όλοι','group-'+n)
}
function redraw(d){
 const map=$('#map');map.replaceChildren()
 const selected=d.patients.find(x=>x.id===$('#person').value)
 if(selected){
  if($('.followStatus').textContent&&!selected.follow)$('#person').onchange()
  $('.followStatus').textContent=selected.follow?'Επόμενη μέτρηση · '+time(selected.follow.at):''
 }
 if(d.mass)zones.forEach((name,i)=>{
  const area=el('div');area.append(el('b',name))
  for(const x of d.patients.filter(x=>x.zone===i)){
   const tile=btn([x.name,colors[x.color],x.crew,x.dest].filter(Boolean).join(' · '),()=>{$('#person').value=x.id;$('#person').onchange();$('#person').focus()})
   tile.dataset.patient=x.id;tile.setAttribute('aria-pressed',String(x.id===$('#person').value));tile.style.setProperty('--mark',['#81939a','#d11e2d','#e3b000','#18904a','#090909'][x.color]);area.append(tile)
  }
  map.append(area)
 })
 $('#pending').replaceChildren(...d.pending.map(x=>{let p=el('p',time(x.when)+' · '+x.to+' · '+x.text);p.append(btn('Ακύρωση',()=>command('cancel',{item:x.id})));return p}))
 $('#timeline').replaceChildren(...d.timeline.map(x=>el('p',time(x.at)+' · '+x.text)))
}
`
