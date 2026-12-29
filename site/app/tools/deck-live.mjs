// Isolate the exercise controls from the site navigation.
export function mountDeck(container){
const root=container.attachShadow({mode:'open'})
root.innerHTML=`<style>
*{box-sizing:border-box}.deckApp{margin:0;background:transparent;color:var(--ink);font:inherit;line-height:1.5;overflow-wrap:anywhere}header{background:#102e41;color:white;padding:16px 4%;display:flex;align-items:center;justify-content:space-between;gap:12px}header b{color:#7ee8cf;letter-spacing:2px}main{max-width:1060px;margin:auto;padding:18px}article,aside{background:var(--raise);border:1px solid var(--line);border-radius:18px;padding:clamp(15px,3vw,26px);margin-bottom:16px;min-width:0}article:only-child{max-width:730px;margin:auto}h1,h2,h3,p{margin:0 0 .65em}h1{font-size:clamp(22px,4vw,31px)}h2{font-size:1.3125rem}h3,label,summary{font-size:0.9375rem;font-weight:650;color:var(--ink);display:block;margin:12px 0 5px}summary{cursor:pointer;display:list-item}button,select,input,textarea{font:inherit;border:1px solid #acbfc6;border-radius:10px;padding:10px;min-height:44px;background:var(--raise);color:inherit;max-width:100%}select,input,textarea{width:100%;margin-bottom:8px}button{cursor:pointer;margin:3px 4px 3px 0;font-weight:600}button:hover{border-color:var(--accent)}button:disabled{opacity:.5;cursor:default}.primary,.active{background:var(--accent);color:white;border-color:var(--accent)}.primary{padding:12px 20px}.danger,#err{color:#a52a21}small{color:var(--faint)}.scene,.msg{padding:14px;background:var(--accent-soft);border-radius:12px;margin:10px 0;white-space:pre-wrap}.msg{background:#fff0d6;border-left:4px solid #de7815}.roles{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:4px}.roles label{background:var(--surface);padding:9px;border-radius:8px;margin:0;display:flex;align-items:center;gap:8px}.roles input{width:20px;min-height:20px;margin:0;accent-color:var(--accent)}img{display:block;width:245px;max-width:100%;margin:auto}#err:not(:empty){position:sticky;top:0;background:#fff2ec;padding:12px;z-index:3}#clock{font-variant-numeric:tabular-nums;white-space:nowrap}#team{max-height:48vh;overflow:auto}#team div{padding:9px 0;border-bottom:1px solid var(--line)}#team button{font-size:0.875rem}#log{max-height:300px;overflow:auto}#feed:not(:empty){max-height:35vh;overflow:auto}ul{padding-left:22px}li{margin-bottom:6px}@container (min-width:750px){.grid{display:grid;grid-template-columns:36% minmax(0,1fr);gap:16px;align-items:start}}
footer{text-align:center;padding:1rem}footer a{color:#175364}article,aside{box-shadow:0 10px 32px #143b5010}.roles label:has(:checked){background:var(--accent-soft);color:var(--ink);outline:1px solid var(--accent)}#create{width:100%}#quick button{font-size:.92rem}header{position:sticky;top:0;z-index:2}#err:not(:empty){top:60px}#copy{width:100%}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #ef9b27}#timer{margin-bottom:12px}
@container (max-width:749px){.grid{display:flex;flex-direction:column}.grid>*{width:100%}.grid.playing article{order:-1}header{font-size:0.875rem}}
main[aria-busy=true]{cursor:progress}main[aria-busy=true] button{opacity:.65}#send:disabled{background:#365668;opacity:1}

header{flex-wrap:wrap;padding:9px 4%;gap:5px}header button{background:#23435b;color:#fff;border:0;font-size:0.875rem;padding:8px}header div{flex:1}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}details{margin:10px 0;padding:4px 12px;border:1px solid var(--line);border-radius:12px}summary{margin:6px 0;padding:5px 0}details[open]>summary{color:var(--accent)}
#code{display:block;font:700 19px/2 monospace;letter-spacing:1px;text-align:center}#map{display:grid;gap:6px;margin:12px 0}#map>div{background:var(--surface);padding:8px;border-radius:8px}#map b{display:block;font-size:.85rem}#map button{border-left:7px solid var(--mark);font-size:.88rem}
#history,#timeline{max-height:300px;overflow:auto}#timeline p,#log p{border-bottom:1px solid var(--line);padding:6px 0;margin:0;font-size:.92rem}label input[type=checkbox]{width:20px;min-height:20px;vertical-align:middle;margin:0 6px 0 0}
#team>div,.rolecard{border-left:6px solid var(--team,#00796b);padding-left:12px}.rolecard{border-top:5px solid var(--team)}.rolecard h3{font-size:1.04rem}.rolecard section>div{border-top:1px solid var(--line)}.msg button{display:block;margin-top:8px}.msg.seen{background:var(--surface);border-color:#789}
#notice{position:sticky;top:0;background:#16364c;color:white;text-align:center;z-index:4}#notice:not(:empty){padding:8px}#setupExtras{margin-bottom:12px}
#assessment button.active{outline:2px solid currentColor}.night{color-scheme:dark;background:transparent;color:var(--ink)}.night article,.night aside,.night details,.night #map>div{background:var(--raise);border-color:var(--line)}.night input,.night textarea,.night select,.night button:not(.primary,.active){background:var(--surface);color:var(--ink);border-color:#557185}.night details[open]>summary,.night summary,.night small,.night label,.night h3,.night footer a,.night a{color:var(--ink)}.night .roles label,.night .msg.seen{background:var(--surface)}.night .scene,.night .roles label:has(:checked){background:var(--accent-soft);color:var(--ink)}.night .msg{color:#fff3dc;background:#503820}.night #err:not(:empty){background:#542819;color:white}.night .danger{color:#ffb5af!important}.night option{color:#fff;background:var(--raise)}
@container (max-width:520px){header div{font-size:.8rem}main{padding:9px}.pair{grid-template-columns:1fr}#map{grid-template-columns:1fr}#code{font-size:1.0rem}.roles{grid-template-columns:1fr 1fr}.roles label{font-size:.87rem;padding:7px;min-width:0}.roles input{flex-shrink:0}}



.deckApp{margin:0}main{max-width:1160px;padding:0}header{padding:9px 14px;gap:10px}header b{margin-right:4px}header div{font-weight:600}header button{padding:9px 13px}#clock{font-size:1.1875rem}
button,input,textarea,select{min-width:0}button{line-height:1.35}input,textarea,select{font-size:1.0rem}button:hover{box-shadow:0 2px 6px #11353918}
[hidden]{display:none!important}.spread{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:start}
.surface{background:var(--paper);border:1px solid var(--border);border-radius:18px;padding:22px;min-width:0;box-shadow:0 6px 24px #0e354108}
.surface>h2{font-size:1.1875rem}.surface>h2:first-child{margin:0 0 12px}.surface>*:last-child{margin-bottom:0}
.kicker{font-weight:750;color:var(--strong);font-size:0.8125rem;letter-spacing:.07em;margin-bottom:4px}
.intro,.bar,.line{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
.intro{margin:0 0 18px}.intro h1,.bar h1{margin:0;font-size:clamp(21px,2.4vw,28px);line-height:1.25}
.intro p{margin:4px 0;color:var(--faint)}.intro details{background:var(--paper);margin:0;width:min(100%,310px)}
#setupExtras{margin-bottom:0}#setupExtras .pair{margin:0}#setupExtras label{margin:0}
#config .roles{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;max-height:clamp(250px,43vh,490px);overflow:auto;padding:3px;scrollbar-gutter:stable}
#config .roles label{min-height:47px;font-size:0.875rem;cursor:pointer}#source{display:block;color:var(--faint);margin:4px 0 12px}
#count{margin:0 0 9px;color:var(--strong);font-size:1.125rem}#create{margin:14px 0 0}#guide{max-width:860px;margin:17px auto}#guide details{background:transparent;border:0;padding:0;margin:0;font-size:.875rem;line-height:1.55}
#guide summary{display:grid;place-items:center;list-style:none;margin:0 0 0 auto;padding:0;width:44px;min-height:44px;font:400 14px/1 var(--font,system-ui);color:var(--faint)}
#guide summary::-webkit-details-marker{display:none}
#config #fav,#config #shuffle{font-size:0.875rem}#custom{margin-top:16px}#custom summary{font-weight:600}
.bar{margin-bottom:16px}.actions{display:flex;gap:8px}.actions button{margin:0!important}.bar>div:first-child{flex:1;min-width:min(290px,100%)}
#navWrap{position:sticky;top:var(--head,62px);z-index:1;background:var(--paper);border:1px solid var(--border);border-radius:14px;margin-bottom:16px;box-shadow:0 4px 12px #0e354110;padding:5px}
#tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
#tabs button{background:transparent;color:var(--faint);border:0;border-radius:10px;display:flex;align-items:center;justify-content:center;gap:9px;margin:0;padding:10px 4px;box-shadow:none}
#tabs button:hover{background:var(--soft)}#tabs button[aria-selected=true]{background:var(--accent);color:white}
#tabs svg{width:21px;height:21px;flex-shrink:0}#tabs button:focus-visible{outline-offset:-3px}
#room .scene{font-size:1.125rem;line-height:1.55;border-left:4px solid var(--accent);margin:14px 0;padding:17px}
#stages{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 16px}#stages button{margin:0;font-size:0.9375rem}
#quick{display:flex;gap:5px;flex-wrap:wrap}#quick button{margin:0;background:var(--tint);font-size:0.875rem}#send,#apply,#record{width:100%;margin:5px 0}
#team{max-height:52vh}#team>div{padding:8px 6px 8px 12px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:0 8px;font-size:0.9375rem}
#team br{display:none}#team strong{grid-column:1}#team button{grid-column:2;grid-row:1/3;margin:0;padding:6px}#team .user{color:var(--faint)}
#total{font-size:1.25rem;margin-top:0}.joinPanel{text-align:center}.joinPanel img{border-radius:12px;width:min(220px,100%);margin:8px auto}
#code{letter-spacing:1px;margin-bottom:6px}#end{margin-top:18px}#link{user-select:all;text-align:left}#log:empty:after{content:'Δεν έχουν σταλεί μηνύματα.';color:var(--faint)}
#clinic,#reviewPanel{margin:0;border:0;padding:0}#clinic>summary,#reviewPanel>summary{display:none}
#clinic .spread,#reviewPanel .spread{align-items:start}#map>div{display:flex;flex-wrap:wrap;gap:6px;padding:11px;background:var(--tint)}
#map b{width:100%}#map button{margin:0}#map button[aria-pressed=true]{outline:2px solid var(--strong)}
#vitals,#future,#assign{grid-template-columns:repeat(2,minmax(0,1fr))}#vitals label,#future label,#assign label{margin:3px 0}
#timeline{max-height:55vh}#assessment label{font-size:0.9375rem}#assessment select{margin-top:4px}
#room [role=tabpanel]:focus{outline:none}.rolecard{max-width:660px!important}.rolecard h1{margin:0}.rolecard .msg{margin-top:12px;max-height:none}.rolecard .msg button{width:100%;margin-bottom:0}
#feed:not(:empty){max-height:none;overflow:visible}.rolecard #past{margin:12px 0}.rolecard #past .pastList{overflow:auto;max-height:50vh}
.rolecard h3{margin-top:15px}.rolecard .scene{margin:14px 0}.rolecard .name{display:block;font-weight:700;color:var(--faint)}
#err:not(:empty){top:var(--head,62px)}.rolecard section p:empty{display:none}.deckApp{scroll-padding-top:calc(var(--head,62px) + 82px)}

/* Keep controls and team markers distinct on both surfaces. */


header b{color:#8df2d9}
main :is(input,textarea,select),.night main :is(input,textarea,select){border-color:var(--control);accent-color:var(--selected)}
main :is(input,textarea)::placeholder{opacity:1;color:#516875}
.night main :is(input,textarea)::placeholder{color:#b6cddb}
main button:not(.primary,.active),.night main button:not(.primary,.active){border-color:var(--control)}
#tabs button[aria-selected=true],main button.primary,main button.active{background:var(--selected);color:var(--on-selected);border-color:var(--selected);font-weight:700}
#tabs button[aria-selected=true] svg,main button.active svg{stroke-width:2.5}
#tabs button[aria-selected=true] span,main button.active{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:2px}
#tabs button{padding-bottom:12px}
#tabs button:focus-visible,.deckApp :is(button,input,textarea,select,summary,a):focus-visible{outline:3px solid var(--focus);outline-offset:2px}
header button:focus-visible{outline-color:#ffd477}

.night article.rolecard,.night #team>div{--night-team:color-mix(in srgb,var(--team) 58%,white)}
.night article.rolecard{border-left-color:var(--night-team);border-top-color:var(--night-team)}
.night #team>div{border-left-color:var(--night-team)}
.night #timeline p,.night #log p,.night #team>div{border-bottom-color:var(--border)}
.night .rolecard section>div{border-top-color:var(--border)}
#map button{border-left-color:var(--mark)}
#map button[aria-pressed=true]{font-weight:750;background:var(--soft)}
#map button[aria-pressed=true]:focus-visible{outline-color:var(--focus)}
#config .roles label:has(:checked){outline-color:var(--selected)}
#config .roles label:focus-within{outline:3px solid var(--focus);outline-offset:-2px}
#config .roles input:focus-visible{outline:none}
@container (max-width:550px){#tabs button{padding-bottom:9px}#tabs button[aria-selected=true] span{text-underline-offset:3px}}
@container (max-width:820px){
 .spread{grid-template-columns:minmax(0,1fr);gap:12px}main{padding:14px;max-width:680px}.surface{padding:16px}.intro{gap:10px;margin-bottom:12px}.intro details{width:100%}
 #tabs button{font-size:0.875rem;gap:5px}#room .scene{font-size:1.0rem;padding:13px}#navWrap{margin-bottom:12px}
 #config .roles{max-height:39vh}.bar{gap:10px;margin-bottom:12px}.actions{width:100%}.actions button{flex:1}
 #room .bar h1{font-size:1.25rem}#config .pair{grid-template-columns:repeat(2,minmax(0,1fr))}
 #timeline{max-height:420px}.surface>h2{font-size:1.125rem}#team{max-height:48vh}
}
@container (max-width:550px){
 main{padding:10px}header{padding:7px 10px;gap:5px}header div{font-size:0.8125rem;line-height:1.25}header button{font-size:0.75rem;padding:6px 8px}#clock{font-size:0.9375rem}
 .surface{border-radius:14px;padding:13px}#tabs button{font-size:clamp(11px,3.2vw,14px);padding:6px 0;gap:4px;flex-direction:column;letter-spacing:-.02em}
 #tabs{gap:1px}#navWrap{padding:3px;border-radius:12px}.actions button{padding:8px;font-size:0.875rem}
 #config .roles label{font-size:0.8125rem;padding:6px;gap:5px}#config .roles{gap:6px;scrollbar-gutter:auto}
 .kicker{font-size:0.75rem}#quick button{width:100%;text-align:left}#config #fav,#config #shuffle{font-size:0.8125rem;padding:7px}
 #map button{min-height:44px}#count{font-size:1.0625rem}.rolecard{padding:14px}.rolecard h1{font-size:1.5rem}
}
@container (max-width:369px){#config .pair,#config .roles{grid-template-columns:1fr}#team button{font-size:0.75rem}.surface{padding:11px}#tabs button{font-size:0.6875rem}.actions button{font-size:0.8125rem}}

:host{display:block;container-type:inline-size}
.deckApp{--paper:var(--raise);--tint:var(--surface);--border:var(--line);--strong:var(--link);
 --soft:var(--accent-soft);--faint:color-mix(in srgb,var(--ink) 70%,var(--bg));--control:color-mix(in srgb,var(--ink) 52%,var(--bg));
 --selected:var(--accent);--on-selected:var(--accent-ink);color:var(--ink)}
.deckApp main{padding:0}
.deckApp header{top:var(--top);background:var(--bg);color:var(--ink);padding-inline:0;margin-bottom:8px}
.deckApp header b,.deckApp a,.night a{color:var(--link)}
.deckApp header button{background:var(--accent-soft);color:var(--link);border-radius:var(--radius-in)}
.deckApp #navWrap,.deckApp #err:not(:empty){top:calc(var(--top) + var(--head,62px))}
.deckApp article,.deckApp aside,.deckApp .surface{border-radius:var(--radius)}
.deckApp :is(button,input,summary,select,textarea){scroll-margin-top:calc(var(--top) + var(--head,62px) + 85px)}
.deckApp #tabs button{overflow-wrap:anywhere;min-width:0}
.rating{min-width:0;border:0;border-top:1px solid var(--border);padding:12px 0;margin:0}
.rating legend{font-weight:650;padding:0 6px 0 0}
.ratingOptions{display:flex;flex-wrap:wrap;gap:6px}
.ratingOptions button{flex:1 1 125px;margin:0;font-size:.9rem}
#reviewSaved:empty,#reviewSummary:empty{display:none}
#reviewSaved{color:var(--strong)}
#reviewPhrases{margin-top:16px}
</style>
<div class="deckApp">
<header><div><b>LIVE</b></div><strong id="clock"></strong></header>
<div id="err" role="alert"></div><main>Σύνδεση…</main>
</div>`
const host=!/^#[a-f0-9]{16}$/i.test(location.hash), $=s=>root.querySelector(s),main=$('main'),err=$('#err')
let admin=host?sessionStorage.getItem('deckAdmin'):null,id=host?(sessionStorage.getItem('deckRoom')||''):location.hash.slice(1).toLowerCase(),key=sessionStorage.getItem(id),role=sessionStorage.getItem(id+'role'),cfg,prev='',busy=false,mode='',rev=-1
function el(tag,text,cls){let n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function btn(t,fn,c){let n=el('button',t,c);n.onclick=fn;return n}
function opt(s,t,v){s.add(new Option(t,v))}
function time(n){return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
async function api(op,args={}){const res=await fetch('https://ekab-spoudi-radio.6d9757cmp5.workers.dev/deck/api',{credentials:'omit',referrerPolicy:'no-referrer',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,key,role,op,admin,...args}),signal:AbortSignal.timeout(15000)});let d=await res.json();if(d.error)throw Error(d.error);return d}

const palette=['#00796b','#2362b3','#9e4f0e','#763db3','#b33658','#247045']
const zones=['Σκηνή','Διαλογή','Φροντίδα','Διακομιδή','Υποδοχή']
const colors=['Χωρίς διαλογή','Κόκκινο','Κίτρινο','Πράσινο','Μαύρο']
const shortCode=()=>id.toUpperCase().match(/.{1,4}/g).join(' ')
let activeRoom,latestMessage=0,sound=false,audioCtx
const storage=(key,defaultValue)=>{try{return JSON.parse(localStorage.getItem('deck.'+key))??defaultValue}catch{return defaultValue}}
function saveLocal(key,value){try{localStorage.setItem('deck.'+key,JSON.stringify(value))}catch{err.textContent='Δεν είναι διαθέσιμη η τοπική αποθήκευση.'}}
const scheme=matchMedia('(prefers-color-scheme: dark)')
function matchSite(){
 const theme=document.documentElement.dataset.theme
 $('.deckApp').classList.toggle('night',theme==='dark'||(theme!=='light'&&scheme.matches))
}
new MutationObserver(matchSite).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
scheme.addEventListener('change',matchSite)
matchSite()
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
 block.innerHTML='<div class="pair"><label>Αναζήτηση<input type="search" id="searchCase" placeholder="π.χ. πτώση"></label><label>Επιλογή λίστας<select id="filter"><option value="">Όλα</option><option value="mass">Μαζικά</option><option value="fav">Αγαπημένα</option></select></label></div><button id="fav"></button><button id="shuffle">Τυχαίο περιστατικό</button><details id="custom"><summary>Γράψε δική σου κάρτα</summary><p>Μόνο φανταστικό υλικό. Δημιουργεί μία άσκηση με έναν ασθενή.</p></details>'
 $('label[for=case]').before(block)
 for(const text of ['Τίτλος','Εικόνα άφιξης','Ατάκα ασθενούς','Κρυφό ιστορικό','Τι αλλάζει']){let l=el('label',text),input=el('input');input.maxLength=180;l.append(input);$('#custom').append(l)}
 $('#custom').append(btn('Χρήση κάρτας',()=>{const fields=[...root.querySelectorAll('#custom input')].map(e=>e.value.trim());if(fields.some(x=>!x)){err.textContent='Συμπλήρωσε όλα τα στοιχεία.';return}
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
  else{$('.roles').replaceChildren();$('#count').textContent='';$('#create').disabled=true;showSource()}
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
 const measurements=[...root.querySelectorAll('#vitals input')]
 const follow=el('details')
 follow.innerHTML='<summary>Επόμενη μέτρηση με χρονόμετρο</summary><label>Μετά την ενέργεια της ομάδας<select id="after"><option value="0">Χωρίς επόμενη μέτρηση</option><option value="30">Σε 30 δευτερόλεπτα</option><option value="60">Σε 1 λεπτό</option><option value="120">Σε 2 λεπτά</option><option value="300">Σε 5 λεπτά</option></select></label><label>Αναμενόμενη εικόνα της άσκησης<select id="then"><option>Σταθερή εικόνα</option><option>Βελτίωση</option><option>Επιδείνωση</option></select></label><small>Για κενά πεδία διατηρείται η προηγούμενη τιμή. Νέα ενημέρωση αντικαθιστά την εκκρεμή μέτρηση.</small>'
 const future=$('#vitals').cloneNode(true);future.id='future';follow.append(future);$('#apply').before(follow)
 $('#apply').after(el('p',null,'followStatus'))
 $('#person').onchange=()=>{
  for(const b of root.querySelectorAll('#map button'))b.setAttribute('aria-pressed',String(b.dataset.patient===$('#person').value))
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
  const args={after:+$('#after').value,nextCondition:$('#then').value,future:[...future.querySelectorAll('input')].map(v=>v.value.trim()),role:$('#person').value,condition:$('#condition').value,values:measurements.map(v=>v.value.trim()),vis:$('#vis').checked,history:$('#reveal').checked,color:+$('#color').value,zone:+$('#zone').value,crew:$('#car').value,dest:$('#dest').value,action:$('#action').value}
  await api('update',args);await refresh();$('#person').onchange();$('#saved').textContent=' Η κάρτα ενημερώθηκε · '+time(activeRoom.sec)
 })
 const manage=el('details')
 manage.innerHTML='<summary>Αλλαγή ρόλων</summary><label>Παίκτης<select id="from"></select></label><label>Νέος ρόλος<select id="to"></select></label><small>Αν η θέση είναι κατειλημμένη, οι δύο παίκτες ανταλλάσσουν ρόλους.</small><button id="swap">Αλλαγή</button>'
 $('#team').after(manage)
 $('#swap').onclick=()=>command('swap',{role:$('#from').value,other:$('#to').value})
 const schedule=el('details')
 schedule.innerHTML='<summary>Προγραμματισμός και τυχαία απρόοπτα</summary><label>Αποστολή μηνύματος<select id="delay"><option value="0">Τώρα</option><option value="30">Σε 30 δευτερόλεπτα</option><option value="60">Σε 1 λεπτό</option><option value="120">Σε 2 λεπτά</option><option value="300">Σε 5 λεπτά</option></select></label><label>Τυχαίο σε όλους<select id="auto"><option value="0">Ανενεργό</option><option value="60">Κάθε λεπτό</option><option value="120">Κάθε 2 λεπτά</option><option value="300">Κάθε 5 λεπτά</option><option value="600">Κάθε 10 λεπτά</option></select></label><small>Ο χρόνος μετρά μόνο όταν τρέχει η άσκηση. Τα προσωπικά μηνύματα ακυρώνονται αν αλλάξει ο κάτοχος του ρόλου.</small><div id="pending"></div>'
 $('#send').before(schedule);$('#auto').value=d.auto;$('#auto').onchange=()=>command('auto',{seconds:+$('#auto').value})
 $('#delay').onchange=()=>$('#send').textContent=+$('#delay').value?'Προγραμματισμός':'Αποστολή'
 const review=el('details')
 review.innerHTML='<summary>Αξιολόγηση και ανασκόπηση</summary><label>Αξιολόγηση<select id="who"></select></label><div id="assessment"></div><label>Παράλειψη ή θέμα συζήτησης<textarea id="note" maxlength="220"></textarea></label><button id="record">Καταγραφή σημείωσης</button><h3>Τι κρατάμε; Τι αλλάζουμε στην επόμενη άσκηση;</h3><div id="timeline"></div><button id="export">Αποθήκευση ανασκόπησης</button>'
 $('#log').after(review)
 $('#record').onclick=()=>{if($('#note').value.trim())return command('note',{text:$('#who').value+' · '+$('#note').value.trim()}).then(()=>$('#note').value='')}
 let assessmentWho=''
 const values=['Ολοκληρώθηκε','Χρειάζεται βελτίωση','Παράλειψη','Δεν εφαρμόζεται']
 const labels=['Έγινε','Θέλει βελτίωση','Παραλείφθηκε','Δεν εφαρμόζεται']
 const basics=['Ασφάλεια σκηνής','Συνεννόηση και ανάθεση','Επανεκτίμηση','Παράδοση']
 const progress=el('p');progress.id='reviewProgress';progress.setAttribute('aria-live','polite')
 const saved=el('p');saved.id='reviewSaved';saved.setAttribute('role','status')
 const next=btn('Επόμενος παίκτης',()=>{
  const who=$('#who');who.selectedIndex=who.selectedIndex+1;who.onchange()
 });next.id='nextPlayer'
 const summary=el('div');summary.id='reviewSummary'
 $('#assessment').before(next,progress,saved)
 $('#assessment').after(summary)
 function paintAssessment(){
  const who=$('#who').value,ratings=activeRoom.assessments?.[who]||{}
  let count=0
  for(const row of root.querySelectorAll('.rating')){
   const value=ratings[row.dataset.item]??activeRoom.timeline.find(x=>x.text.startsWith(who+' · '+row.dataset.item+' · '))?.text.split(' · ').at(-1)
   if(basics.includes(row.dataset.item)&&values.includes(value))count++
   for(const button of row.querySelectorAll('button')){
    const selected=button.dataset.value===value
    button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected))
   }
  }
  progress.textContent=count+' από 4 βασικά κριτήρια αξιολογήθηκαν'
  next.disabled=$('#who').selectedIndex>=$('#who').options.length-1
  summary.replaceChildren()
  for(const [heading,allowed] of [['Πήγαν καλά',['Ολοκληρώθηκε']],['Για την επόμενη άσκηση',['Χρειάζεται βελτίωση','Παράλειψη']]]){
   const items=[...root.querySelectorAll('.rating')].filter(row=>allowed.includes(row.querySelector('[aria-pressed=true]')?.dataset.value)).map(row=>row.dataset.item)
   if(items.length){summary.append(el('h3',heading));const list=el('ul');for(const item of items)list.append(el('li',item));summary.append(list)}
  }
 }
 $('#who').onchange=()=>{
  const who=$('#who').value
  if(assessmentWho===who){paintAssessment();return}
  assessmentWho=who;saved.textContent=''
  const box=$('#assessment');box.replaceChildren()
  const goals=el('details');goals.append(el('summary','Στόχοι περιστατικού'))
  for(const [index,item] of [...new Set([...basics,...d.goals])].entries()){
   const row=el('fieldset');row.className='rating';row.dataset.item=item;row.append(el('legend',item))
   const options=el('div');options.className='ratingOptions'
   for(let i=0;i<values.length;i++){
    const button=btn(labels[i],()=>run(async()=>{
     const value=button.getAttribute('aria-pressed')==='true'?'':values[i]
     saved.textContent='Αποθήκευση…'
     try{await api('assess',{who,item,value});await refresh();paintAssessment();saved.textContent='Αποθηκεύτηκε'}
     catch(e){saved.textContent='Δεν αποθηκεύτηκε. Δοκίμασε ξανά.';throw e}
    }))
    button.dataset.value=values[i];button.setAttribute('aria-pressed','false');options.append(button)
   }
   row.append(options);(index<4?box:goals).append(row)
  }
  box.append(goals);paintAssessment()
 }
 const phrases=el('div');phrases.id='reviewPhrases';phrases.className='ratingOptions'
 for(const text of ['Καλή συνεργασία','Χρειάζεται σαφέστερη ανάθεση','Χρειάζεται συχνότερη επανεκτίμηση']){
  phrases.append(btn(text,()=>{$('#note').value=text;$('#note').focus()}))
 }
 $('#note').closest('label').before(phrases)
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


const updateHead=()=>$('.deckApp').style.setProperty('--head',$('header').offsetHeight+'px')
new ResizeObserver(updateHead).observe($('header'))
const panel=(...items)=>{const n=el('div',null,'surface');n.append(...items);return n}
const columns=(...items)=>{const n=el('div',null,'spread');n.append(...items);return n}
const subhead=text=>el('div',text,'kicker')
function arrangeSetup(){
 const old=$('article'),title=old.querySelector('h1'),intro=el('div',null,'intro')
 const heading=el('div');heading.append(subhead('ΝΕΑ ΑΣΚΗΣΗ'),title,old.querySelector('p'))
 intro.append(heading,homeButton())
 const options=columns($('label[for=level]'),$('label[for=size]'))
 options.className='pair'
 options.children[0].append($('#level'));options.children[1].append($('#size'))
 const pick=panel(el('h2','1. Διάλεξε περιστατικό'),$('#setupExtras'),$('label[for=case]'),$('#case'),$('#source'),$('#fav'),$('#shuffle'),options,$('#custom'))
 const people=panel($('#count'),$('.roles'),$('#create'))
 const form=columns(pick,people);form.id='config'
 const guide=el('div');guide.id='guide';guide.append(old.querySelector('small:last-of-type'),old.querySelector('details'))
 main.replaceChildren(intro,form,guide)
 window.scrollTo(0,0)
}
function arrangeRoom(d){
 const old=$('article'),side=$('aside'),bar=el('div',null,'bar'),name=el('div'),actions=el('div',null,'actions')
 const status=el('span');status.id='rosterStatus';const label=subhead('ΠΙΝΑΚΑΣ ΑΡΧΗΓΟΥ · ');label.append(status);name.append(label,$('h1'))
 actions.append($('#timer'));bar.append(name,actions)
 const manage=$('#from').closest('details'),review=$('#who').closest('details'),auto=$('#delay').closest('details'),goals=old.querySelector('ul').closest('details')
 const log=el('details'),logTitle=el('summary','Ιστορικό αποστολών')
 log.open=innerWidth>820
 log.append(logTitle,$('#log'))
 const invitation=panel(side.querySelector('h2'),side.querySelector('small'),side.querySelector('img'),$('#code'),$('#copy'),$('#link').closest('details'))
 invitation.classList.add('joinPanel')
 const team=columns(invitation,panel($('#total'),$('#team'),manage,$('#end')))
 const action=columns(panel(el('h2','Στη σκηνή'),$('.scene'),el('h3','Εξέλιξη περιστατικού'),$('#stages'),goals,log),
 panel(old.querySelector('h2'),$('label[for=target]'),$('#target'),$('#quick'),$('label[for=txt]'),$('#txt'),auto,$('#send')))
 const clinic=$('#clinic'),map=$('#map'),intro=clinic.querySelector('p')
 const editor=panel(el('h2','Κάρτα ασθενούς'))
 while(map.nextSibling)editor.append(map.nextSibling)
 clinic.open=true
 if(d.mass)clinic.append(columns(panel(el('h2','Ζώνες συμβάντος'),intro,map),editor))
 else {editor.insertBefore(intro,editor.children[1]);editor.append(map);clinic.append(editor)}
 review.open=true;review.id='reviewPanel'
 const entries=panel(el('h2','Αξιολόγηση'),$('#who').closest('label'),$('#nextPlayer'),$('#reviewProgress'),$('#reviewSaved'),$('#assessment'),$('#reviewSummary'),$('#reviewPhrases'),$('#note').closest('label'),$('#record'))
 const history=el('details');history.append(el('summary','Χρονολόγιο άσκησης'),$('#timeline'))
 const recap=panel(el('h2','Ανασκόπηση'),review.querySelector('h3'),history,$('#export'))
 review.append(columns(entries,recap))
 const patients=el('div'),assessment=el('div')
 patients.append(clinic);assessment.append(review)
 const panels=[action,team,patients,assessment]
 const titles=['Άσκηση','Ομάδα','Ασθενείς','Ανασκόπηση']
 const icons=['M5 4h14v16H5z M9 9h6 M9 13h6 M9 17h3','M15 20v-2a6 6 0 0 0-12 0v2 M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M17 5a3 3 0 0 1 0 6 M17 14q4 1 4 6','M2 12h5l3-8 4 16 3-8h5','M4 5h16v15H4z M8 12l3 3 5-6']
 const nav=el('div'),wrap=el('div');nav.id='tabs';wrap.id='navWrap';wrap.append(nav);nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Πίνακας άσκησης')
 function show(index,focus){
  panels.forEach((p,i)=>{
   const on=index===i,t=nav.children[i]
   p.hidden=!on;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1
  })
  sessionStorage.setItem('panel.'+id,String(index))
  if(focus)nav.children[index].focus({preventScroll:true})
  window.scrollTo(0,0)
 }
 panels.forEach((p,i)=>{
  const t=btn('',()=>show(i,true));t.id='tab'+i
  t.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>'
  t.append(el('span',titles[i]))
  t.setAttribute('role','tab');t.setAttribute('aria-controls',p.id||(p.id='panel'+i))
  p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',t.id);p.tabIndex=0
  t.onkeydown=e=>{const n={ArrowLeft:(i+3)%4,ArrowRight:(i+1)%4,Home:0,End:3}[e.key];if(n!=null){e.preventDefault();show(n,true)}}
  nav.append(t)
 })
 if(!d.patients.length)patients.append(panel(el('p','Δεν επιλέχθηκαν ρόλοι ασθενών σε αυτή την άσκηση.')))
 const room=el('div');room.id='room';room.append(bar,wrap,...panels)
 main.replaceChildren(room)
 const last=sessionStorage.getItem('panel.'+id)
 show(last!==null&&panels[+last]?+last:d.running?0:1,false)
}
function simplifyMessages(d,opened){
 const feed=$('#feed'),older=[...feed.children].slice(1)
 if(!older.length)return
 const unread=d.messages.slice(1).filter(m=>!m.seen).length
 const past=el('details');past.id='past';past.open=opened
 const list=el('div',null,'pastList');list.append(...older)
 past.append(el('summary','Παλαιότερα ('+older.length+')'+(unread?' · '+unread+(unread===1?' αδιάβαστο':' αδιάβαστα'):'')),list)
 feed.after(past)
}

function error(e){err.textContent=e.name==='Error'?e.message:'Χάθηκε η σύνδεση. Αυτόματη επανασύνδεση…'}
let polling=null
async function run(fn){
 if(busy)return
 busy=true
 main.inert=true
 main.setAttribute('aria-busy','true')
 try{
  if(polling)await polling.catch(()=>{})
  err.textContent=''
  await fn()
 }catch(e){error(e)}
 finally{
  main.inert=false
  main.removeAttribute('aria-busy')
  busy=false
 }
}
function homeButton(){
 return btn('‹ Πίσω στην Τράπουλα',()=>location.assign('case-roleplay.html'))
}
function showSource(scenario){
 const note=$('#scenarioSource')
 note.closest('details').open=false
 note.hidden=!scenario?.source
 note.textContent=scenario?.source?'Θεματική αναφορά · '+scenario.source:''
 $('#source').textContent=scenario?(scenario.mass?'6–32 παίκτες · ':'')+(scenario.source?'Υποθετικό σενάριο':'Εκπαιδευτικό σενάριο'):''
}
function setup(){
 main.innerHTML='<article><small>ΑΡΧΗΓΟΣ　 /　 ΝΕΑ ΑΣΚΗΣΗ</small><h1>Στήσε το δωμάτιο</h1><p>100 περιστατικά · 16 μαζικά για έως 32 παίκτες</p><label for="case">Περιστατικό</label><select id="case"></select><small id="source"></small><label for="level">Δυσκολία</label><select id="level"><option>Αρχάριος</option><option selected>Μέσο</option><option>Προχωρημένο</option></select><label for="size">Παίκτες χωρίς τον αρχηγό</label><select id="size"></select><h3 id="count"></h3><div class="roles"></div><p></p><button class="primary" id="create">Δημιουργία δωματίου QR</button><p></p><small>Συμμετοχή από οποιοδήποτε δίκτυο. Μέγιστη διάρκεια 4 ώρες. Κράτησε ανοιχτή την καρτέλα. Τα δεδομένα είναι προσωρινά και μπορεί να χαθούν με διακοπή σύνδεσης ή επανεκκίνηση της υπηρεσίας. Μία θέση ανά ρόλο. Χρησιμοποιήστε ψευδώνυμα και μόνο φανταστικά περιστατικά. Εκπαιδευτική προσομοίωση. Οι κάρτες δεν αποτελούν κλινικό πρωτόκολλο.</small><details><summary aria-label="Πηγές για τα ελληνικά σενάρια">ⓘ</summary><p id="scenarioSource" hidden></p><p>Οι θεματικές επιλέχθηκαν με βάση δημοσιευμένα στοιχεία. Η σύνθεση της τράπουλας δεν αποτυπώνει τη συχνότητα κλήσεων του ΕΚΑΒ.</p><ul><li><a href="https://www.statistics.gr/el/statistics/-/publication/SDT04/2024">ΕΛΣΤΑΤ · Οδικά τροχαία 2024</a></li><li><a href="https://www.statistics.gr/documents/20181/18897987/DT_ergatika_atyxhmata_2024_GR.pdf/82b517e2-55bf-30fe-29b8-2253b36cd66b">ΕΛΣΤΑΤ · Εργατικά ατυχήματα 2024</a></li><li><a href="https://www.eody.gov.gr/images/epidimiologikes_ektheseis/ethsies/2024/epidimiologika-dedomena_fwd_ellada-2004-2024.pdf">ΕΟΔΥ · Συρροές 2004–2024</a></li><li><a href="https://www.statistics.gr/el/statistics/-/publication/SHE12/2023">ΕΛΣΤΑΤ · Κατηγορίες νοσηλείας</a></li><li><a href="https://civilprotection.gov.gr/odigies-prostasias">Πολιτική Προστασία</a></li><li><a href="https://www.moh.gov.gr/articles/citizen/xrhsima-thlefwna-amp-dieythynseis/203-210-7793777-kentro-dhlhthriasewn">Κέντρο Δηλητηριάσεων</a></li><li><a href="https://www.statistics.gr/documents/20181/18684450/DT_Fysiki_kinisi_2024.pdf/2e465b2a-edd5-c129-05c4-38bd0b5c5cd2">ΕΛΣΤΑΤ · Φυσική κίνηση</a></li><li><a href="https://www.hcg.gr/documents/9209/ΒΙΒΛΙΟ_ΠΑΡΑΤΗΡΗΤΗΡΙΟΥ_2024.pdf">Λιμενικό · Παρατηρητήριο ατυχημάτων</a></li></ul></details></article>'
 cfg.cases.forEach((c,i)=>opt($('#case'),(c.mass?'ΜΑΖΙΚΟ · ':'')+(i+1)+' · '+c.title,i))
 const chosen=()=>[...root.querySelectorAll('input:checked')].map(n=>n.value)
 function count(){let n=chosen().length;$('#count').textContent='2. Ρόλοι · '+n+' / '+$('#size').value;$('#create').disabled=n!==+$('#size').value}
 function init(change){let size=$('#size'),scenario=cfg.cases[$('#case').value],n=change?.target?.id==='case'?(scenario.mass?12:4):+size.value||4;size.replaceChildren();let roles=scenario.roles
 showSource(scenario)
 const order=scenario.mass?roles:['medic1','patient','medic2','centre','relative','lead','driver','nurse','doctor','bystander','police','fire','tepdoc','crew2'].filter(x=>roles.includes(x))
 $('.roles').replaceChildren();order.forEach((v,i)=>{if(!scenario.mass||i>=5)opt(size,i+1,i+1);let l=el('label'),c=el('input');c.type='checkbox';c.checked=i<n;c.value=v;c.onchange=count;l.append(c,cfg.roles.find(x=>x.id===v).name);$('.roles').append(l)});size.value=Math.min(n,order.length);count()}
 $('#case').onchange=init;$('#size').onchange=init;init();extras();arrangeSetup()
 $('#create').onclick=()=>run(async()=>{const created=await api('create',{index:+$('#case').value,diff:$('#level').selectedIndex,roles:chosen(),custom:cfg.cases[$('#case').value].custom});id=created.id;admin=created.admin;sessionStorage.setItem('deckRoom',id);sessionStorage.setItem('deckAdmin',admin);await refresh()})
}
function command(op,args){return run(async()=>{await api(op,args);await refresh()})}
function dashboard(d){
 const previousRoom=activeRoom
 activeRoom=d
 if(!$('#team')){
 main.innerHTML='<div class="grid"><aside><h2>Συμμετοχή με QR</h2><small>Σάρωσε με την κάμερα ή άνοιξε τον σύνδεσμο.</small><img alt="QR δωματίου"><button id="copy">Αντιγραφή συνδέσμου</button><details><summary>Σύνδεσμος συμμετοχής</summary><p id="link"></p></details><h3 id="total"></h3><div id="team"></div><p></p><button class="danger" id="end">Κλείσιμο δωματίου</button></aside><article><small>ΠΙΝΑΚΑΣ ΑΡΧΗΓΟΥ</small><h1></h1><button id="timer" class="primary"></button><div class="scene"></div><div id="stages"></div><hr><h2>Στείλε απρόοπτο</h2><label for="target">Παραλήπτης</label><select id="target"></select><div id="quick"></div><label for="txt">Μήνυμα · έτοιμο ή δικό σου</label><textarea rows="3" maxlength="400" id="txt"></textarea><button class="primary" id="send">Αποστολή</button><h3>Ιστορικό αποστολών</h3><div id="log"></div><details><summary>Στόχοι άσκησης</summary><ul></ul></details></article></div>'
 mountPanel(d);$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(d.url);$('#copy').textContent='Αντιγράφηκε ✓'}catch{$('#link').parentElement.open=true}};$('img').src=d.qr;$('#link').textContent=d.url;$('h1').textContent=d.title;d.goals.forEach(t=>$('ul').append(el('li',t)))
 $('#end').onclick=()=>{if(confirm('Να κλείσει η άσκηση για όλους;'))return run(async()=>{await api('close');clearRoom();location.replace('case-roleplay.html')})}
 $('#timer').onclick=()=>{if(!activeRoom.running&&$('#tab1').getAttribute('aria-selected')==='true')$('#tab0').click();return command('timer')}
 $('#target').onchange=()=>{let v=$('#target').value;if(v)err.textContent='';$('#quick').replaceChildren();$('#txt').value='';if(!v)return;let list=(v==='all'||v.startsWith('group-'))?['Αλλάζει το σημείο συνάντησης','Ζητείται άμεση αναφορά','Έρχεται ενίσχυση']:d.arrest&&v==='patient'?['Ακολουθείς την κατάσταση του τρέχοντος σταδίου']:cfg.gen[v];list.forEach(t=>$('#quick').append(btn(t,()=>$('#txt').value=t)))}
 $('#send').onclick=()=>{
 const role=$('#target').value,text=$('#txt').value.trim(),button=$('#send')
 const assignment=activeRoom.slots.find(slot=>slot.id===role)?.assignment
 if(!role||!text){err.textContent='Επίλεξε παραλήπτη και γράψε ή διάλεξε μήνυμα.';return}
 button.disabled=true
 button.textContent='Αποστολή…'
 return run(async()=>{
  if($('#target').value!==role)throw Error('Ο παραλήπτης άλλαξε. Έλεγξε ξανά την επιλογή.')
  await api('send',{role,text,assignment,delay:+$('#delay').value});$('#delay').value='0'
  $('#txt').value=''
  await refresh()
 }).finally(()=>{button.disabled=false;$('#delay').onchange()})
}
 }
 if(!$('#room'))arrangeRoom(d)
 $('#rosterStatus').textContent=d.slots.filter(s=>s.taken).length+' / '+d.slots.length+' θέσεις'
 $('#timer').textContent=d.running?'Παύση':d.sec?'Συνέχεια':'Έναρξη'
 let sig=JSON.stringify(d.slots)
 if(prev!==sig){prev=sig;let t=$('#target'),old=t.value;$('#team').replaceChildren();t.replaceChildren();opt(t,'Επίλεξε παραλήπτη','');opt(t,'Όλοι οι συμμετέχοντες','all')
 $('#total').textContent='Ομάδα · '+d.slots.filter(s=>s.taken).length+' / '+d.slots.length
 for(let s of d.slots){let row=el('div');row.style.setProperty('--team',palette[s.crew]);row.append(el('strong',s.name),el('span',s.taken?s.user+(s.online?' · online':' · εκτός σύνδεσης'):'Διαθέσιμος','user'));if(s.taken){opt(t,s.user+' · '+s.name,s.id);row.append(el('br'),btn('Ελευθέρωση',()=>{if(confirm('Αποσύνδεση για '+s.user+';'))return command('remove',{role:s.id})}))}$('#team').append(row)}
 rosterExtras(d,t)
 const assignment=previousRoom?.slots.find(slot=>slot.id===old)?.assignment
 const changed=assignment!=null&&assignment!==d.slots.find(slot=>slot.id===old)?.assignment
 t.value=old
 if(changed||t.selectedIndex<0){
  if($('#txt').value.trim())err.textContent='Ο παραλήπτης άλλαξε. Το μήνυμα δεν στάλθηκε. Επίλεξε ξανά παραλήπτη.'
  t.value=''
  t.onchange()
 }
 }
 const logSig=d.log.map(m=>[m.id,m.delivered,m.read].join('/')).join(',');if($('#log').dataset.sig!==logSig){$('#log').dataset.sig=logSig;$('#log').replaceChildren(...d.log.map(m=>el('p',time(m.at)+' · '+m.to+' — '+m.text+' · Παραδόθηκε '+m.delivered+'/'+m.total+' · Διαβάστηκε '+m.read+'/'+m.total)))}
 if(rev!==d.rev){redraw(d);rev=d.rev;$('.scene').textContent=d.scene+'\n'+(d.stages[d.stage].event||'');$('#stages').replaceChildren(...d.stages.map((s,i)=>btn(s.label,()=>command('stage',{value:i}),i===d.stage?'active':'')))}
}
function participant(d){
 if(!d.card){$('#clock').textContent='';latestMessage=0;
 if(mode!=='join'){mode='join';prev='';main.innerHTML='<article><h1>Μπες στην ομάδα</h1><p>Χρησιμοποίησε ψευδώνυμο. Μην καταχωρίζεις πραγματικά στοιχεία ασθενών.</p><label for="name">Όνομα ή ψευδώνυμο</label><input id="name" maxlength="32" autocomplete="off"><label for="role">Διαθέσιμος ρόλος</label><select id="role"></select><button class="primary">Πάρε την κάρτα σου</button></article>'
 $('main button').onclick=()=>run(async()=>{const v=$('#role').value;let j=await api('join',{name:$('#name').value,role:v});role=v;key=j.key;sessionStorage.setItem(id,key);sessionStorage.setItem(id+'role',role);await refresh()})}
 const sig=JSON.stringify(d.slots)
 if(sig!==prev){
  prev=sig
  const select=$('#role'),old=select.value,submit=$('main button')
  const available=d.slots.filter(slot=>!slot.taken)
  select.replaceChildren()
  opt(select,available.length?'Επίλεξε ρόλο':'Το δωμάτιο γέμισε','')
  for(const slot of available)opt(select,slot.name,slot.id)
  if(available.some(slot=>slot.id===old))select.value=old
  else if(old)err.textContent='Ο ρόλος μόλις καλύφθηκε. Διάλεξε άλλον διαθέσιμο ρόλο.'
  submit.disabled=!select.value
  select.onchange=()=>{submit.disabled=!select.value;err.textContent=''}
 }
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
 n.append(btn('Αποχώρηση',()=>{if(confirm('Απελευθέρωση ρόλου;'))return command('leave')},'danger'))
}
let sync
function paintClock(){
 if(!sync)return
 const seconds=sync.sec+(sync.running?Math.floor((Date.now()-sync.at)/1000):0)
 $('#clock').textContent=time(seconds)+(sync.running?' ▶':' Ⅱ')
}
setInterval(paintClock,250)
async function refresh(){let d=await api('state',{known:!!$('#team'),rev:mode==='play'?rev:-1});sync=d.sec==null?null:{at:Date.now(),sec:d.sec,running:d.running};if(host)dashboard(d);else if(!d.unchanged)participant(d);paintClock()}
async function poll(){if(!busy&&id){try{polling=refresh();await polling;if(err.textContent.startsWith('Χάθηκε'))err.textContent=''}catch(e){error(e);if(e.message.startsWith('Το δωμάτιο')){main.replaceChildren();if(host)clearRoom();else id='';main.append(homeButton())}}finally{polling=null}}setTimeout(poll,document.hidden?5500:1800)}
function clearRoom(){sync=null;id='';admin=null;sessionStorage.removeItem('deckAdmin');sessionStorage.removeItem('deckRoom')}
async function start(){if(host){cfg=await api('config');if(!id)setup()}await poll()}

start().catch(e=>{error(e);main.replaceChildren(btn('Νέα προσπάθεια σύνδεσης',()=>location.reload(),'primary'),homeButton())})
}
