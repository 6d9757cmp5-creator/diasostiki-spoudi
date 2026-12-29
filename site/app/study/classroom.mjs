import {initial,transition,projected,elapsed} from './classroom-state.mjs?v=1';

const node=(tag,text,cls,doc=document)=>{
  const el=doc.createElement(tag);
  if(text)el.textContent=text;
  if(cls)el.className=cls;
  return el;
};
const button=(text,cls)=>{
  const b=node('button',text,cls);
  b.type='button';
  return b;
};
const clock=sec=>Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');

// Copy only authored question text, never controls, reports, annotations or a student's choices.
function text(el){
  return Array.from(el?.childNodes??[],child=>{
    if(child.nodeType===3)return child.nodeValue;
    if(child.matches?.('span[lang="en"],span[data-reason-point],mark.ls-phrase'))return text(child);
    return '';
  }).join('').replace(/\s+/g,' ').trim();
}
function question(check){
  const prompt=text(check.querySelector(':scope > summary')).replace(/^\d+\.\s*/,'');
  const labels=[...check.querySelectorAll(':scope > fieldset > label')];
  const choices=labels.map(label=>text(label.querySelector(':scope > span')));
  const correct=labels.filter(label=>label.nextElementSibling?.matches('p.ls-reason:not([data-retry])'));
  if(!prompt || choices.length<2 || choices.some(v=>!v) || correct.length!==1)return null;
  const explanation=text(correct[0].nextElementSibling);
  const answer=choices[labels.indexOf(correct[0])];
  return explanation ? {prompt,choices,answer,explanation} : null;
}

function screenWindow(){
  const source=new URL('../../tools/classroom/display.html',import.meta.url).href;
  const win=window.open(source,'_blank','popup,width=1100,height=740');
  if(!win)return null;
  win.opener=null;
  let doc,display;
  const live=()=>{
    try{
      if(win.closed)return false;
      if(doc)return win.document===doc && display.isConnected && win.location.href===source;
      return win.location.href==='about:blank' || win.location.href===source;
    }catch{return false}
  };
  const ready=()=>{
    if(!live() || win.location.href!==source)return false;
    const main=win.document.querySelector('main[data-classroom-display]');
    if(!main?.dataset.ready || !win.document.querySelector('link[rel="stylesheet"]')?.sheet)return false;
    doc=win.document;
    display=main;
    return true;
  };
  function render(view,notice){
    if(!display)return;
    display.replaceChildren();
    display.classList.toggle('long',!!view.choices || !!view.answer);
    const add=(tag,label)=>node(tag,label,null,doc);
    const head=add('header','Προβολή τάξης · ΣΑΕΚ');
    display.append(head,add('h1',view.prompt||notice));
    if(!view.prompt)return;
    head.append(add('span',clock(view.seconds)));
    if(view.choices){
      const list=add('ol');
      for(const choice of view.choices)list.append(add('li',choice));
      display.append(list);
    }
    if(view.answer)display.append(add('strong',view.answer),add('p',view.explanation));
  }

  return {
    live,render,
    ready,
    stopped:()=>display.dataset.stopped,
    reset(){if(display)delete display.dataset.stopped},
    pulse(seconds){
      display.dispatchEvent(new win.Event('classroom-pulse'));
      const timer=display.querySelector('header span');
      if(timer)timer.textContent=clock(seconds);
    },
    end(){
      if(!live())return;
      render({},'Η προβολή τελείωσε');
      win.close();
    }
  };
}

function controls(count){
  const dialog=node('dialog',null,'class-panel');
  const title=node('h2','Προβολή τάξης · ΣΑΕΚ');
  title.id='class-title';
  dialog.setAttribute('aria-labelledby',title.id);
  const status=node('p',null,'class-state');
  status.setAttribute('role','status');
  const note=node('p','Άνοιξε ξεχωριστό παράθυρο και πρόβαλε μόνο εκείνο. Έλεγξε την οθόνη της τάξης πριν πατήσεις «Έναρξη».');
  const previous=button('Προηγούμενη');
  const next=button('Επόμενη');
  const number=node('span');
  const row=node('div',null,'class-row');
  row.append(previous,number,next);
  const prompt=node('p',null,'class-prompt');
  const details=node('details');
  const solution=node('p');
  details.append(node('summary','Δες τη λύση μόνο εδώ'),solution);
  const launch=button('Άνοιγμα οθόνης','class-main');
  const play=button('Έναρξη','class-main');
  const choices=button('Εμφάνιση επιλογών');
  const reveal=button('Εμφάνιση επεξήγησης');
  const pause=button('Παύση','class-main');
  const actions=node('div',null,'class-row');
  actions.append(launch,play,pause,choices,reveal);
  const exit=button('Έξοδος από την προβολή τάξης','class-exit');
  dialog.append(title,status,note,row,prompt,details,actions,exit);
  function paint(mode,label,i,item){
    status.textContent=label;
    note.hidden=!['disconnected','ready'].includes(mode);
    number.textContent=(i+1)+' / '+count;
    previous.disabled=i===0;
    next.disabled=i===count-1;
    prompt.textContent=item.prompt;
    solution.textContent=item.answer+' · '+item.explanation;
    launch.hidden=mode!=='disconnected';
    play.hidden=!['ready','paused','timeout'].includes(mode);
    play.textContent=mode==='ready'?'Έναρξη':'Συνέχιση';
    pause.hidden=!['question','solution'].includes(mode);
    choices.hidden=mode!=='question';
    reveal.hidden=pause.hidden;
    reveal.textContent=mode==='solution'?'Απόκρυψη επεξήγησης':'Εμφάνιση επεξήγησης';
  }
  return {dialog,details,launch,play,choices,reveal,pause,previous,next,exit,paint};
}

