/**
 * Fallback of the 3D anatomy lab: shown when the 3D engine cannot start (no WebGL, or the external
 * Three.js library is unreachable). Same lookup, in text and 2D pictures that ship with the app.
 * Educational summary of common anatomy; the 3D lab and the SAEK anatomy chapters are the main source.
 */
const IMG='../../assets/education/';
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
 {id:'bones',name:'Οστά κορμού και άκρων',latin:'Bones',system:'Σκελετικό',sides:false,
  where:'Σύγκρινε τις ελληνικές και τις αγγλικές ονομασίες στο ίδιο σχήμα.',
  img:'bilingual-bone-landmarks-el.svg',alt:'Οστά του κορμού και των άκρων σε πρόσθια όψη με δίγλωσσες ετικέτες.'},
 {id:'spine',name:'Σπονδυλική στήλη',latin:'Spine',system:'Σκελετικό',sides:false,
  where:'Εντόπισε τις περιοχές της σπονδυλικής στήλης στον σκελετό.',
  img:'commons-human-skeleton-front-el.svg',alt:'Πρόσθια όψη του σκελετού με αυχενικούς, θωρακικούς και οσφυϊκούς σπονδύλους.'},
 {id:'muscular',name:'Μυς και άρθρωση',latin:'Muscle',system:'Μυϊκό',sides:false,
  where:'Ξεχώρισε στο σχήμα το οστό, την άρθρωση και τον μυ.',
  img:'semester-a-01-09-concept-el.svg',alt:'Τρία σχηματικά παραδείγματα για το οστό, την άρθρωση και τον μυ.'},
 {id:'airways',name:'Αεραγωγός και τραχεία',latin:'Airway',system:'Αναπνευστικό',sides:false,
  where:'Βρες τον λάρυγγα, την τραχεία και τους βρόγχους δίπλα στους αγγλικούς όρους.',
  img:'bilingual-airway-circulation-el.svg',alt:'Δίγλωσσο σχήμα του αναπνευστικού και της κυκλοφορίας.'},
 {id:'circulation',name:'Αρτηρίες και φλέβες',latin:'Circulation',system:'Κυκλοφορικό',sides:false,
  where:'Εντόπισε τις ενδείξεις Artery και Vein στο σχήμα της κυκλοφορίας.',
  img:'bilingual-airway-circulation-el.svg',alt:'Η καρδιά, μια αρτηρία και μια φλέβα με δίγλωσσες ετικέτες.'},
 {id:'aorta',name:'Αορτή',latin:'Aorta',system:'Κυκλοφορικό',sides:false,
  where:'Βρες την ετικέτα «Αορτή» και ξεχώρισέ τη από την «Αορτική βαλβίδα».',
  img:'heart-chambers-and-valves-el.svg',alt:'Σχήμα καρδιάς με ξεχωριστές ενδείξεις για αορτή και αορτική βαλβίδα.'},
 {id:'nervous',name:'Εγκέφαλος και νωτιαίος μυελός',latin:'Brain and spinal cord',system:'Νευρικό',sides:false,
  where:'Σύγκρινε τον εγκέφαλο, τον νωτιαίο μυελό και το περιφερικό νεύρο.',
  img:'semester-a-01-05-concept-el.svg',alt:'Τρία σχήματα με βέλη για εγκέφαλο, νωτιαίο μυελό και περιφερικό νεύρο.'},
 {id:'abdomen',name:'Όργανα κοιλιάς',latin:'Abdomen',system:'Πεπτικό',sides:false,
  where:'Αναζήτησε το πάγκρεας και το στομάχι στις ετικέτες της πρόσθιας όψης.',
  img:'abdominal-organs-el.svg',alt:'Ελληνικές ετικέτες για το πάγκρεας και τα γειτονικά όργανα.'},
 {id:'digestive',name:'Πεπτικό σύστημα',latin:'Digestive system',system:'Πεπτικό',sides:false,
  where:'Ακολούθησε τα βέλη στο διάγραμμα της πορείας της τροφής.',
  img:'digestive-passage-el.svg',alt:'Διάγραμμα της πορείας του περιεχομένου στον πεπτικό σωλήνα.'},
 {id:'uterus',name:'Μήτρα',latin:'Uterus',system:'Αναπαραγωγικό',sides:false,
  where:'Εντόπισε στο σχήμα τη μήτρα, τις σάλπιγγες και τις ωοθήκες.',
  img:'female-reproductive-system-el.svg',alt:'Σχηματική πρόσθια όψη με μήτρα, σάλπιγγες, ωοθήκες και τράχηλο.'},
 {id:'lungs',name:'Πνεύμονες',latin:'Lungs',system:'Αναπνευστικό',sides:true,
  where:'Μέσα στον θώρακα, εκατέρωθεν της καρδιάς· ο δεξιός έχει τρεις λοβούς και ο αριστερός δύο.',
  img:'lower-respiratory-anatomy-el.svg',alt:'Κατώτερο αναπνευστικό με ελληνικές ετικέτες.'}
]);
export const SIDE_NOTE='Αριστερά και δεξιά αναφέρονται στο σώμα του ασθενούς. Όταν τον βλέπεις από μπροστά, η αριστερή πλευρά του είναι στα δεξιά σου.';
const forms={
 bones:["humeri", "humerus", "limbs", "pelvis", "ribs", "skull", "thorax", "skeletal", "βραχιόνιο", "πύελος", "θώρακας", "κρανίο", "πλευρές", "άκρα", "σκελετός"],
 spine:["σπόνδυλοι"],
 muscular:["μύες"],
 airways:["trachea", "αεραγωγοί", "βρόγχοι"],
 circulation:["arteries", "artery", "vein", "αρτηρία", "φλέβα", "κυκλοφορία"],
 aorta:["αορτής"],
 nervous:["brain", "cord", "νεύρο"],
 abdomen:["pancreas", "πάγκρεας", "κοιλία"],
 digestive:["πέψη"],
 uterus:["μήτρας"],
 heart:['καρδιάς'],femur:['femora','μηριαία','μηριαίου'],scapula:['ωμοπλάτες','ωμοπλάτης'],
 kidney:['νεφρά','νεφροί','νεφρού','νεφρών','νεφρό','kidneys'],liver:['ήπατος','συκωτιού'],
 spleen:['σπλήνα'],stomach:['στομάχου'],lungs:['πνεύμονας','πνεύμονα','πνευμόνων','πνευμόνι','πνευμόνια','lung']
};
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ');
export function focusEntry(key){
 return key&&ENTRIES.find(e=>e.id===key||(forms[e.id]||[]).includes(key));
}
export function search(query,list=ENTRIES){
 const q=norm(query).trim();
 return q?list.filter(e=>[e.name,e.latin,e.system,...(forms[e.id]||[])].some(label=>norm(label).includes(q))):list.slice();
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
 d.append(tools,frame);
 close.onclick=()=>d.close();
 zoom.onclick=()=>{
  const large=frame.classList.toggle('zoomed');
  zoom.textContent=large?'Προσαρμογή':'Μεγέθυνση';
  frame.scrollTo(0,0);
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
 const focus=focusEntry(key);
 if(focus)input.value=focus.name;
 const paint=()=>{
  const found=search(input.value);list.replaceChildren();
  count.textContent=resultCount(found.length);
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
 if(key&&!focus)section.append(el('p','atlas-side','Η συγκεκριμένη δομή δεν υπάρχει στην προβολή 2D. Παρακάτω θα βρεις τις διαθέσιμες εικόνες.'));
 section.append(label,input,count,el('p','atlas-side',SIDE_NOTE),list);
 const workspace=host.querySelector(':scope>.workspace');
 if(workspace){
  const sources=workspace.querySelector('.notice');
  if(sources)section.append(sources);
  workspace.before(section);
  workspace.hidden=true;
 }else host.append(section);
 return section;
}
