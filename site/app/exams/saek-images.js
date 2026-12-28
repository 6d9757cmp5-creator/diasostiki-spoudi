import {galleryMaterial, galleryVisit} from './saek-gallery-visit.mjs?v=2';
/* EΚΑΒ Σπουδή — local chapter-image gallery. Read-only; no publication/clinical approvals. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const semester=$('imageSemester'),course=$('imageCourse'),search=$('imageSearch');
 const grid=$('imageGalleryGrid'),status=$('imageStatus'),more=$('imageMore'),retry=$('imageRetry');
 const dialog=$('imageLightbox'),large=$('imageLarge');
 const BATCH=24;
 let entries=[],matched=[],loaded=0,courses=[];
 const safePath=path=>typeof path==='string'&&/^assets\/education\/[a-z0-9-]+\.(?:svg|png|jpg)$/.test(path);
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('el');
 function el(tag,text,className){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(className)node.className=className;
  return node;
 }
 const credits=$('imageCredits');
 function syncCredits(){
  credits.parentElement.hidden=!loaded;
  if(!loaded)credits.open=false;
  const body=credits.querySelector('.compact-sources-body');
  body.replaceChildren();
  if(!credits.open||!window.saekImageCredits)return;
  body.append(window.saekImageCredits(matched.slice(0,loaded).map(entry=>({
   asset:entry.asset,context:entry.courseName+' · Κεφάλαιο '+entry.chapter
  }))));
 }
 credits.addEventListener('toggle',syncCredits);
 const label=entry=>'Μάθημα '+entry.course+' · Κεφάλαιο '+entry.chapter+' · Εικόνα '+(entry.point-180)+' και λεζάντα';
 function unavailable(host){
  if(host.querySelector('[role=status]'))return;
  const message=el('span','Η ενέργεια δεν φορτώθηκε. Δοκίμασε ξανά.');
  message.setAttribute('role','status');
  host.append(message);
 }
 function reportButton(entry){
  const button=el('button','Λάθος εδώ;','gallery-report');
  button.type='button';
  button.dataset.reportPoint=String(entry.point);
  button.setAttribute('aria-label','Λάθος εδώ; Αναφορά λάθους · '+label(entry));
  button.title='Αναφορά λάθους';
  button.addEventListener('click',async ()=>{
   try{
    const {openReport}=await import('../../services/report/report.mjs?v=18');
    if(button.isConnected&&button.getClientRects().length)openReport(label(entry),{imageCourse:entry.courseNo,lesson:entry.chapter,paragraph:entry.point});
   }catch{if(button.isConnected)unavailable(button.parentElement)}
  });
  return button;
 }

 let active;
 async function captionActions(entry,host){
  active?.abort();
  const controller=new AbortController();
  active=controller;
  const {signal}=controller;
  const viewer=host.closest('dialog');
  const stop=()=>controller.abort();
  viewer.addEventListener('close',stop,{once:true,signal});
  const prompt=el('span',entry.asset.caption,'gallery-caption-text');
  const tools=el('span',null,'gallery-actions');
  const report=reportButton(entry);
  tools.append(report);
  const link=host.querySelector('a');
  const context=el('span',entry.courseName+' · Κεφάλαιο '+entry.chapter,'gallery-caption-place');
  host.replaceChildren(context,prompt);
  if(link)tools.prepend(link);
  host.append(tools);
  try{
   const [{noteButton},{notedParagraphs},{noteScope}]=await Promise.all([
    import('../study/lesson-report.js?v=20'),import('../study/lesson-notes.mjs?v=12'),
    import('../study/note-return.mjs?v=1')
   ]);
   if(signal.aborted||!prompt.isConnected)return;
   const scope=noteScope();
   const info={course:entry.courseNo,lesson:String(entry.chapter),para:'material-'+entry.point,
    chapter:label(entry),locationLabel:label(entry),subject:'λεζάντας'};
   const {n,paint}=noteButton(prompt,info,()=>unavailable(host),report,{signal});
   tools.insertBefore(n,report);
   const saved=await notedParagraphs(info.course,info.lesson,[prompt.textContent],{points:[info.para]});
   if(signal.aborted||scope!==noteScope()||!prompt.isConnected)return;
   const row=saved.get(1);
   paint(!!row,row?.marked,row?.phrase);
  }catch{if(!signal.aborted)unavailable(host)}
 }
 function openLarge(entry){
  large.src=entry.asset.localPath;
  large.alt=entry.asset.title||'Εκπαιδευτική εικόνα';
  $('imageLargeTitle').textContent=entry.asset.title||entry.assetId;
  const link=$('imageChapterLink');
  $('imageLargeCaption').textContent=entry.asset.caption||'';
  dialog.append(link);
  $('imageChapterLink').href=entry.href;
  if(entry.point){
   const host=$('imageLargeCaption');
   host.append($('imageChapterLink'));
   void captionActions(entry,host);
  }
  if(typeof dialog.showModal==='function')dialog.showModal();
  else window.location.href=large.src;
 }
 function card(entry){
  const item=el('article',null,'saek-gallery-card');
  item.dataset.mediaId=entry.courseNo+'-'+entry.chapter+'-'+entry.assetId;
  const imageButton=el('button',null,'saek-gallery-image-button');
  imageButton.type='button';imageButton.setAttribute('aria-label','Μεγέθυνση: '+(entry.asset.title||entry.assetId));
  const image=el('img');image.src=entry.asset.localPath;image.loading='lazy';image.decoding='async';
  image.alt=(entry.asset.title||'Εικόνα')+'. '+(entry.asset.caption||'');
  imageButton.append(image);imageButton.addEventListener('click',()=>openLarge(entry));
  const body=el('div',null,'saek-gallery-card-body');
  body.append(el('h2',entry.asset.title||entry.assetId));
  body.append(el('p',entry.courseName+' · Κεφάλαιο '+entry.chapter));
  const chapter=el('a',entry.point?'Στο μάθημα':'Άνοιγμα κεφαλαίου');
  chapter.href=entry.href;
  const actions=el('div',null,'gallery-actions');
  actions.append(chapter);
  if(entry.point){
   actions.append(reportButton(entry));
   item.addEventListener('saek:caption',event=>captionActions(entry,event.detail));
  }
  body.append(actions);
  item.append(imageButton,body);
  return item;
 }
 function appendMore(){
  const slice=matched.slice(loaded,loaded+BATCH);
  const fragment=document.createDocumentFragment();
  for(const entry of slice)fragment.append(card(entry));
  grid.append(fragment);loaded+=slice.length;
  more.hidden=loaded>=matched.length;
  syncCredits();
  status.textContent=matched.length?loaded+' από '+matched.length+' τοποθετήσεις · '+new Set(entries.map(e=>e.assetId)).size+' διαφορετικές εικόνες στα μαθήματα':'Δεν βρέθηκαν εικόνες με αυτά τα φίλτρα.';
 }
 function updateCourses(){
  const before=course.value;course.replaceChildren(new Option('Όλα τα μαθήματα','all'));
  for(const item of courses){
   if(semester.value!=='all'&&semester.value!==item.semester)continue;
   course.append(new Option(String(item.course).padStart(2,'0')+' · '+item.title,String(item.course)));
  }
  course.value=[...course.options].some(option=>option.value===before)?before:'all';
 }
 function filter({selected}={}){
  const q=norm(search.value.trim());
  matched=selected?[selected]:entries.filter(entry=>
   (semester.value==='all'||entry.semester===semester.value)&&
   (course.value==='all'||String(entry.course)===course.value)&&
   (!q||entry.searchText.includes(q))
  );
  loaded=0;grid.replaceChildren();appendMore();
 }
 async function load(){
  retry.hidden=true;status.textContent='Φόρτωση εικόνων…';
  try{
   const response=await fetch('content/saek/image-review-2026.json');
   if(!response.ok)throw new Error('Δεν είναι διαθέσιμο το τοπικό μητρώο.');
   const data=await response.json();
   if(!Array.isArray(data.courses)||!data.assets||typeof data.assets!=='object')throw new Error('Μη έγκυρο μητρώο.');
   const result=[];let chapterCount=0;
   for(const c of data.courses){
    const courseNo=String(c.course).padStart(2,'0');
    for(let i=0;i<c.chapters.length;i++){
     chapterCount++;
     const chapterKeys=new Set();
     for(const id of c.chapters[i].images||[]){
      const a=data.assets[id];
      if(!a||!safePath(a.localPath)||chapterKeys.has(id))throw new Error('Μη έγκυρη ή διπλή εικόνα στο κεφάλαιο: '+id);
      chapterKeys.add(id);
      result.push({...galleryMaterial(data.placements,courseNo,i+1,id),assetId:id,asset:a,course:c.course,courseNo,courseName:c.title,semester:c.semester,chapter:i+1,
       searchText:norm(id+' '+a.title+' '+a.caption+' '+c.title)});
     }
    }
   }
   if(!result.length||chapterCount!==247||data.courses.length!==20)
    throw new Error('Η αντιστοίχιση εικόνων/κεφαλαίων δεν είναι πλήρης.');
   courses=data.courses;entries=result;
   updateCourses();
   const params=new URLSearchParams(location.hash.slice(1));
   const selected=entries.find(e=>String(e.course)===params.get('course') &&
     String(e.chapter)===params.get('chapter') && e.assetId===params.get('asset'));
   if(selected){course.value=String(selected.course);search.value=selected.asset.title}
   galleryVisit({grid,semester,course,search,batch:BATCH,updateCourses,filter,more,appendMore})(selected);
  }catch(error){
   grid.replaceChildren();more.hidden=true;loaded=0;syncCredits();
   status.textContent='Δεν κατέστη δυνατή η προβολή των εικόνων.';
   retry.hidden=false;console.error('SAEK image gallery:',error);
  }
 }
 semester.addEventListener('change',()=>{updateCourses();filter()});
 course.addEventListener('change',filter);
 search.addEventListener('input',filter);
 more.addEventListener('click',appendMore);
 $('imageClose').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
 $('imageRetryButton').addEventListener('click',load);
 load();
})();
