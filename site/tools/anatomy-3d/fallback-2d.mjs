/**
 * Fallback of the 3D anatomy lab: shown when the 3D engine cannot start (no WebGL, or the external
 * Three.js library is unreachable). Same lookup, in text and 2D pictures that ship with the app.
 * Educational summary of common anatomy; the 3D lab and the SAEK anatomy chapters are the main source.
 */
const IMG='../../assets/education/';
// The plate can cover several study links, so keep its search aliases with the illustration.
const studyPlates=Object.entries({
 bones:['Οστά κορμού και άκρων','Bones','Σκελετικό',
  'Σύγκρινε τις ελληνικές και τις αγγλικές ονομασίες στο ίδιο σχήμα.',
  'bilingual-bone-landmarks-el.svg','Οστά του κορμού και των άκρων σε πρόσθια όψη με δίγλωσσες ετικέτες.','humeri humerus limbs pelvis ribs skull thorax skeletal βραχιόνιο πύελος θώρακας κρανίο πλευρές άκρα σκελετός'],
 spine:['Σπονδυλική στήλη','Spine','Σκελετικό',
  'Εντόπισε τις περιοχές της σπονδυλικής στήλης στον σκελετό.',
  'commons-human-skeleton-front-el.svg','Πρόσθια όψη του σκελετού με αυχενικούς, θωρακικούς και οσφυϊκούς σπονδύλους.','σπόνδυλοι'],
 muscular:['Μυς και άρθρωση','Muscle','Μυϊκό',
  'Ξεχώρισε στο σχήμα το οστό, την άρθρωση και τον μυ.',
  'semester-a-01-09-concept-el.svg','Τρία σχηματικά παραδείγματα για το οστό, την άρθρωση και τον μυ.','μύες'],
 airways:['Αεραγωγός και τραχεία','Airway','Αναπνευστικό',
  'Βρες τον λάρυγγα, την τραχεία και τους βρόγχους δίπλα στους αγγλικούς όρους.',
  'bilingual-airway-circulation-el.svg','Δίγλωσσο σχήμα του αναπνευστικού και της κυκλοφορίας.','trachea αεραγωγοί βρόγχοι'],
 circulation:['Αρτηρίες και φλέβες','Circulation','Κυκλοφορικό',
  'Εντόπισε τις ενδείξεις Artery και Vein στο σχήμα της κυκλοφορίας.',
  'bilingual-airway-circulation-el.svg','Η καρδιά, μια αρτηρία και μια φλέβα με δίγλωσσες ετικέτες.','arteries artery vein αρτηρία φλέβα κυκλοφορία'],
 aorta:['Αορτή','Aorta','Κυκλοφορικό',
  'Βρες την ετικέτα «Αορτή» και ξεχώρισέ τη από την «Αορτική βαλβίδα».',
  'heart-chambers-and-valves-el.svg','Σχήμα καρδιάς με ξεχωριστές ενδείξεις για αορτή και αορτική βαλβίδα.','αορτής'],
 nervous:['Εγκέφαλος και νωτιαίος μυελός','Brain and spinal cord','Νευρικό',
  'Σύγκρινε τον εγκέφαλο, τον νωτιαίο μυελό και το περιφερικό νεύρο.',
  'semester-a-01-05-concept-el.svg','Τρία σχήματα με βέλη για εγκέφαλο, νωτιαίο μυελό και περιφερικό νεύρο.','brain cord νεύρο'],
 abdomen:['Όργανα κοιλιάς','Abdomen','Πεπτικό',
  'Αναζήτησε το πάγκρεας και το στομάχι στις ετικέτες της πρόσθιας όψης.',
  'abdominal-organs-el.svg','Ελληνικές ετικέτες για το πάγκρεας και τα γειτονικά όργανα.','pancreas πάγκρεας κοιλία'],
 digestive:['Πεπτικό σύστημα','Digestive system','Πεπτικό',
  'Ακολούθησε τα βέλη στο διάγραμμα της πορείας της τροφής.',
  'digestive-passage-el.svg','Διάγραμμα της πορείας του περιεχομένου στον πεπτικό σωλήνα.','πέψη'],
 uterus:['Μήτρα','Uterus','Αναπαραγωγικό',
  'Εντόπισε στο σχήμα τη μήτρα, τις σάλπιγγες και τις ωοθήκες.',
  'female-reproductive-system-el.svg','Σχηματική πρόσθια όψη με μήτρα, σάλπιγγες, ωοθήκες και τράχηλο.','μήτρας'],
}).map(([id,[name,latin,system,where,img,alt,keywords]])=>({
 id,name,latin,system,where,img,alt,sides:false,aliases:keywords.split(' ')
}));
export const ENTRIES=Object.freeze([
 {id:'heart',name:'Καρδιά',latin:'Heart',system:'Κυκλοφορικό',sides:false,
  where:'Στο μεσοθωράκιο, πίσω από το στέρνο· η κορυφή της δείχνει προς τα αριστερά και κάτω.',
  img:'heart-chambers-and-valves-el.svg',alt:'Καρδιά με τους θαλάμους και τις βαλβίδες, με ελληνικές ετικέτες.'},
 {id:'femur',name:'Μηριαίο οστό',latin:'Femur',system:'Σκελετικό',sides:true,
  where:'Στον μηρό, από τη λεκάνη ως το γόνατο· είναι το μακρύτερο οστό του σώματος.',
  img:'commons-human-skeleton-front-el.svg',alt:'Ανθρώπινος σκελετός από μπροστά, με ελληνικές ετικέτες· τα μηριαία οστά βρίσκονται στους μηρούς.'},
 {id:'scapula',name:'Ωμοπλάτη',latin:'Scapula',system:'Σκελετικό',sides:true,
  where:'Επίπεδο τριγωνικό οστό στο πάνω μέρος της ράχης, δίπλα στον θώρακα· συνδέεται με το βραχιόνιο στον ώμο.',
  img:'commons-human-skeleton-front-el.svg',alt:'Ανθρώπινος σκελετός από μπροστά, με ελληνικές ετικέτες· οι ωμοπλάτες βρίσκονται στο πάνω μέρος της ράχης, δίπλα στους ώμους.'},
 {id:'kidney',name:'Νεφρός',latin:'Kidney',system:'Ουροποιητικό',sides:true,
  where:'Δύο νεφροί, πίσω από το περιτόναιο, εκατέρωθεν της σπονδυλικής στήλης· ο δεξιός βρίσκεται λίγο χαμηλότερα από τον αριστερό.',
  img:'urinary-system-el.svg',alt:'Ουροποιητικό σύστημα με τους δύο νεφρούς και τους ουρητήρες.'},
 {id:'liver',name:'Ήπαρ (συκώτι)',latin:'Liver',system:'Πεπτικό',sides:false,
  where:'Στο δεξιό πάνω μέρος της κοιλιάς, κάτω από το διάφραγμα.',
  img:'abdominal-organs-el.svg',alt:'Όργανα της κοιλιάς με ελληνικές ετικέτες.'},
 {id:'spleen',name:'Σπλήνας',latin:'Spleen',system:'Λεμφικό',sides:false,
  where:'Στο αριστερό πάνω μέρος της κοιλιάς, πίσω και δίπλα στο στομάχι.',
  img:'abdominal-organs-el.svg',alt:'Όργανα της κοιλιάς με ελληνικές ετικέτες.'},
 {id:'stomach',name:'Στομάχι',latin:'Stomach',system:'Πεπτικό',sides:false,
  where:'Στο πάνω αριστερό μέρος της κοιλιάς, κάτω από το διάφραγμα.',
  img:'abdominal-organs-el.svg',alt:'Όργανα της κοιλιάς με ελληνικές ετικέτες.'},
 ...studyPlates,
 {id:'lungs',name:'Πνεύμονες',latin:'Lungs',system:'Αναπνευστικό',sides:true,
  where:'Μέσα στον θώρακα, εκατέρωθεν της καρδιάς· ο δεξιός έχει τρεις λοβούς και ο αριστερός δύο.',
  img:'lower-respiratory-anatomy-el.svg',alt:'Κατώτερο αναπνευστικό με ελληνικές ετικέτες.'}
]);
export const SIDE_NOTE='Αριστερά και δεξιά αναφέρονται στο σώμα του ασθενούς. Όταν τον βλέπεις από μπροστά, η αριστερή πλευρά του είναι στα δεξιά σου.';
const forms={
 heart:['καρδιάς'],femur:['femora','μηριαία','μηριαίου','μηριαίου οστού'],scapula:['ωμοπλάτες','ωμοπλάτης'],
 kidney:['νεφρά','νεφροί','νεφρού','νεφρών','νεφρό','kidneys'],liver:['ήπατος','συκωτιού'],
 spleen:['σπλήνα'],stomach:['στομάχου'],lungs:['πνεύμονας','πνεύμονα','πνεύμονος','πνευμόνων','πνευμόνι','πνευμόνια','lung']
};
const aliasesFor=entry=>entry.aliases||forms[entry.id]||[];
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ');
export function focusEntry(key){
 return key&&ENTRIES.find(e=>e.id===key||aliasesFor(e).includes(key));
}
// A chapter can target several structures in one view. Offer the related local
// illustrations when 3D is unavailable. These are not exact slices of the model.
const groups = new Map([
 ['urinary',['kidney']], ['urogenital',['kidney','uterus']],
 ['spinalnerves',['nervous']], ['ligaments',['muscular']],
 ['limbnv',['bones','circulation','nervous']], ['skeletal',['bones','spine']],
 ['abdomen',['abdomen','kidney']], ['airways',['airways','lungs']]
]);
export function lessonPlates(only) {
 if(!only || !/^[a-z]{3,14}(,[a-z]{3,14}){0,11}$/.test(only))return [];
 const entries=new Set();
 for(const part of only.split(',')){
  for(const key of groups.get(part)||[part]){
   const entry=focusEntry(key);
   if(entry)entries.add(entry);
  }
 }
 return [...entries];
}

