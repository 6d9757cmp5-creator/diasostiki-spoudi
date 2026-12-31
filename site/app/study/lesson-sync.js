/**
 * R4-01 (large screen): a lesson with three parts — contents on the left, text in the middle, the helper
 * (figure or video) on the right that follows the part being read. One layout menu controls both side columns.
 * Small screens keep the existing single column (figure under the paragraph). The ungraded self-check can resume in the current tab.
 * Applies to every chapter of every SAEK course page, after the first page (course 02, chapter 7) was checked against the sample.
 */
import {watchReadingLine} from './reading-anchor.mjs?v=4';
import {watchQuiz} from './lesson-quiz.mjs?v=7';
import {SAEK_ECG} from '../../atla/practice/ecg-links.mjs?v=2';
const WIDE=matchMedia('(min-width:1200px)');
const PHONE=matchMedia('(max-width:720px)');
const file=location.pathname.split('/').pop();
const isCourse=/^saek-course-\d\d\.html$/.test(file);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const wideState=new WeakMap();
// A manual choice follows this chapter while the page is open, including after resizing.
function chosenLayout(lesson){
 const mode=lesson.dataset.readingLayout;
 return ['inline','wide','text'].includes(mode)?mode:undefined;
}
function recommendedLayout(lesson){
 const compare=file==='saek-course-01.html'||file==='saek-course-02.html'||
  (file==='saek-course-06.html'&&lesson.id==='lesson-4')||Boolean(SAEK_ECG[file+'#'+lesson.id]);
 return compare?'wide':'inline';
}