const notices={
  disconnected:'Η οθόνη δεν έχει συνδεθεί.',
  ready:'Έτοιμη για προβολή',
  question:'Η ερώτηση προβάλλεται',
  solution:'Η επεξήγηση προβάλλεται',
  paused:'Η προβολή είναι σε παύση',
  timeout:'Παύση λόγω αδράνειας'
};
function present(trigger,items,first){
  const ui=controls(items.length);
  const {dialog}=ui;
  let index=first, state=initial(), screen, last=Date.now(), waiting=false;
  function refresh(message){
    const mode=state.mode;
    ui.paint(mode,message||notices[mode],index,items[index]);
    ui.choices.textContent=state.choices?'Απόκρυψη επιλογών':'Εμφάνιση επιλογών';
    if(!waiting && screen?.live())screen.render(projected(state,items[index],Date.now()),notices[mode]);
  }
  function change(action,message){
    last=Date.now();
    state=transition(state,action,last);
    if(screen?.live())screen.reset();
    refresh(message);
  }
  function move(delta){
    index+=delta;
    ui.details.open=false;
    change('change');
  }
  function launch(){
    try{screen=screenWindow()}catch{screen=null}
    if(!screen){
      refresh('Το παράθυρο δεν άνοιξε. Επίτρεψε τα αναδυόμενα παράθυρα για τη σελίδα και δοκίμασε ξανά.');
      return;
    }
    last=Date.now();
    waiting=true;
    ui.launch.disabled=true;
    refresh('Σύνδεση με την οθόνη…');
  }
  function disconnect(message){
    screen?.end();
    screen=null;
    waiting=false;
    ui.launch.disabled=false;
    change('disconnect',message);
  }
  function tick(){
    if(!screen)return;
    if(!screen.live()){disconnect('Η σύνδεση με το παράθυρο προβολής διακόπηκε.');return}
    const idle=Date.now()-last;
    if(waiting){
      if(screen.ready()){
        waiting=false;
        ui.launch.disabled=false;
        change('ready');
        ui.play.focus();
      }else if(idle>25000)disconnect('Η οθόνη δεν φορτώθηκε. Δοκίμασε ξανά.');
      return;
    }
    const stopped=screen.stopped();
    if(['question','solution'].includes(state.mode) && (stopped||idle>=600000)){
      change(stopped==='pause'?'pause':'timeout');
    }
    screen.pulse(Math.floor(elapsed(state,Date.now())/1000));
  }
  ui.previous.onclick=()=>move(-1);
  ui.next.onclick=()=>move(1);
  ui.launch.onclick=launch;
  ui.play.onclick=()=>{change('start');ui.pause.focus()};
  ui.pause.onclick=()=>{change('pause');ui.play.focus()};
  ui.choices.onclick=()=>change('choices');
  ui.reveal.onclick=()=>change(state.mode==='solution'?'start':'reveal');
  ui.exit.onclick=()=>dialog.close();
  const interval=setInterval(tick,500);
  function finish(){
    if(state.mode==='ended')return;
    state=transition(state,'exit',Date.now());
    clearInterval(interval);
    screen?.end();
    window.removeEventListener('pagehide',finish);
    window.removeEventListener('ekab:study-context',finish);
    dialog.remove();
    if(trigger.isConnected)trigger.focus({preventScroll:true});
  }
  dialog.addEventListener('close',finish,{once:true});
  window.addEventListener('pagehide',finish);
  window.addEventListener('ekab:study-context',finish);
  refresh();
  document.body.append(dialog);
  dialog.showModal();
}

export function mountClassroom(){
  const link=node('link');
  link.rel='stylesheet';
  link.href=new URL('../../styles/classroom.css?v=1',import.meta.url).href;
  document.head.append(link);
  for(const quiz of document.querySelectorAll('.ls-acs-quiz')){
    const checks=[...quiz.querySelectorAll(':scope > details.ls-check')];
    const items=checks.map(question);
    if(!items.length||items.some(item=>!item))continue;
    const trigger=button('Προβολή τάξης','class-open');
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('aria-hidden','true');
    const outline=document.createElementNS(icon.namespaceURI,'path');
    outline.setAttribute('d','M3 4h18v13H3z M12 17v4 M8 21h8 M10 8l5 2.5L10 13z');
    icon.append(outline);
    trigger.prepend(icon);
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.addEventListener('click',()=>present(trigger,items,Math.max(0,checks.findIndex(check=>check.open))));
    quiz.prepend(trigger);
  }
}
