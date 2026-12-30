/* Διασωστική Σπουδή — read-only, curated links from SAEK chapters to the 3D anatomy.
   No storage or progress modifications. Avoid false mappings of cell biology
   and clinical procedures to merely decorative organs. */
(()=>{
'use strict';
const match=location.pathname.match(/(?:^|\/)saek-course-(\d{2})\.html$/);
if(!match)return;
const course=match[1];
// The extra library is nearly a megabyte. Reading a lesson must not request it.
// The atlas itself is loaded later, only when a specific link is activated.
const chaptersWithModels = new Set([
 '01/2','01/3','01/4','01/5','01/7','01/8','01/9','01/10','01/11','01/12','01/13',
 '02/1','02/2','02/3','02/6','02/7','02/8','02/10','02/11','02/12',
 '06/4','06/5','06/6','06/7','10/1','10/7','10/8','10/17','11/1',
 '14/3','14/4','14/8','14/9','14/10','14/11','18/8','18/10'
]);
let library,attempt=0;
function lessonLibrary(){
 if(!library){
  // A failed import stays in the document's module map. Use a fresh identity
  // for a manual retry without reloading the chapter or changing its URL.
  const url=new URL('tools/anatomy-library/nih3d-learning-surface.mjs?lesson=1',location.href);
  if(attempt)url.searchParams.set('retry',String(attempt));
  library=import(url.href).catch(error=>{library=null;attempt++;throw error});
 }
 return library;
}
async function onExpand(event){
 const section=event.currentTarget;
 section.querySelector('.saek-model-status')?.remove();
 const ready=()=>section.querySelector('.nih3d-research-reference');
 if(!section.open||ready())return;
 try{
  const bridge=await lessonLibrary();
  if(!section.open||ready())return;
  await bridge.mountLessonReferences();
 }catch{/* The regular chapter links remain usable. */}
 if(!section.open||ready()||section.querySelector('.saek-model-status'))return;
 const note=document.createElement('p');
 note.className='saek-model-status';
 note.setAttribute('role','status');
 note.textContent='Δεν φορτώθηκαν τα πρόσθετα μοντέλα. Κλείσε και άνοιξε ξανά την ενότητα «3D ανατομία».';
 section.append(note);
}
function openSupplement(event){
 const anchor=event.target.closest?.('.nih3d-research-reference a[data-accession]');
 if(!anchor||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
 const url=new URL(anchor.href);
 if(url.origin!==location.origin||url.pathname!==new URL('ui-tools/anatomy-3d/index.html',location.href).pathname||
    url.searchParams.get('model')!==anchor.dataset.accession||url.hash!=='#models')return;
 event.preventDefault();
 openAtlas(anchor,anchor.textContent);
}
// [label, mode, system, focus, optional sex]. Focus is a curated anatomical keyword.
// No clinical protocol/condition is encoded by the link.
const R={
'06':{
 4:[['Skeleton · ανατομικές κατευθύνσεις','skeleton','skeletal']],
 5:[['Femur · μηριαίο','skeleton','skeletal','femora'],['Humerus · βραχιόνιο','skeleton','skeletal','humeri']],
 6:[['Trachea · τραχεία','organs','respiratory','trachea'],['Lungs · πνεύμονες','organs','respiratory','lungs']],
 7:[['Heart · καρδιά','organs','cardiac','heart'],['Aorta · αορτή','organs','all','aorta']]
},
'11':{
 1:[['Heart · καρδιά','organs','cardiac','heart'],['Brain · εγκέφαλος','organs','nervous','brain']],
 6:[['Airway · αεραγωγός','organs','respiratory','airways']],
 7:[['Skull · κρανίο','skeleton','skeletal','skull'],['Spine · σπονδυλική στήλη','skeleton','skeletal','spine']]
},
'12':{
 5:[['Ήπαρ','organs','digestive','liver'],['Νεφροί','organs','urinary','kidneys']]
},
'10':{
 1:[['Καρδιά','organs','cardiac','heart']],
 2:[['Εγκεφαλικές δομές','organs','nervous','brain']],
 3:[['Πνεύμονες','organs','respiratory','lungs']],
 7:[['Καρδιά','organs','cardiac','heart']],
 8:[['Καρδιά','organs','cardiac','heart']],
 9:[['Πνεύμονες','organs','respiratory','lungs']],
 10:[['Πνεύμονες','organs','respiratory','lungs']],
 12:[['Αεραγωγοί','organs','respiratory','airways']],
 14:[['Εγκεφαλικές δομές','organs','nervous','brain']],
 16:[['Κοιλιακές δομές','organs','all','abdomen']],
 17:[['Νεφροί','organs','urinary','kidneys']]
},
'14':{
 2:[['Αρτηρίες','organs','all','arteries']],
 3:[['Θωρακικός κλωβός','skeleton','skeletal','thorax'],['Οστά κρανίου','skeleton','skeletal','skull'],['Σπονδυλική στήλη','skeleton','skeletal','spine']],
 4:[['Μηριαία οστά','skeleton','skeletal','femora']],
 5:[['Αεραγωγοί','organs','respiratory','airways'],['Σπονδυλική στήλη','skeleton','skeletal','spine']],
 7:[['Πλευρές','skeleton','skeletal','ribs'],['Πνεύμονες','organs','respiratory','lungs']],
 8:[['Οστά πυέλου','skeleton','skeletal','pelvis'],['Κοιλιακές δομές','organs','all','abdomen']],
 9:[['Οστά κρανίου','skeleton','skeletal','skull'],['Εγκεφαλικές δομές','organs','nervous','brain']],
 10:[['Σπονδυλική στήλη','skeleton','skeletal','spine'],['Νωτιαίος μυελός','organs','nervous','cord']],
 11:[['Μηριαία οστά','skeleton','skeletal','femora'],['Βραχιόνια οστά','skeleton','skeletal','humeri']],
 12:[['Αεραγωγοί','organs','respiratory','airways']]
},
'16':{
 6:[['Εγκεφαλικές δομές','organs','nervous','brain']],
 7:[['Καρδιά','organs','cardiac','heart']],
 8:[['Πνεύμονες','organs','respiratory','lungs']],
 9:[['Αεραγωγοί','organs','respiratory','airways']],
 10:[['Εγκεφαλικές δομές','organs','nervous','brain']]
},
'17':{
 2:[['Αεραγωγοί','organs','respiratory','airways']],
 8:[['Τραχεία','organs','respiratory','trachea']],
 9:[['Καρδιά','organs','cardiac','heart']],
 10:[['Πνεύμονες','organs','respiratory','lungs']],
 11:[['Καρδιά','organs','cardiac','heart']],
 12:[['Εγκεφαλικές δομές','organs','nervous','brain']]
},
'18':{
 2:[['Οστά άκρων','skeleton','skeletal','limbs'],['Αρτηρίες','organs','all','arteries']],
 5:[['Αρτηρίες','organs','all','arteries']],
 6:[['Μηριαία οστά','skeleton','skeletal','femora']],
 8:[['Σπονδυλική στήλη','skeleton','skeletal','spine']],
 9:[['Πλευρές','skeleton','skeletal','ribs'],['Πνεύμονες','organs','respiratory','lungs']],
 10:[['Οστά πυέλου','skeleton','skeletal','pelvis'],['Κοιλιακές δομές','organs','all','abdomen']]
},
'01':{
 1:[['Σκελετός — ανατομικός προσανατολισμός','skeleton','skeletal']],
 2:[['Οστά σώματος','skeleton','skeletal']],
 3:[['Πνεύμονες','organs','respiratory','lungs'],['Θωρακικός κλωβός','skeleton','skeletal','thorax']],
 4:[['Ηπατικές δομές','organs','digestive','liver'],['Στομάχι','organs','digestive','stomach']],
 5:[['Εγκεφαλικές δομές','organs','nervous','brain'],['Καρδιά','organs','cardiac','heart']],
 6:[['Στομάχι · θέση του οργάνου','organs','digestive','stomach']],
 7:[['Σπονδυλική στήλη','skeleton','skeletal','spine'],['Νωτιαίος μυελός','organs','nervous','cord','female']],
 8:[['Οστά κρανίου','skeleton','skeletal','skull'],['Εγκεφαλικές δομές','organs','nervous','brain']],
 9:[['Μυϊκό σύστημα','both','muscular'],['Σκελετός — ανατομική αναφορά','skeleton','skeletal']],
 10:[['Καρδιά','organs','cardiac','heart'],['Αορτή','organs','all','aorta']],
 11:[['Αεραγωγοί','organs','respiratory','airways']],
 12:[['Στομάχι','organs','digestive','stomach'],['Ηπατικές δομές','organs','digestive','liver']],
 13:[['Νεφροί','organs','urinary','kidneys'],['Μήτρα — γυναικείο','organs','reproductive','uterus','female']],
 14:[['Κοιλιακές δομές','organs','all','abdomen']]
},
'02':{
 1:[['Μυϊκό σύστημα','both','muscular']],
 2:[['Πνεύμονες','organs','respiratory','lungs']],
 3:[['Καρδιά','organs','cardiac','heart'],['Αορτή','organs','all','aorta']],
 4:[['Νευρικό σύστημα','organs','nervous','nervous']],
 6:[['Νωτιαίος μυελός','organs','nervous','cord','female']],
 7:[['Καρδιά','organs','cardiac','heart']],
 8:[['Αρτηρίες','organs','all','arteries']],
 9:[['Πνεύμονες','organs','respiratory','lungs']],
 10:[['Πνεύμονες','organs','respiratory','lungs'],['Νεφροί','organs','urinary','kidneys']],
 11:[['Νεφροί','organs','urinary','kidneys']],
 12:[['Πεπτικό σύστημα','organs','digestive','digestive']],
 13:[['Πάγκρεας — ανατομική αναφορά','organs','digestive','pancreas']]
},
'05':{
 8:[['Αεραγωγοί','organs','respiratory','airways']],
 9:[['Κυκλοφορικό σύστημα','organs','all','circulation']],
 10:[['Εγκεφαλικές δομές','organs','nervous','brain']]
}
};
const rows=R[course];if(!rows)return;
// «Στο σώμα, μόνο αυτά»: όπου το κεφάλαιο λέει περισσότερα από τους συνδέσμους του (νεύρα, μύες, όλα τα αγγεία κτλ.).
const ONLY={
 '01':{3:'thorax,airways,heart',4:'abdomen',5:'nervous,circulation',7:'spine,spinalnerves',9:'muscular,skeletal,ligaments',12:'digestive',13:'urogenital',14:'abdomen'},
 '02':{1:'muscular',2:'airways',3:'heart,aorta,lungs',4:'nervous',6:'nervous',8:'circulation'},
 '05':{9:'circulation'},
 '06':{5:'skeletal',6:'airways'},
 '10':{3:'airways,heart,aorta',8:'heart,lungs',9:'airways',10:'lungs,heart,aorta',12:'airways,heart,aorta',16:'abdomen',17:'urinary'},
 '14':{2:'circulation',3:'thorax,lungs,heart,skull,brain,spine,cord',4:'limbs',8:'pelvis,abdomen',10:'spine,spinalnerves',11:'limbnv'},
 '16':{7:'heart,lungs,thorax',8:'airways,thorax',9:'airways,heart,aorta'},
 '17':{2:'airways,heart',8:'airways',9:'heart,lungs,thorax',10:'airways,thorax'},
 '18':{2:'limbnv',5:'circulation',6:'limbnv',8:'spine,spinalnerves',10:'pelvis,abdomen'}
};
function link(item,chapter){const [label,mode,system,focus,sex]=item;
 const url=new URL('ui-tools/anatomy-3d/index.html',location.href);
 url.searchParams.set('mode',mode);if(system)url.searchParams.set('system',system);
 if(focus)url.searchParams.set('focus',focus);if(sex)url.searchParams.set('sex',sex);
 url.searchParams.set('from',course);url.searchParams.set('chapter',String(chapter));
 const a=document.createElement('a');a.href=url.pathname+url.search;
 a.className='saek-anatomy-link';a.textContent=label+' ↗';
 a.setAttribute('aria-label','Άνοιγμα 3D Ανατομίας: '+label);
 // Ανοίγει σε παράθυρο πάνω από το κεφάλαιο — ο χρήστης δεν φεύγει από το μάθημα.
 a.addEventListener('click',ev=>{if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.button)return;ev.preventDefault();openAtlas(a,label);});
 return a
}
function prepareFrame(frame,dialog){
 const doc=frame.contentDocument;
 if(!doc?.head)return;
 // Keep the full tool navigation only when the atlas is opened in its own tab.
 const style=doc.createElement('style');
 style.textContent=`
 html body :is(.b-top,.b-side,.b-tabbar,.b-backdrop,.v6-global-sidebar,.v6-global-topbar,.sidebar,.topbar,.style-preview-nav,[data-ekab-quick-access],.v6-shell-mobile-nav,.mobile-nav,#chapterReturn){display:none!important}
 html[data-page-family] body{padding:0!important}
 .v6-global-main,.maincol,.v6-page-shell{margin-left:0!important;padding-left:0!important;grid-template-columns:1fr!important}`;
 doc.head.append(style);
 frame.dataset.ready='true';
 doc.addEventListener('click',event=>{
  const link=event.target.closest?.('a[href]');
  if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const url=new URL(link.href,doc.baseURI);
  if(url.origin!==location.origin||!(/\/saek-course-\d{2}\.html$/).test(url.pathname))return;
  event.preventDefault();
  dialog.close();
 },true);
 doc.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||doc.fullscreenElement||doc.querySelector('dialog[open]'))return;
  event.preventDefault();
  dialog.close();
 });
}
function resumeLink(link,dialog){
 const controller=new AbortController();
 const stop=()=>controller.abort();
 for(const event of ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide']){
  addEventListener(event,stop,{capture:true,passive:true,signal:controller.signal});
 }
 // A Back traversal to the chapter hash may follow the native dialog close.
 const restore=()=>{
  if(controller.signal.aborted||dialog.open||!link.isConnected||!link.getClientRects().length)return;
  link.focus({preventScroll:true});
  const rect=link.getBoundingClientRect();
  if(rect.top<75||rect.bottom>innerHeight-90)link.scrollIntoView({block:'center',behavior:'instant'});
 };
 requestAnimationFrame(restore);
 setTimeout(()=>{restore();stop()},200);
}
function openAtlas(link,label){
 const href=link.href;
 let d=document.getElementById('saek-anatomy-dialog');
 if(!d){
  d=document.createElement('dialog');d.id='saek-anatomy-dialog';d.className='saek-anatomy-dialog';d.setAttribute('aria-label','3D ανατομία');
  const bar=document.createElement('div');bar.className='saek-anatomy-dialog-bar';
  const t=document.createElement('strong');const close=document.createElement('button');close.type='button';close.textContent='Επιστροφή';
  close.setAttribute('aria-label','Επιστροφή στο κεφάλαιο');
  const ext=document.createElement('a');ext.target='_blank';ext.rel='noopener';ext.textContent='Νέα καρτέλα ↗';
  bar.append(t,ext,close);d.append(bar);document.body.append(d);
  close.addEventListener('click',()=>d.close());

 }
 // Give each visit a fresh frame. Navigating a reused frame adds a second Back step.
 d.querySelector('iframe')?.remove();
 const frame=document.createElement('iframe');
 frame.title='3D ανατομία · '+label;frame.allow='fullscreen';
 frame.addEventListener('load',()=>prepareFrame(frame,d));
 frame.src=href;
 d.addEventListener('close',()=>{
  frame.remove();
  if(!d.open)resumeLink(link,d);
 },{once:true});
 d.querySelector('strong').textContent=label;
 d.querySelector('a').href=href;
 d.append(frame);
 d.showModal();
}
for(const [chapterNumber,items] of Object.entries(rows)){
 const chapter=document.getElementById('lesson-'+chapterNumber);
 if(!chapter||chapter.querySelector('.saek-anatomy-jump'))continue;
 const host=chapter.querySelector('.body .reader-main')||chapter.querySelector('.body');
 if(!host)continue;
 // Συμπαγές: μία γραμμή που ανοίγει μόνο όταν την πατήσεις.
 const aside=document.createElement('details');aside.className='saek-anatomy-jump';
 aside.setAttribute('aria-label','Σχετική διαδραστική 3D ανατομία');
 const summary=document.createElement('summary');summary.className='saek-anatomy-jump-summary';
 summary.textContent='3D ανατομία';aside.append(summary);
 if(chaptersWithModels.has(course+'/'+chapterNumber)){
  aside.addEventListener('toggle',onExpand);
  aside.addEventListener('click',openSupplement);
 }
 const buttons=document.createElement('div');buttons.className='saek-anatomy-jump-actions';
 for(const item of items)buttons.append(link(item,Number(chapterNumber)));
 // Όλα τα μέρη του κεφαλαίου μαζί, στη θέση τους μέσα στο σώμα.
 const only=ONLY[course]?.[chapterNumber]?.split(',')||[...new Set(items.filter(item=>item[4]!=='female'&&(item[3]||item[2]==='skeletal')).map(item=>item[3]||item[2]))];
 if(only.length){
  const sex=only.includes('urogenital')&&items.some(item=>item[3]==='uterus')?'female':undefined;
  const all=link(['Στο σώμα, μόνο αυτά','organs','','',sex],Number(chapterNumber));
  const url=new URL(all.href);url.searchParams.set('only',only.join(','));all.href=url.pathname+url.search;
  buttons.append(all);
 }
 aside.append(buttons);
 // Put next to the chapter explanation, never inside the read-completion controls.
 const firstParagraph=host.querySelector(':scope > .reader-paragraph, :scope > p');
 if(firstParagraph)firstParagraph.after(aside);else host.prepend(aside)
}
// A saved deep-link back from the atlas opens the corresponding closed chapter.
const fromHash=location.hash.match(/^#lesson-(\d{1,2})$/);
if(fromHash&&rows[Number(fromHash[1])]){
 const chapter=document.getElementById('lesson-'+fromHash[1]);
 if(chapter&&chapter.tagName==='DETAILS'){
   chapter.open=true;
   requestAnimationFrame(()=>chapter.scrollIntoView({block:'start',behavior:'instant'}))
 }
}
})();