function sections(body){
 const nodes=body.querySelectorAll('.ls-focus,.reader-paragraph,.ls-concept,.ls-acs-case,.study-dialogue,.lesson-more h3,.knowledge-check>summary,.atlas-chapter-practice>summary,.atlas-chapter-practice h3');
 const seen=new Set();
 const sections=[];
 for(const node of nodes){
  let label=node.textContent.replace(/\s+/g,' ').trim();
  if(node.matches('.ls-focus,.reader-paragraph'))label='Θεωρία';
  if(node.matches('.ls-concept'))label='Σχήμα';
  if(node.matches('.ls-acs-case,.study-dialogue'))label='Παράδειγμα';
  if(!label||seen.has(label))continue;
  seen.add(label);
  sections.push({id:'s'+sections.length,label,node});
 }
 return sections;
}
function goToSection(body,state,node){
 for(let d=node.closest('details');d;d=d.parentElement?.closest('details'))d.open=true;
 const exercise=state.exercise?.contains(node);
 const target=exercise?state.trigger:node;
 const reduced=document.documentElement.hasAttribute('data-lite')||matchMedia('(prefers-reduced-motion:reduce)').matches;
 target.scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'});
 if(exercise)showAside(body,'exercise');
 else if(!state.selected&&state.aside?.classList.contains('ls-aside-on'))showAside(body,'images');
 if(!target.hasAttribute('tabindex')&&target.tabIndex<0){
  target.tabIndex=-1;
  target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true});
 }
 target.focus({preventScroll:true});
}
function asideItems(body){
 return {video:body.querySelector('figure.b-lesson-video'),images:body.querySelector('aside.saek-study-images'),exercise:body.querySelector(':scope>.ls-exercise-aside')};
}
// A chapter video stays visible in the inline layout, regardless of the last side tab.
// Use the native pause event to keep the reader's existing resume position.
function pauseHiddenVideo(body){
 if(body.classList.contains('ls-collapsed'))return;
 const hidden=body.classList.contains('ls-text-only')||
  body.querySelector(':scope>.ls-aside-tabs button[aria-pressed="true"]:not([data-which="video"])');
 if(hidden)body.querySelector('figure.b-lesson-video video')?.pause();
}
function showAside(body,which){
 const items=asideItems(body);
 let shown=null;
 for(const [k,node] of Object.entries(items)){if(!node)continue;const on=k===which&&!shown;node.classList.toggle('ls-aside-on',on);if(on)shown=k}
 if(!shown){const first=Object.entries(items).find(([,n])=>n);if(first){first[1].classList.add('ls-aside-on');shown=first[0]}}
 body.querySelectorAll('.ls-aside-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.which===shown)));
 pauseHiddenVideo(body);
}
function makeFocusable(pane){
 if(!pane||pane.hasAttribute('tabindex'))return;
 pane.tabIndex=0;
 pane.dataset.lsFocus='1';
}
function addTabs(body,tabs,items,state){
 // Insert only missing controls. A media download must not detach the active quiz or its keyboard focus.
 let next=null;
 for(const [key,label] of [['exercise','Άσκηση'],['images','Εικόνες'],['video','Βίντεο']]){
  if(!items[key])continue;
  let button=tabs.querySelector('[data-which="'+key+'"]');
  if(!button){
   button=el('button','',label);
   button.type='button';
   button.dataset.which=key;
   button.addEventListener('click',()=>{state.selected=key;showAside(body,key)});
   tabs.insertBefore(button,next);
  }
  next=button;
 }
}
function refreshMedia(body,state){
 const items=asideItems(body);
 const tabs=body.querySelector(':scope>.ls-aside-tabs');
 const active=tabs.querySelector('[aria-pressed="true"]')?.dataset.which;
 const playing=active==='video'&&items.video?.querySelector('video')?.paused===false;
 const keep=state.selected||state.near||playing||items[active]?.contains(document.activeElement);
 makeFocusable(items.video);
 makeFocusable(items.images);
 addTabs(body,tabs,items,state);
 const preferred=items.images?'images':'video';
 showAside(body,keep&&active?active:preferred);
}
function flag(lesson,on){
 lesson.classList.toggle('ls-open',on);
 const any=!!document.querySelector('details.ls-open');
 document.querySelectorAll('main.reader-main').forEach(m=>m.classList.toggle('ls-wide',any));
 document.querySelectorAll('.reader-chapters').forEach(m=>m.classList.toggle('ls-wide-in',any));
 document.documentElement.classList.toggle('ls-icons',any);
}
function build(lesson){
 const body=lesson.querySelector(':scope>.body');
 if(!body||body.classList.contains('ls-grid'))return;
 const secs=sections(body);
 const items=asideItems(body);
 const exercise=body.querySelector(':scope>.b-group>.knowledge-check,:scope>.b-group>.atlas-chapter-practice');
 if(!secs.length||!(items.video||items.images||exercise))return;
 body.classList.add('ls-grid');
 for(const pane of Object.values(items))makeFocusable(pane);
 flag(lesson,true);
 const state={};
 if(exercise){
  const trigger=el('button','ls-exercise-trigger','Αυτοέλεγχος');trigger.type='button';
  const aside=el('aside','ls-exercise-aside');aside.tabIndex=0;aside.id='ls-exercise-'+lesson.id;aside.setAttribute('aria-label','Άσκηση κεφαλαίου');
  trigger.setAttribute('aria-controls',aside.id);exercise.before(trigger);
  state.wasOpen=exercise.open;exercise.open=true;aside.append(el('h3','ls-exercise-title','Αυτοέλεγχος'),exercise);body.append(aside);
  trigger.addEventListener('click',()=>{showAside(body,'exercise');exercise.open=true});
  state.exercise=exercise;state.trigger=trigger;state.aside=aside;items.exercise=aside;
 }
 const bar=el('div','ls-bar');
 const layout=el('select','ls-layout');
 const recommended=recommendedLayout(lesson);
 layout.setAttribute('aria-label','Διάταξη ανάγνωσης');
 for(const [value,title] of [['wide','Με πλαϊνές στήλες'],['inline','Μία στήλη με υλικό'],['text','Μόνο κείμενο']]){
  const option=el('option','',value===recommended?title+' · Προτεινόμενη':title);option.value=value;layout.append(option);
 }
 bar.append(layout);
 const outline=el('nav','ls-outline');outline.setAttribute('aria-label','Περιεχόμενα κεφαλαίου');
 const ul=el('ul');
 for(const s of secs){
  const li=el('li');const b=el('button','',s.label);b.type='button';b.dataset.sec=s.id;
  b.addEventListener('click',()=>{goToSection(body,state,s.node);mark(s.id)});
  li.append(b);ul.append(li);s.btn=b;
 }
 outline.append(ul);
 const tabs=el('div','ls-aside-tabs');
 addTabs(body,tabs,items,state);
 body.prepend(bar,outline,tabs);
 const mark=id=>{
  if(state.current===id)return;
  state.current=id;
  secs.forEach(s=>s.btn.setAttribute('aria-current',String(s.id===id)));
 };
 layout.addEventListener('change',()=>{
  lesson.dataset.readingLayout=layout.value;
  setLayout(body,layout.value);
 });
 const track=()=>{
  if(!lesson.open||!body.isConnected||layout.value!=='wide')return;
  let current=secs[0];
  for(const section of secs){
   const target=state.exercise?.contains(section.node)?state.trigger:section.node;
   if(!target.getClientRects().length)continue;
   const top=target.getBoundingClientRect().top;
   if(top<=178)current=section;
   if(target===document.activeElement&&top>=56&&top<innerHeight-60){current=section;break}
  }
  mark(current.id);
 };
 const io=new IntersectionObserver(track,{rootMargin:'-96px 0px 0px 0px'});
 secs.forEach(s=>io.observe(state.exercise?.contains(s.node)?state.trigger:s.node));
 state.io=io;
 if(state.trigger){
  const update=()=>{if(!lesson.open||!body.isConnected||body.classList.contains('ls-collapsed')||body.classList.contains('ls-text-only'))return;const r=state.trigger.getBoundingClientRect();const atEnd=scrollY>=document.documentElement.scrollHeight-innerHeight-24;const near=(r.top<Math.min(280,innerHeight*.4)&&r.bottom>70)||(atEnd&&r.top<innerHeight-100);if(near){
   if(!state.near)showAside(body,'exercise');
   state.near=true;
  }else if(state.near&&r.top>innerHeight*.65){
   state.near=false;
   if(state.selected!=='exercise'&&state.aside.classList.contains('ls-aside-on'))showAside(body,state.selected||'images');
  }};
  state.update=update;
 }
 state.onScroll=()=>{
  if(state.frame)return;
  state.frame=requestAnimationFrame(()=>{state.frame=0;track();state.update?.()});
 };
 addEventListener('scroll',state.onScroll,{passive:true});
 state.onScroll();
 wideState.set(body,state);
 // The reviewed figures belong to the chapter's opening paragraph. Choose them when this
 // chapter opens; headings inside optional explanations do not imply a different asset.
 mark(secs[0].id);
 setLayout(body,chosenLayout(lesson)??recommended);
 showAside(body,items.images?'images':'video');
}
function setLayout(body,mode){
 const layout=body.querySelector(':scope>.ls-bar>.ls-layout');
 if(!layout)return;
 layout.value=mode;
 body.classList.toggle('ls-collapsed',mode==='inline');
 body.classList.toggle('ls-text-only',mode==='text');
 pauseHiddenVideo(body);
 if(mode==='wide')wideState.get(body)?.onScroll();
}
function teardown(lesson){
 const body=lesson.querySelector(':scope>.body');if(!body)return;
 const state=wideState.get(body);if(state){state.io?.disconnect();cancelAnimationFrame(state.frame);if(state.onScroll)removeEventListener('scroll',state.onScroll);if(state.exercise){state.trigger.replaceWith(state.exercise);state.exercise.open=state.wasOpen;state.aside.remove()}wideState.delete(body)}
 for(const pane of body.querySelectorAll('[data-ls-focus]')){pane.removeAttribute('tabindex');delete pane.dataset.lsFocus}
 flag(lesson,false);
 body.classList.remove('ls-grid','ls-collapsed','ls-text-only');
 body.querySelectorAll(':scope>.ls-bar,:scope>.ls-outline,:scope>.ls-aside-tabs').forEach(n=>n.remove());
 body.querySelectorAll('.ls-aside-on').forEach(n=>n.classList.remove('ls-aside-on'));
}
// Keep the paragraph itself, its text and all anchors intact for notes, search and return links.
// Skip rich text and short passages. Break only at complete Greek sentences.
function spaceLessonText(){
 if(typeof Intl.Segmenter!=='function')return;
 const sentences=new Intl.Segmenter('el',{granularity:'sentence'});
 const targets='details.reader-fold :is(p.reader-paragraph,.ls-acs-core>p,.expanded-theory-2026>p,.lesson-more>p)';
 for(const p of document.querySelectorAll(targets)){
  const intro=p.classList.contains('reader-paragraph');
  if(!intro&&(p.className||p.hasAttribute('data-example-part')))continue;
  if(p.childNodes.length!==1||p.firstChild.nodeType!==Node.TEXT_NODE)continue;
  const text=p.textContent;
  if(text.length<(intro?240:320))continue;
  const parts=[];
  let start=0;
  for(const {index,segment} of sentences.segment(text)){
   const end=index+segment.length;
   if(end-start<128||text.length-end<75||!/[.!;…]\s+$/u.test(segment))continue;
   if(!intro&&/(?:π\.χ|κ\.λπ|κ\.ά|δηλ|αρ|σελ|κ\.ο\.κ)\.\s+$/iu.test(segment))continue;
   parts.push(text.slice(start,end));
   start=end;
  }
  if(!parts.length)continue;
  parts.push(text.slice(start));
  p.replaceChildren(...parts.map(part=>el('span','ls-passage',part)));
 }
}
function rebuildLesson(lesson,body){
 const selected=wideState.get(body)?.selected;
 const focusable='.ls-layout,.ls-outline button,.ls-aside-tabs button,.ls-exercise-trigger';
 const focused=document.activeElement;
 const restore=body.contains(focused)&&focused.matches(focusable);
 teardown(lesson);
 build(lesson);
 if(selected&&wideState.has(body)){wideState.get(body).selected=selected;showAside(body,selected)}
 if(!restore)return;
 const match=[...body.querySelectorAll(focusable)].find(n=>n.className===focused.className&&
  n.dataset.which===focused.dataset.which&&n.dataset.sec===focused.dataset.sec);
 match?.focus({preventScroll:true});
}
function sync(){
 for(const lesson of document.querySelectorAll('details.reader-fold[id^="lesson-"]')){
  const body=lesson.querySelector(':scope>.body');
  if(lesson.open&&WIDE.matches){
   // The video and the gallery can arrive in either order.
   const have=body?.querySelectorAll('.ls-aside-tabs button').length||0;
   const now=(body?.querySelector('figure.b-lesson-video')?1:0)+(body?.querySelector('aside.saek-study-images')?1:0)+(body?.querySelector(':scope>.b-group>.knowledge-check,:scope>.ls-exercise-aside>.knowledge-check')?1:0);
   if(body?.classList.contains('ls-grid')&&now>have){
    const state=wideState.get(body);
    if(state?.exercise)refreshMedia(body,state);
    else rebuildLesson(lesson,body);
   }
   else build(lesson);
  }else teardown(lesson);
 }
}
function installMobileExercise(){
 const chapters=document.querySelector('.reader-chapters');if(!chapters)return;
 let active=null,returnFrame=null,cancelReturn=null,savedRestoration=null;
 // Give history time to restore its scroll, but never override the next
 // gesture, keyboard action, navigation or newly opened exercise.
 function returnToExercise(summary,scroll,target){
  const controller=new AbortController();
  const {signal}=controller;
  const finish=()=>{
   if(signal.aborted)return;
   controller.abort();
   clearTimeout(timer);
   returnFrame=null;cancelReturn=null;
   history.scrollRestoration=savedRestoration??'auto';savedRestoration=null;
  };
  const reset=()=>{
   if(signal.aborted)return;
   if(target)target.scrollIntoView({block:'center',behavior:'instant'});
   else scrollTo({top:scroll,behavior:'instant'});
  };
  const timer=setTimeout(()=>{reset();finish()},500);
  cancelReturn=finish;
  returnFrame=()=>requestAnimationFrame(reset);
  for(const event of ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide','ekab:study-context']){
   addEventListener(event,finish,{capture:true,passive:true,signal});
  }
  requestAnimationFrame(()=>{
   if(signal.aborted)return;
   reset();(target||summary).focus({preventScroll:true});
  });
 }
 const restore=()=>{
  if(!active)return;
  const {dialog,exercise,marker,wasOpen,scroll,summary,theory,width}=active;active=null;
  if(dialog.open)dialog.close();exercise.classList.remove('ls-modal-exercise');exercise.open=wasOpen;
  marker.replaceWith(exercise);dialog.remove();
  exercise.closest('.b-group')?.removeAttribute('hidden');
  // After rotation the previous pixel offset no longer identifies the exercise.
  if(WIDE.matches)sync();
  const state=wideState.get(exercise.closest('.body'));
  const anchor=state?.exercise===exercise?(state.trigger.getClientRects().length?state.trigger:state.aside):summary;
  returnToExercise(anchor,scroll,theory||(width!==innerWidth?anchor:null));
 };
 const goBack=()=>{if(!active)return;const token=active.token;restore();setTimeout(()=>{if(history.state?.__lessonExercise===token)history.back()},0)};
 chapters.addEventListener('click',event=>{
  const summary=event.target.closest?.('details.knowledge-check > summary,details.atlas-chapter-practice > summary');
  if(!summary||!PHONE.matches||active)return;
  event.preventDefault();event.stopPropagation();
  openExercise(summary);
 },true);
 function openExercise(summary,previous){
  const exercise=summary?.parentElement,chapter=exercise?.closest('details.reader-fold');if(!chapter||active)return;
  cancelReturn?.();
  const marker=document.createComment('exercise-return');exercise.before(marker);
  const wasOpen=exercise.open,scroll=previous?.y??scrollY,token=previous?history.state.__lessonExercise:crypto.randomUUID();
  if(savedRestoration===null)savedRestoration=history.scrollRestoration;
  history.scrollRestoration='manual';
  const dialog=el('dialog','ls-exercise-dialog');
  const head=el('header','ls-exercise-head');const back=el('button','ls-exercise-back','‹ Πίσω');back.type='button';
  back.setAttribute('aria-label','Πίσω στο μάθημα');
  const heading=el('h2','',exercise.matches('.knowledge-check')?'Αυτοέλεγχος':summary.textContent.trim());heading.id='ls-exercise-title';dialog.setAttribute('aria-labelledby',heading.id);head.append(back,heading);
  dialog.append(head,exercise);chapter.append(dialog);
  exercise.classList.add('ls-modal-exercise');exercise.open=true;
  active={dialog,exercise,marker,wasOpen,scroll,summary,token,width:innerWidth};
  dialog.addEventListener('lesson:theory',event=>{
   if(active?.dialog!==dialog)return;
   active.theory=event.detail;
   goBack();
  });
  back.addEventListener('click',goBack);
  dialog.addEventListener('cancel',e=>{e.preventDefault();goBack()});
  // Chromium may consume browser Back to close a modal before emitting popstate.
  dialog.addEventListener('close',()=>{if(active?.dialog!==dialog)return;restore();setTimeout(()=>{if(history.state?.__lessonExercise===token)history.back()},0)});
  dialog.showModal();if(!previous)history.pushState({...((history.state&&typeof history.state==='object')?history.state:{}),__lessonExercise:token},'',location.href);
  back.focus();
 }
 addEventListener('popstate',()=>{
  if(active&&history.state?.__lessonExercise!==active.token)restore();
  returnFrame?.();
 });
 return openExercise;
}
function revealQuestion(lesson,question){
 const exercise=question.closest('.knowledge-check');
 if(!exercise||exercise.closest('dialog'))return;
 exercise.open=true;
 const body=lesson.querySelector(':scope>.body');
 const state=wideState.get(body);
 if(state?.exercise===exercise&&body.querySelector('.ls-layout')?.value==='wide'){
  state.selected='exercise';
  showAside(body,'exercise');
 }
}
function resumeChecks(lesson,saved,reopen){
 const body=lesson.querySelector(':scope>.body');
 const exercise=lesson.querySelector('.knowledge-check');
 if(!body||!exercise)return;
 lesson.open=true;
 if(['wide','inline','text'].includes(saved.layout))lesson.dataset.readingLayout=saved.layout;
 sync();
 const layout=chosenLayout(lesson);
 if(layout)setLayout(body,layout);
 const modal=PHONE.matches&&saved.panel==='dialog'&&history.state?.__lessonExercise;
 if(modal&&reopen)reopen(exercise.querySelector(':scope>summary'),saved);
 else exercise.open=true;
 const controller=new AbortController();
 const stop=()=>controller.abort();
 for(const event of ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide','popstate','ekab:study-context']){
  addEventListener(event,stop,{capture:true,passive:true,signal:controller.signal});
 }
 const align=()=>{
  if(controller.signal.aborted||!lesson.open)return;
  const dialog=exercise.closest('.ls-exercise-dialog[open]');
  if(modal&&!dialog)return;
  const state=wideState.get(body);
  const aside=!dialog&&state?.exercise===exercise&&body.querySelector('.ls-layout')?.value==='wide';
  if(dialog)dialog.scrollTop=saved.scroll;
  else if(aside){
   state.selected='exercise';
   showAside(body,'exercise');
   state.aside.scrollTop=saved.scroll;
  }else if(saved.panel==='inline'){
   scrollTo({top:saved.y,behavior:'instant'});
  }
  // Old pixel offsets refer to the former column or dialog. Only follow a
  // question that was actually in view when the student left.
  const panel=dialog?'dialog':aside?'aside':'inline';
  if(saved.visible===true&&(saved.width!==innerWidth||saved.panel!==panel)){
   const prompt=exercise.querySelector('.ls-acs-quiz .ls-check[open] > summary');
   if(prompt?.getClientRects().length)prompt.scrollIntoView({block:'center',behavior:'instant'});
  }
 };
 align();
 for(const ms of [100,450,1050,2150,3350])setTimeout(()=>{align();if(ms===3350)stop()},ms);
}
// A link from a graded answer targets the matching source question, even in a side column.
function openReviewPoint(){
 const url=new URL(location.href);
 const review=url.searchParams.get('review');
 if(!/^(answer|intro|example(?:-[12])?|check-[1-6])$/.test(review)||!/^#lesson-\d+$/.test(url.hash))return;
 const lesson=document.getElementById(url.hash.slice(1));
 const fromSearch=review!=='answer';
 const example=review.startsWith('example');
 const intro=review==='intro';
 const reference=intro?lesson?.querySelector('.reader-paragraph'):example?lesson?.querySelector('.lesson-more [data-study-example]'):fromSearch
  ?lesson?.querySelectorAll('.knowledge-check .ls-acs-quiz .ls-check > summary')[Number(review.slice(-1))-1]
  :lesson?.querySelector('.knowledge-check .check-answer');
 if(!reference)return;
 const exercise=reference.closest('.knowledge-check');
 const body=lesson.querySelector(':scope>.body');
 if(!body)return;
 url.searchParams.delete('review');
 history.replaceState(history.state,'',url);
 // Keep this tab's quiz until the student actually answers a question.
 lesson.dataset.reasonReview='1';
 lesson.open=true;
 sync();
 if(exercise)exercise.open=true;
 reference.closest('details').open=true;
 const state=wideState.get(body);
 if(exercise&&state?.exercise===exercise){
  state.selected='exercise';
  showAside(body,'exercise');
 }
 const paragraph=example&&review!=='example'
  ?lesson.querySelector('[data-example-part="'+review.slice(-1)+'"]'):null;
 const target=paragraph?.matches('p')?paragraph:reference;
 if(intro||example||!fromSearch)target.tabIndex=-1;
 target.focus({preventScroll:true});
 const controller=new AbortController();
 // Consent can be dismissed while the lesson images are still loading.
 // Only intentional navigation or interaction with the page ends alignment.
 const stop=event=>{
  if(event?.target?.closest?.('#consentBar'))return;
  controller.abort();
 };
 for(const event of ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide']){
  addEventListener(event,stop,{capture:true,passive:true,signal:controller.signal});
 }
 const align=()=>{
  if(controller.signal.aborted||!lesson.open||!target.isConnected)return;
  // A late layout change can move the same exercise and drop focus.
  const current=wideState.get(body);
  if(exercise&&current?.exercise===exercise&&!current.aside.classList.contains('ls-aside-on')){
   current.selected='exercise';
   showAside(body,'exercise');
  }
  if(document.activeElement===document.body)target.focus({preventScroll:true});
  const anchor=example?target:reference;
  // A sticky exercise column can clip the passage even inside the viewport.
  // Align the column first, then scroll its contents without moving the page.
  const panel=current?.aside;
  if(panel?.contains(anchor)&&panel.scrollHeight>panel.clientHeight){
   const bounds=panel.getBoundingClientRect();
   if(bounds.top<80||bounds.bottom>innerHeight-12){
    panel.scrollIntoView({block:'center',behavior:'instant'});
   }
   const frame=panel.getBoundingClientRect();
   const text=anchor.getBoundingClientRect();
   const top=Math.max(frame.top+12,85);
   const bottom=Math.min(frame.bottom-12,innerHeight-16);
   if(text.top<top||text.bottom>bottom){
    const space=Math.max(0,bottom-top-text.height);
    panel.scrollBy({top:text.top-top-space/2,behavior:'instant'});
   }
   return;
  }
  const rect=anchor.getBoundingClientRect();
  const header=document.querySelector('.b-top')?.getBoundingClientRect();
  const tabs=document.querySelector('.b-tabbar')?.getBoundingClientRect();
  // The desktop tab bar has no box. Keep the introduction clear of both
  // viewport edges even when images or notices shift it after first paint.
  const inset=intro?50:0;
  const top=Math.max(inset,(header?.bottom||0)+6);
  const bottom=Math.min(innerHeight-inset,(tabs?.top||innerHeight)-6);
  // Headers or late controls can cover an answer inside the viewport.
  const covered=reference.matches('.check-answer')&&
   !reference.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
  if(rect.top<top||rect.bottom>bottom||covered){
   const space=Math.max(0,bottom-top-rect.height);
   scrollBy({top:rect.top-top-space/2,behavior:'instant'});
  }
 };
 align();
 // Layout changes while the reading grid and original images load.
 for(const ms of [80,300,900,1400,1800,3000])setTimeout(()=>{align();if(ms===3000)stop()},ms);
}
function openDiagram(svg,caption,button){
 const dialog=el('dialog','ls-diagram-view');
 const title=svg.querySelector('title')?.textContent||'Σχήμα μαθήματος';
 dialog.setAttribute('aria-label',title);
 const controls=el('div','ls-diagram-controls');
 const pane=el('div','ls-diagram-pane');
 pane.tabIndex=0;
 pane.setAttribute('role','region');
 pane.setAttribute('aria-label','Σχήμα με κύλιση');
 const control=(name,label)=>{
  const b=el('button','',name);
  b.type='button';b.setAttribute('aria-label',label);
  controls.append(b);return b;
 };
 const minus=control('−','Σμίκρυνση');
 const number=el('output');number.setAttribute('aria-label','Μεγέθυνση');controls.append(number);
 const plus=control('+','Μεγέθυνση');
 const close=control('Κλείσιμο','Κλείσιμο');
 close.autofocus=true;
 close.onclick=()=>dialog.close();
 // Move the original drawing so its title, labels and internal references stay unique.
 const holder=el('div');
 const view=svg.viewBox.baseVal;
 holder.style.aspectRatio=view.width+'/'+view.height;
 svg.replaceWith(holder);
 pane.append(svg);
 dialog.append(controls,pane,el('p','ls-diagram-caption',(caption.querySelector('.ls-figure-text')||caption).textContent));
 document.body.append(dialog);
 let zoom=100,width=0,height=0,x=.5,y=.5;
 // Rotation may clamp the scroll position before ResizeObserver runs.
 // Only sample the centre while the pane still has its previous dimensions.
 const remember=()=>{
  if(width!==pane.clientWidth||height!==pane.clientHeight)return;
  x=(pane.scrollLeft+width/2)/Math.max(1,pane.scrollWidth);
  y=(pane.scrollTop+height/2)/Math.max(1,pane.scrollHeight);
 };
 pane.addEventListener('scroll',remember);
 const size=()=>{
  remember();
  width=pane.clientWidth;height=pane.clientHeight;
  const fit=Math.min(width,height*view.width/view.height);
  pane.style.setProperty('--diagram-size',Math.floor(fit*zoom/100)+'px');
  pane.scrollTo({left:x*pane.scrollWidth-width/2,top:y*pane.scrollHeight-height/2,behavior:'instant'});
  number.textContent=zoom+'%';
  minus.disabled=zoom<=100;plus.disabled=zoom>=300;
 };
 const change=delta=>{
  zoom=Math.max(100,Math.min(300,zoom+delta));size();
  if(plus.disabled||minus.disabled)pane.focus({preventScroll:true});
 };
 minus.onclick=()=>change(-50);
 plus.onclick=()=>change(50);
 dialog.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||!['+','=','-'].includes(e.key))return;
  e.preventDefault();change(e.key==='-'?-50:50);
 });
 const observer=new ResizeObserver(size);
 const restore=()=>{
  observer.disconnect();holder.replaceWith(svg);dialog.remove();
  button.focus({preventScroll:true});
 };
 dialog.addEventListener('close',restore,{once:true});
 // Tapping the drawing also needs a return target before the close event.
 button.focus({preventScroll:true});
 try{dialog.showModal();size();observer.observe(pane)}catch{restore()}
}
function installDiagramZoom(){
 if(!HTMLDialogElement.prototype.showModal||!window.ResizeObserver)return;
 for(const figure of document.querySelectorAll('figure.ls-concept')){
  const svg=figure.querySelector('svg'),caption=figure.querySelector('figcaption');
  if(!svg||!caption||figure.querySelector('.ls-zoom'))continue;
  const button=el('button','ls-zoom');
  button.type='button';button.title='Μεγέθυνση σχήματος';
  button.setAttribute('aria-label',button.title);
  button.setAttribute('aria-haspopup','dialog');
  button.onclick=()=>{if(figure.contains(svg))openDiagram(svg,caption,button)};
  svg.addEventListener('click',()=>button.click());
  caption.append(button);
 }
}
if(isCourse){
 const css=el('link');css.rel='stylesheet';css.href=new URL('../../styles/lesson-sync.css?v=36',import.meta.url).href;document.head.append(css);
 const run=()=>{spaceLessonText();sync();const reopen=installMobileExercise();installDiagramZoom();watchReadingLine(revealQuestion);
  void import('./classroom.mjs?v=2').then(m=>m.mountClassroom()).catch(()=>{});
  watchQuiz(file,(lesson,saved)=>resumeChecks(lesson,saved,reopen));
  if(document.readyState==='complete')requestAnimationFrame(openReviewPoint);
  else addEventListener('load',()=>requestAnimationFrame(openReviewPoint),{once:true});
  document.addEventListener('toggle',e=>{if(e.target.matches?.('details.reader-fold'))setTimeout(sync,60)},true);
  document.addEventListener('saek:images-ready',e=>{if(e.target.open&&WIDE.matches)sync()});
  WIDE.addEventListener('change',sync);
  // runtime scripts add the figures and video after load: look again as they arrive
  let n=0;const t=setInterval(()=>{sync();if(++n>20)clearInterval(t)},500);
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
}
