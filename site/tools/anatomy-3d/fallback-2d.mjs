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
  img:'abdominal-organs-el.svg',alt:'Όργανα της κοιλιάς με ελληνικές ετικέτες.'},
 {id:'liver',name:'Ήπαρ (συκώτι)',latin:'Liver',system:'Πεπτικό',sides:false,
  where:'Στο δεξιό πάνω μέρος της κοιλιάς, κάτω από το διάφραγμα.',
  img:'abdominal-organs-el.svg',alt:'Όργανα της κοιλιάς με ελληνικές ετικέτες.'},
 {id:'spleen',name:'Σπλήνας',latin:'Spleen',system:'Λεμφικό',sides:false,
  where:'Στο αριστερό πάνω μέρος της κοιλιάς, πίσω και δίπλα στο στομάχι.',
  img:'abdominal-organs-el.svg',alt:'Όργανα της κοιλιάς με ελληνικές ετικέτες.'},
 {id:'stomach',name:'Στομάχι',latin:'Stomach',system:'Πεπτικό',sides:false,
  where:'Στο πάνω αριστερό μέρος της κοιλιάς, κάτω από το διάφραγμα.',
  img:'abdominal-organs-el.svg',alt:'Όργανα της κοιλιάς με ελληνικές ετικέτες.'},
 {id:'lungs',name:'Πνεύμονες',latin:'Lungs',system:'Αναπνευστικό',sides:true,
  where:'Μέσα στον θώρακα, εκατέρωθεν της καρδιάς· ο δεξιός έχει τρεις λοβούς και ο αριστερός δύο.',
  img:'lower-respiratory-anatomy-el.svg',alt:'Κατώτερο αναπνευστικό με ελληνικές ετικέτες.'}
]);
export const SIDE_NOTE='Αριστερά και δεξιά αναφέρονται στο σώμα του ασθενούς. Όταν τον βλέπεις από μπροστά, η αριστερή πλευρά του είναι στα δεξιά σου.';
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ');
export function search(query,list=ENTRIES){
 const q=norm(query).trim();
 return q?list.filter(e=>norm(e.name+' '+e.latin+' '+e.system).includes(q)):list.slice();
}
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
/** Builds the fallback inside `host` (idempotent) and returns its section. */
export function showFallback(host){
 let section=host.querySelector('#anatomy-fallback');
 if(section){section.hidden=false;return section}
 section=el('section','anatomy-fallback');section.id='anatomy-fallback';section.setAttribute('aria-labelledby','anatomy-fallback-h');
 section.style.cssText='margin:16px 0;padding:16px;border-radius:16px;background:var(--surface,#f5f5f7);color:var(--ink,#1d1d1f)';
 const h=el('h2','','Εναλλακτική προβολή: κείμενο και εικόνες 2D');h.id='anatomy-fallback-h';
 const note=el('p','small',SIDE_NOTE);
 const label=el('label','','Αναζήτηση οστού ή οργάνου');label.htmlFor='anatomy-fallback-q';label.style.display='block';
 const input=el('input');input.id='anatomy-fallback-q';input.type='search';input.placeholder='π.χ. καρδιά, μηριαίο, ωμοπλάτη, νεφρός';input.autocomplete='off';input.style.cssText='width:100%;box-sizing:border-box;min-height:44px;margin:6px 0 12px';
 const count=el('p','small');count.setAttribute('role','status');count.setAttribute('aria-live','polite');
 const list=el('ul');list.style.cssText='list-style:none;margin:0;padding:0;display:grid;gap:12px';
 const paint=()=>{
  const found=search(input.value);list.replaceChildren();
  count.textContent=found.length?found.length+' αποτελέσματα':'Δεν βρέθηκε τίποτα. Δοκίμασε άλλη λέξη.';
  for(const e of found){
   const li=el('li');li.style.cssText='display:grid;gap:6px;padding:12px;border-radius:12px;background:var(--raise,#fff)';
   const title=el('h3','',e.name+(e.sides?' (δεξιό και αριστερό)':''));title.style.margin='0';
   const meta=el('p','small muted',e.system+' · '+e.latin);meta.style.margin='0';
   const where=el('p','',e.where);where.style.margin='0';
   const img=el('img');img.src=IMG+e.img;img.alt=e.alt;img.loading='lazy';img.style.cssText='max-width:100%;max-height:260px;object-fit:contain';
   li.append(title,meta,where,img);list.append(li);
  }
 };
 input.addEventListener('input',paint);paint();
 section.append(h,note,label,input,count,list);host.append(section);
 return section;
}
