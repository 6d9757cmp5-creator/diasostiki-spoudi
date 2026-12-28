export const layoutCSS=String.raw`
:root{--surface:#fff;--border:#cbdde0;--soft:#e1eeee;--strong:#006359;--faint:#506b77;--raise:#f5f9fa}
body.night{--surface:#122c3e;--border:#365669;--soft:#204459;--strong:#8ce5cd;--faint:#b5cfdb;--raise:#19394d}
body{margin:0}main{max-width:1160px;padding:20px}header{padding:9px max(16px,calc((100vw - 1120px)/2));gap:10px}header b{margin-right:4px}header div{font-weight:600}header button{padding:9px 13px}#clock{font-size:19px}
button,input,textarea,select{min-width:0}button{line-height:1.35}input,textarea,select{font-size:16px}button:hover{box-shadow:0 2px 6px #11353918}
[hidden]{display:none!important}.spread{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:start}
.surface{background:var(--surface);border:1px solid var(--border);border-radius:18px;padding:22px;min-width:0;box-shadow:0 6px 24px #0e354108}
.surface>h2{font-size:19px}.surface>h2:first-child{margin:0 0 12px}.surface>*:last-child{margin-bottom:0}
.kicker{font-weight:750;color:var(--strong);font-size:13px;letter-spacing:.07em;margin-bottom:4px}
.intro,.bar,.line{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
.intro{margin:0 0 18px}.intro h1,.bar h1{margin:0;font-size:clamp(21px,2.4vw,28px);line-height:1.25}
.intro p{margin:4px 0;color:var(--faint)}.intro details{background:var(--surface);margin:0;width:min(100%,310px)}
#setupExtras{margin-bottom:0}#setupExtras .pair{margin:0}#setupExtras label{margin:0}
#config .roles{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;max-height:clamp(250px,43vh,490px);overflow:auto;padding:3px;scrollbar-gutter:stable}
#config .roles label{min-height:47px;font-size:14px;cursor:pointer}#source{display:block;color:var(--faint);margin:4px 0 12px}
#count{margin:0 0 9px;color:var(--strong);font-size:18px}#create{margin:14px 0 0}#guide{max-width:860px;margin:17px auto}#guide details{background:var(--surface)}
#config #fav,#config #shuffle{font-size:14px}#custom{margin-top:16px}#custom summary{font-weight:600}
.bar{margin-bottom:16px}.actions{display:flex;gap:8px}.actions button{margin:0!important}.bar>div:first-child{flex:1;min-width:min(290px,100%)}
#navWrap{position:sticky;top:var(--head,62px);z-index:1;background:var(--surface);border:1px solid var(--border);border-radius:14px;margin-bottom:16px;box-shadow:0 4px 12px #0e354110;padding:5px}
#tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
#tabs button{background:transparent;color:var(--faint);border:0;border-radius:10px;display:flex;align-items:center;justify-content:center;gap:9px;margin:0;padding:10px 4px;box-shadow:none}
#tabs button:hover{background:var(--soft)}#tabs button[aria-selected=true]{background:#006c60;color:white}
#tabs svg{width:21px;height:21px;flex-shrink:0}#tabs button:focus-visible{outline-offset:-3px}
#room .scene{font-size:18px;line-height:1.55;border-left:4px solid #148477;margin:14px 0;padding:17px}
#stages{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 16px}#stages button{margin:0;font-size:15px}
#quick{display:flex;gap:5px;flex-wrap:wrap}#quick button{margin:0;background:var(--raise);font-size:14px}#send,#apply,#record{width:100%;margin:5px 0}
#team{max-height:52vh}#team>div{padding:8px 6px 8px 12px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:0 8px;font-size:15px}
#team br{display:none}#team strong{grid-column:1}#team button{grid-column:2;grid-row:1/3;margin:0;padding:6px}#team .user{color:var(--faint)}
#total{font-size:20px;margin-top:0}.joinPanel{text-align:center}.joinPanel img{border-radius:12px;width:min(220px,100%);margin:8px auto}
#code{letter-spacing:1px;margin-bottom:6px}#end{margin-top:18px}#link{user-select:all;text-align:left}#log:empty:after{content:'Δεν έχουν σταλεί μηνύματα.';color:var(--faint)}
#clinic,#reviewPanel{margin:0;border:0;padding:0}#clinic>summary,#reviewPanel>summary{display:none}
#clinic .spread,#reviewPanel .spread{align-items:start}#map>div{display:flex;flex-wrap:wrap;gap:6px;padding:11px;background:var(--raise)}
#map b{width:100%}#map button{margin:0}#map button[aria-pressed=true]{outline:2px solid var(--strong)}
#vitals,#future,#assign{grid-template-columns:repeat(2,minmax(0,1fr))}#vitals label,#future label,#assign label{margin:3px 0}
#timeline{max-height:55vh}#assessment label{font-size:15px}#assessment select{margin-top:4px}
#room [role=tabpanel]:focus{outline:none}.rolecard{max-width:660px!important}.rolecard h1{margin:0}.rolecard .msg{margin-top:12px;max-height:none}.rolecard .msg button{width:100%;margin-bottom:0}
#feed:not(:empty){max-height:none;overflow:visible}.rolecard #past{margin:12px 0}.rolecard #past .pastList{overflow:auto;max-height:50vh}
.rolecard h3{margin-top:15px}.rolecard .scene{margin:14px 0}.rolecard .name{display:block;font-weight:700;color:var(--faint)}
#err:not(:empty){top:var(--head,62px)}.rolecard section p:empty{display:none}html{scroll-padding-top:calc(var(--head,62px) + 82px)}

/* Keep controls and team markers distinct on both surfaces. */
body{font-family:"Segoe UI",system-ui,Arial,sans-serif;--control:#708891;--focus:#0057b8;--selected:#006659;--on-selected:#fff}
body.night{--control:#82a2b6;--focus:#ffd477;--selected:#72e3c9;--on-selected:#092e30}
header b{color:#8df2d9}
main :is(input,textarea,select),.night main :is(input,textarea,select){border-color:var(--control);accent-color:var(--selected)}
main :is(input,textarea)::placeholder{opacity:1;color:#516875}
.night main :is(input,textarea)::placeholder{color:#b6cddb}
main button:not(.primary,.active),.night main button:not(.primary,.active){border-color:var(--control)}
#tabs button[aria-selected=true],main button.primary,main button.active{background:var(--selected);color:var(--on-selected);border-color:var(--selected);font-weight:700}
#tabs button[aria-selected=true] svg,main button.active svg{stroke-width:2.5}
#tabs button[aria-selected=true] span,main button.active{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:2px}
#tabs button{padding-bottom:12px}
#tabs button:focus-visible,body :is(button,input,textarea,select,summary,a):focus-visible{outline:3px solid var(--focus);outline-offset:2px}
header button:focus-visible,dialog button:focus-visible{outline-color:#ffd477}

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
@media(max-width:550px){#tabs button{padding-bottom:9px}#tabs button[aria-selected=true] span{text-underline-offset:3px}}
@media(max-width:820px){
 .spread{grid-template-columns:minmax(0,1fr);gap:12px}main{padding:14px;max-width:680px}.surface{padding:16px}.intro{gap:10px;margin-bottom:12px}.intro details{width:100%}
 #tabs button{font-size:14px;gap:5px}#room .scene{font-size:16px;padding:13px}#navWrap{margin-bottom:12px}
 #config .roles{max-height:39vh}.bar{gap:10px;margin-bottom:12px}.actions{width:100%}.actions button{flex:1}
 #room .bar h1{font-size:20px}#config .pair{grid-template-columns:repeat(2,minmax(0,1fr))}
 #timeline{max-height:420px}.surface>h2{font-size:18px}#team{max-height:48vh}
}
@media(max-width:550px){
 main{padding:10px}header{padding:7px 10px;gap:5px}header div{font-size:13px;line-height:1.25}header button{font-size:12px;padding:6px 8px}#clock{font-size:15px}
 .surface{border-radius:14px;padding:13px}#tabs button{font-size:clamp(11px,3.2vw,14px);padding:6px 0;gap:4px;flex-direction:column;letter-spacing:-.02em}
 #tabs{gap:1px}#navWrap{padding:3px;border-radius:12px}.actions button{padding:8px;font-size:14px}
 #config .roles label{font-size:13px;padding:6px;gap:5px}#config .roles{gap:6px;scrollbar-gutter:auto}
 .kicker{font-size:12px}#quick button{width:100%;text-align:left}#config #fav,#config #shuffle{font-size:13px;padding:7px}
 #map button{min-height:44px}#count{font-size:17px}.rolecard{padding:14px}.rolecard h1{font-size:24px}
}
@media(max-width:369px){#config .pair,#config .roles{grid-template-columns:1fr}#team button{font-size:12px}.surface{padding:11px}#tabs button{font-size:11px}.actions button{font-size:13px}}
`
export const layoutJS=String.raw`
const updateHead=()=>document.documentElement.style.setProperty('--head',$('header').offsetHeight+'px')
new ResizeObserver(updateHead).observe($('header'))
const panel=(...items)=>{const n=el('div',null,'surface');n.append(...items);return n}
const columns=(...items)=>{const n=el('div',null,'spread');n.append(...items);return n}
const subhead=text=>el('div',text,'kicker')
function arrangeSetup(){
 const old=$('article'),title=old.querySelector('h1'),intro=el('div',null,'intro')
 const heading=el('div');heading.append(subhead('ΝΕΑ ΑΣΚΗΣΗ'),title,old.querySelector('p'))
 intro.append(heading,$('#setupExtras details'))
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
 actions.append($('#timer'),$('#present'));bar.append(name,actions)
 const dialog=$('dialog')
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
 const entries=panel(el('h2','Αξιολόγηση'),$('#who').closest('label'),$('#assessment'),$('#note').closest('label'),$('#record'))
 const recap=panel(el('h2','Χρονολόγιο'),review.querySelector('h3'),$('#timeline'),$('#export'))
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
 const room=el('div');room.id='room';room.append(bar,wrap,...panels,dialog)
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
`