// Coordinates are fractions of each existing front-view plate, not a crop.
// Patient left appears on the viewer's right. Keep the whole diagram available.
const paired={
 kidney:{left:['Αριστερός νεφρός',.78,.31],right:['Δεξιός νεφρός',.22,.31]},
 lungs:{left:['Αριστερός πνεύμονας',.54,.48],right:['Δεξιός πνεύμονας',.36,.48]},
 femur:{left:['Αριστερό μηριαίο οστό',.55,.60],right:['Δεξιό μηριαίο οστό',.36,.60]},
 scapula:{left:['Αριστερή ωμοπλάτη',.61,.21],right:['Δεξιά ωμοπλάτη',.31,.21]}
};
function sideOf(word){
 if(/^(?:left|αριστερ(?:οσ|η|ησ|ο|ου|α|ον))$/.test(word))return 'left';
 if(/^(?:right|δεξι(?:οσ|α|ασ|ο|ου|ον)?)$/.test(word))return 'right';
}
function onSide(entry,side){
 const [name,x,y]=paired[entry.id][side];
 const hint=side==='left'?'Στη δεξιά πλευρά της εικόνας.':'Στην αριστερή πλευρά της εικόνας.';
 return {...entry,name,side,x,y,hint,alt:name+'. '+hint+' '+entry.alt};
}
export function search(query,list=ENTRIES){
 const q=norm(query).trim().replace(/\s+/g,' ');
 const words=q.split(' ');
 const side=sideOf(words[0])||sideOf(words.at(-1));
 if(side){
  const term=(sideOf(words[0])?words.slice(1):words.slice(0,-1)).join(' ');
  if(!term)return [];
  return list.filter(e=>e.sides&&paired[e.id]&&[e.name,e.latin,...aliasesFor(e)].some(label=>norm(label).includes(term)))
   .map(e=>onSide(e,side));
 }
 return q?list.filter(e=>[e.name,e.latin,e.system,...aliasesFor(e)].some(label=>norm(label).includes(q))):list.slice();
}
export const resultCount=n=>n===1?'1 αποτέλεσμα':n?n+' αποτελέσματα':'Δεν βρέθηκε αποτέλεσμα. Δοκίμασε άλλη λέξη.';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function enlarge(entry){
 const d=el('dialog','atlas-plate');
 d.setAttribute('aria-label',entry.name);
 const close=el('button','','Κλείσιμο'),zoom=el('button','','Μεγέθυνση');
 close.type=zoom.type='button';
 const frame=el('div','plate-scroll'),image=el('img');
 image.alt=entry.alt;image.src=IMG+entry.img;
 frame.tabIndex=0;
 frame.append(image);
 const tools=el('div','plate-controls');tools.append(el('strong','',entry.name),zoom,close);
 d.append(tools);
 if(entry.side){
  d.dataset.pair=entry.id;
  const hint=el('span','atlas-position',entry.hint);
  hint.id='atlas-position';
  d.setAttribute('aria-describedby',hint.id);
  d.append(hint);
 }
 d.append(frame);
 function center(){
  if(!d.open||!frame.classList.contains('zoomed'))return;
  frame.scrollTo(image.clientWidth*entry.x-frame.clientWidth/2,image.clientHeight*entry.y-frame.clientHeight/2);
 }
 if(entry.side)image.addEventListener('load',center,{once:true});
 close.onclick=()=>d.close();
 zoom.onclick=()=>{
  const large=frame.classList.toggle('zoomed');
  zoom.textContent=large?'Προσαρμογή':'Μεγέθυνση';
  if(large&&entry.side)center();
  else frame.scrollTo(0,0);
 };
 d.onclose=()=>d.remove();
 document.body.append(d);d.showModal();
}
export function showFallback(host,lite=false){
 const existing=host.querySelector('#anatomy-fallback');
 if(existing)return existing;
 const section=el('section','anatomy-fallback');section.id='anatomy-fallback';section.setAttribute('aria-labelledby','anatomy-fallback-h');
 const h=el('h2','', 'Ανατομία σε εικόνες');h.id='anatomy-fallback-h';
 const intro=el('div','atlas-intro');
 const retry=el('button','',lite?'Δοκίμασε το 3D':'Νέα προσπάθεια για 3D');retry.type='button';
 retry.onclick=()=>{
  if(lite){try{localStorage.setItem('ekab.motion.v1','full')}catch{retry.textContent='Δεν αποθηκεύτηκε η επιλογή';return}}
  location.reload();
 };
 intro.append(el('span','',lite?'Ελαφριά προβολή 2D':'Το 3D δεν φορτώθηκε.'),retry);
 const label=el('label','','Αναζήτηση οστού ή οργάνου');label.htmlFor='anatomy-fallback-q';
 const input=el('input');input.id=label.htmlFor;input.type='search';input.placeholder='π.χ. καρδιά, νεφρά';input.autocomplete='off';
 const count=el('p','atlas-count');count.setAttribute('role','status');
 const list=el('ul','atlas-results');
 const params=new URLSearchParams(location.search);
 const system=params.get('system');
 const key=params.get('focus')||(['skeletal','muscular'].includes(system)?system:'');
 const selected=lessonPlates(params.get('only'));
 const focus=selected.length?null:focusEntry(key);
 if(selected.length)label.textContent='Αναζήτηση σε όλες τις εικόνες';
 if(focus)input.value=focus.name;
 const orientation=el('p','atlas-side',SIDE_NOTE);
 const paint=()=>{
  const chapter=selected.length>0&&!input.value.trim();
  const found=chapter?selected:search(input.value);
  orientation.textContent=found.length===1&&found[0].side
   ?found[0].name+' · '+found[0].hint+' Η πλευρά ορίζεται ως προς τον ασθενή.'
   :SIDE_NOTE;
  list.replaceChildren();
  count.textContent=chapter?'Σχετικές εικόνες κεφαλαίου · '+found.length:resultCount(found.length);
  for(const entry of found){
   const li=el('li');
   const title=el('h3','',entry.name);
   const img=el('img');img.src=IMG+entry.img;img.alt=entry.alt;img.loading='lazy';
   const open=el('button','atlas-open');open.type='button';open.setAttribute('aria-label','Μεγέθυνση εικόνας · '+entry.name);
   open.append(img,el('span','','Μεγέθυνση εικόνας'));open.onclick=()=>enlarge(entry);
   li.append(el('small','',entry.system),title,el('p','',entry.where),open);list.append(li);
  }
 };
 input.addEventListener('input',paint);paint();
 section.append(h,intro);
 if(!selected.length&&(key&&!focus||params.has('only')))section.append(el('p','atlas-side','Η συγκεκριμένη δομή δεν υπάρχει στην προβολή 2D. Παρακάτω θα βρεις τις διαθέσιμες εικόνες.'));
 section.append(label,input,count,orientation,list);
 const workspace=host.querySelector(':scope>.workspace');
 if(workspace){
  const sources=workspace.querySelector('.notice');
  if(sources)section.append(sources);
  workspace.before(section);
  workspace.hidden=true;
 }else host.append(section);
 return section;
}
