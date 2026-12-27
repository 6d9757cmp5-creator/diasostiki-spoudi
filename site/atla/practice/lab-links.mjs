import { insertPractice } from './lesson-practice.mjs';
/**
 * Shared entry from SAEK chapters into the practice labs: vital signs, handover, airway, auscultation and equipment. (Pharmacology already has its own «Φάρμακα στο κεφάλαιο» box in shell.js.)
 * (The ECG lab has its own curated list in ecg-links.mjs.) One table, one panel, one rule:
 * a link only opens the lab. It writes no progress, score or note; results stay where each lab keeps them.
 * Curated against the chapter titles (2026-12-19); only places whose subject the lab really teaches.
 */
const VITALS={topic:/ζωτικ|παρακολούθησ|respiratory rate|αναπνευστική συχνότητα|πιεσομέτρ/iu,lab:'Εργαστήριο ζωτικών σημείων',href:'mentor-vitals.html#vs-topics-heading',title:'Εξάσκηση στα ζωτικά σημεία',
 note:'Δες τις μετρήσεις στην οθόνη και εξήγησε τι παρατηρείς.'};
const HANDOVER={topic:/παράδοσ|αναφορά|μεταβίβασ|handover|επικοινωνία|δελτίο διακομιδής/iu,lab:'Εργαστήριο παράδοσης ασθενή',href:'mentor-handover.html',title:'Εξάσκηση στην παράδοση ασθενή',
 note:'Οργάνωσε την αναφορά σου για την ομάδα που παραλαμβάνει τον ασθενή.'};
const AIRWAY={topic:/αεραγωγ|φάρυγγ|απόφραξ|ασκό|οξυγόν/iu,lab:'Αεραγωγός',href:'mentor-airway.html?topic=anatomy',title:'Αναγνώρισε τον αεραγωγό',
 note:'Δες τις εικόνες και ξεχώρισε τις ανατομικές δομές και τα βοηθήματα.'};
const SOUNDS={topic:/αναπν|πνευμ|αερισ|δύσπν/iu,lab:'Ακρόαση',href:'mentor-auscultation.html?topic=lung',title:'Άκου τους ήχους της αναπνοής',
 note:'Σύγκρινε αυτό που ακούς με την κυματομορφή της ηχογράφησης.'};
const EQUIPMENT={topic:/εξοπλ|φορεί|μετακίν|συσκευ|βοηθήμα|φρένων/iu,lab:'Εξοπλισμός',href:'mentor-equipment.html?topic=devices',title:'Αναγνώρισε τον εξοπλισμό',
 note:'Δες τις φωτογραφίες και ταίριαξε κάθε μέσο με τη χρήση του.'};
const PARK={topic:/δεν ανταποκρίνεται|ανταπόκριση|αναζωογόνηση|υποστήριξη αναπνοής/iu,lab:'Περιστατικό στο πάρκο',href:'cases.html',
 title:'Περιστατικό στο πάρκο',note:'Ένας άνδρας έχει πέσει δίπλα σε ένα παγκάκι. Τι κάνεις πρώτα;'};
function emergency(id,topic,title){
 return [{topic,lab:'Επείγοντα',href:'protocols.html?topic='+id,title,
  note:'Άνοιξε το θέμα στα Επείγοντα. Αν θέλεις, δοκίμασε το κουίζ με τεχνητή νοημοσύνη.'}];
}
function pharmacology(id,topic,title){
 return [{topic,lab:'Φαρμακολογία',href:'farmaka.html?question=ph-'+id+'#quiz',title,
  note:'Το τεστ ξεκινά με αυτή την ερώτηση. Δες την εξήγηση και γύρισε στο μάθημα ή συνέχισε το τεστ.'}];
}
function algorithm(track,step,topic,title){
 return {topic,lab:'Αλγόριθμοι',href:'algorithms.html?step='+step+'#'+track,title,
  note:'Δες το βήμα '+step+' στον αλγόριθμο '+track.toUpperCase()+' και διάβασε την εξήγηση.'};
}
const THORAX=algorithm('phtls',6,/θωρακ|θώρακ/iu,'Θωρακικός τραυματισμός');
const PELVIS=algorithm('phtls',9,/λεκάν|πυελ/iu,'Πυελικός τραυματισμός');
const PRIVACY={topic:/ιδιωτικότητα|πληροφορίες υγείας|ιατρικές πληροφορίες/iu,lab:'Αρμοδιότητες και νομοθεσία',
 href:'profession-law.html#law-privacy',title:'Επαγγελματικό απόρρητο και δεοντολογία',
 note:'Διάβασε την καταχώριση και σύγκρινέ τη με το παράδειγμα του μαθήματος.'};
function exercise(lab,id,title,note,topic=lab.topic){
 return {...lab,topic,title,note,href:lab.href.split(/[?#]/)[0]+'?topic='+id};
}
const RESP=exercise(VITALS,'resp','Μέτρησε τις αναπνοές','Βρες τον όρο «respiratory rate» στο μάθημα και δοκίμασε την καταμέτρηση.',/respiratory rate/iu);
const TEMP=exercise(VITALS,'temp','Καταγραφή θερμοκρασίας','Έλεγξε τη μονάδα και τη μέθοδο μέτρησης.',/θερμοκρασία/iu);
const OXIMETER=exercise(VITALS,'spo2','Ένδειξη παλμικού οξυμέτρου','Σύγκρινε την ένδειξη με την ποιότητα του σήματος.',/οξυμέτρ/iu);
const LOOP=exercise(HANDOVER,'dispatch','Κλειστός κύκλος επικοινωνίας','Επανάλαβε το μήνυμα του Κέντρου και επιβεβαίωσε ότι το κατάλαβες.',/κλειστή επικοινωνία/iu);
const PRESSURE=exercise(VITALS,'bp','Μέτρηση αρτηριακής πίεσης','Εξέτασε τη θέση του βραχίονα και διάλεξε τη σωστή τεχνική.',/αρτηριακή πίεση/iu);
const PULSE=exercise(VITALS,'pulse','Μέτρησε τον σφυγμό','Μέτρησε τους παλμούς στο δείγμα και σύγκρινε το αποτέλεσμα με την ένδειξη.',/σφυγμό/iu);
const TREND=exercise(VITALS,'trend','Σύγκρινε διαδοχικές μετρήσεις','Δες τις τιμές με τη σειρά και περιέγραψε τι άλλαξε.');
const DISPATCH=exercise(HANDOVER,'dispatch','Επικοινωνία με το Κέντρο','Επανάλαβε το μήνυμα και έλεγξε αν μετέφερες τα κρίσιμα στοιχεία.',/επαναλαμβάνει σημαντικό μήνυμα/iu);
const PREALERT=exercise(HANDOVER,'prealert','Ενημέρωση του ΤΕΠ','Διάλεξε ποιες πληροφορίες θα δώσεις πριν από την άφιξη.',/νοσοκομείο προειδοποιείται/iu);
const TRANSFER=exercise(HANDOVER,'transfer','Μεταβίβαση ευθύνης','Βάλε τα βήματα της παράδοσης στη σειρά.');
const RECORD=exercise(HANDOVER,'record','Καταγραφή διακομιδής','Ταίριαξε τις παρατηρήσεις με την ώρα τους.');
const STRUCTURE=exercise(HANDOVER,'structure','Οργάνωσε την παράδοση','Βάλε τις πληροφορίες του περιστατικού στη σωστή θέση στην αναφορά.');
const STRETCHERS=exercise(EQUIPMENT,'stretchers','Φορεία και στερέωση','Ξεχώρισε τα μέσα μεταφοράς στις εικόνες.');
const SHIFT=exercise(EQUIPMENT,'shift','Έλεγχος βάρδιας','Έλεγξε τον εξοπλισμό πριν από την αναχώρηση.');
const ASSESS=exercise(AIRWAY,'assessment','Αρχική εκτίμηση αεραγωγού','Ταίριαξε τα ευρήματα με τα βήματα της εκτίμησης.');
const OXYGEN=exercise(AIRWAY,'oxygen','Εξοπλισμός οξυγόνου','Αναγνώρισε τα μέσα χορήγησης οξυγόνου.');
const BAG=exercise(AIRWAY,'bvm','Ασκός και μάσκα','Αναγνώρισε τα μέρη του εξοπλισμού στο παράδειγμα.');
export const SAEK_LABS=Object.freeze({
 'saek-course-02.html#lesson-8':[PRESSURE],
 'saek-course-05.html#lesson-9':[PULSE],
 'saek-course-07.html#lesson-9':[DISPATCH],
 'saek-course-13.html#lesson-11':[PREALERT],
 'saek-course-20.html#lesson-6':[EQUIPMENT],
 'saek-course-03.html#lesson-1':[{topic:/ο διασώστης/iu,lab:'Αρμοδιότητες και νομοθεσία',
  href:'profession-law.html#law-workplaces',title:'Πού μπορεί να εργάζεται ο διασώστης',
  note:'Βρες στον οδηγό δύο διαφορετικούς χώρους εργασίας και σύγκρινε τον ρόλο του διασώστη σε καθέναν.'}],
 'saek-course-03.html#lesson-2':[PRIVACY],
 'saek-course-03.html#lesson-6':[PRIVACY],
 'saek-course-08.html#lesson-3':[PRIVACY],
 'saek-course-14.html#lesson-4':[algorithm('phtls',11,/υποθερμ/iu,'Χρόνος και υποθερμία')],
 'saek-course-14.html#lesson-6':[algorithm('phtls',2,/σύγκρουση|μηχανισμ/iu,'Εκτίμηση μηχανισμού κάκωσης')],
 'saek-course-14.html#lesson-7':[THORAX],
 'saek-course-14.html#lesson-8':[PELVIS],
 'saek-course-14.html#lesson-9':[algorithm('phtls',8,/συνείδησης|κρανιο/iu,'Κρανιοεγκεφαλική κάκωση')],
 'saek-course-14.html#lesson-10':[algorithm('phtls',10,/σπονδυλ/iu,'Σπονδυλική στήλη')],
 'saek-course-18.html#lesson-9':[THORAX],
 'saek-course-18.html#lesson-10':[PELVIS],
 'saek-course-18.html#lesson-13':[algorithm('phtls',3,/ασφάλεια|XABCDE/iu,'Πρωτογενής εκτίμηση XABCDE')],
 'saek-course-16.html#lesson-4':[algorithm('bls',1,/αλγόριθμ/iu,'Παράδειγμα αλγορίθμου για ενήλικο')],
 'saek-course-10.html#lesson-9':pharmacology('10',/συριγμ/iu,'Άσθμα και επιδείνωση'),
 'saek-course-10.html#lesson-11':pharmacology('04',/υπογλυκαιμ/iu,'Υπογλυκαιμία και γλυκόζη'),
 'saek-course-10.html#lesson-12':pharmacology('01',/αναφυλαξ/iu,'Αναφυλαξία ενηλίκου'),
 'saek-course-12.html#lesson-1':pharmacology('04',/ένδειξη/iu,'Ένδειξη και αντένδειξη στην υπογλυκαιμία'),
 'saek-course-12.html#lesson-2':pharmacology('02',/οδοί χορήγησης/iu,'Οδός χορήγησης και αδρεναλίνη'),
 'saek-course-12.html#lesson-3':pharmacology('12',/αδρεναλίνη/iu,'Όρια αρμοδιότητας'),
 'saek-course-12.html#lesson-4':pharmacology('09',/φαρμακευτική παρέμβαση/iu,'Συνδυασμός φαρμάκων και παρακολούθηση'),
 'saek-course-12.html#lesson-8':pharmacology('01',/αλλεργική/iu,'Αναφυλαξία ενηλίκου'),
 'saek-course-12.html#lesson-11':pharmacology('07',/επείγουσα φροντίδα/iu,'Φάρμακα στην ανακοπή'),
 'saek-course-16.html#lesson-9':pharmacology('01',/αναφυλαξ/iu,'Αναφυλαξία ενηλίκου'),
 'saek-course-10.html#lesson-5':emergency('obstetric',/έγκυοι/iu,'Μαιευτικό επείγον'),
 'saek-course-13.html#lesson-10':emergency('mci',/μαζικό συμβάν/iu,'Συμβάν πολλαπλών ασθενών'),
 'saek-course-14.html#lesson-1':emergency('trauma',/μηχανισμός κάκωσης/iu,'Αρχική εκτίμηση τραύματος'),
 'saek-course-17.html#lesson-12':emergency('stroke',/διαταραχές προσώπου/iu,'Αιφνίδια νευρολογικά συμπτώματα'),
 'saek-course-17.html#lesson-13':emergency('obstetric',/εγκυμοσύνη/iu,'Μαιευτικό επείγον'),
 'saek-course-18.html#lesson-1':emergency('trauma',/πλήθος τραυματιών/iu,'Αρχική εκτίμηση τραύματος'),
 'saek-course-18.html#lesson-2':emergency('bleeding',/αιμόσταση/iu,'Τραύμα και αιμορραγία'),
 'saek-course-19.html#lesson-1':emergency('transport',/διακομιδή/iu,'Ασφάλεια διακομιδής και παράδοση'),
 'saek-course-19.html#lesson-4':emergency('transport',/μεταφορά/iu,'Ασφάλεια διακομιδής και παράδοση'),
 'saek-course-19.html#lesson-5':emergency('transport',/ταυτότητα/iu,'Ασφάλεια διακομιδής και παράδοση'),
 'saek-course-05.html#lesson-10':emergency('consciousness',/συνείδη|συνειδη/iu,'Επίπεδο συνείδησης'),
 'saek-course-05.html#lesson-14':emergency('transport',/διακομιδ|μεταφορ/iu,'Ασφάλεια διακομιδής'),
 'saek-course-10.html#lesson-1':emergency('chest',/θωρακ|στήθος/iu,'Οξύ θωρακικό άλγος'),
 'saek-course-10.html#lesson-2':emergency('stroke',/εγκεφαλ|νευρολογ/iu,'Νευρολογικά συμπτώματα'),
 'saek-course-10.html#lesson-10':emergency('dyspnea',/δύσπνο|αναπν/iu,'Δύσπνοια'),
 'saek-course-11.html#lesson-7':emergency('bleeding',/αιμορραγ/iu,'Τραύμα και αιμορραγία'),
 'saek-course-14.html#lesson-2':emergency('bleeding',/αιμορραγ/iu,'Τραύμα και αιμορραγία'),
 'saek-course-14.html#lesson-5':emergency('trauma',/ασφάλεια σκηνής|καταστροφικής/iu,'Αρχική εκτίμηση τραύματος'),
 'saek-course-15.html#lesson-1':emergency('mci',/διαθέσιμους πόρους|διαχείριση/iu,'Συμβάν πολλαπλών ασθενών'),
 'saek-course-15.html#lesson-7':emergency('mci',/διαλογ/iu,'Συμβάν πολλαπλών ασθενών'),
 'saek-course-16.html#lesson-6':emergency('stroke',/εγκεφαλ|νευρολογ/iu,'Νευρολογικά συμπτώματα'),
 'saek-course-16.html#lesson-11':emergency('pediatric',/παιδ|παιδί/iu,'Παιδιατρικό επείγον'),
 'saek-course-17.html#lesson-11':emergency('chest',/θωρακ|χαρακτήρας πόνου/iu,'Οξύ θωρακικό άλγος'),
 'saek-course-18.html#lesson-5':emergency('bleeding',/αιμορραγ/iu,'Τραύμα και αιμορραγία'),
 'saek-course-16.html#lesson-7':[PARK],
 'saek-course-17.html#lesson-9':[PARK,algorithm('bls',6,/συμπιέσ/iu,'Ρυθμός συμπιέσεων')],
 'saek-course-01.html#lesson-11':[AIRWAY],
 'saek-course-05.html#lesson-8':[ASSESS],
 'saek-course-11.html#lesson-6':[OXYGEN],
 'saek-course-12.html#lesson-10':[OXYGEN],
 'saek-course-17.html#lesson-2':[ASSESS,PARK],
 'saek-course-17.html#lesson-8':[ASSESS],
 'saek-course-17.html#lesson-10':[BAG],
 'saek-course-06.html#lesson-6':[AIRWAY],
 'saek-course-01.html#lesson-3':[SOUNDS],
 'saek-course-02.html#lesson-2':[SOUNDS],
 'saek-course-02.html#lesson-9':[SOUNDS],
 'saek-course-10.html#lesson-3':[SOUNDS],
 'saek-course-16.html#lesson-8':[SOUNDS],
 'saek-course-03.html#lesson-7':[STRETCHERS],
 'saek-course-09.html#lesson-1':[SHIFT],
 'saek-course-09.html#lesson-8':[STRETCHERS],
 'saek-course-11.html#lesson-11':[EQUIPMENT],
 'saek-course-18.html#lesson-3':[STRETCHERS],
 'saek-course-19.html#lesson-7':[EQUIPMENT],
 'saek-course-20.html#lesson-8':[STRETCHERS],
 'saek-course-11.html#lesson-3':[TRANSFER],
 'saek-course-11.html#lesson-8':[STRUCTURE],
 'saek-course-11.html#lesson-5':[RESP],

 'saek-course-05.html#lesson-3':[TREND],'saek-course-05.html#lesson-11':[TEMP],
 'saek-course-06.html#lesson-1':[PULSE],'saek-course-17.html#lesson-7':[OXIMETER],
 'saek-course-03.html#lesson-9':[LOOP],'saek-course-06.html#lesson-10':[STRUCTURE],
 'saek-course-18.html#lesson-12':[STRUCTURE],'saek-course-19.html#lesson-3':[TRANSFER],
 'saek-course-19.html#lesson-2':[TREND],'saek-course-19.html#lesson-8':[TREND],
 'saek-course-19.html#lesson-13':[RECORD],'saek-course-20.html#lesson-3':[STRUCTURE],
 'saek-course-20.html#lesson-12':[TRANSFER],
 'saek-course-19.html#lesson-12':[TRANSFER],'saek-course-20.html#lesson-7':[STRUCTURE]
});
function style(doc){
 if(doc.getElementById('lab-lesson-links-style'))return;
 const s=doc.createElement('style');s.id='lab-lesson-links-style';
 s.textContent='.lab-lesson-links{order:5!important;margin:14px 0;padding:12px 14px;border:1px solid var(--line,#c9d3cc);border-radius:12px;background:var(--surface,#f3f8f4);color:var(--ink,#1e3d26)}'+
  '.lab-lesson-links-title{margin:0 0 8px;font-weight:800}.lab-lesson-links a{display:block;padding:9px 0;min-height:44px;box-sizing:border-box;text-decoration:none}'+
  '.lab-lesson-links a,.lab-lesson-links a strong{color:var(--link,#0a58ca)!important}.lab-lesson-links a strong{display:block}.lab-lesson-links a small{display:block;color:var(--muted,#425f4a)!important;font-size:.8rem}';
 doc.head.append(s);
}
export function panel(doc,links,base){
 const box=doc.createElement('aside');box.className='lab-lesson-links';box.setAttribute('aria-label','Εξάσκηση στο κεφάλαιο');
 const h=doc.createElement('p');h.className='lab-lesson-links-title';h.textContent='Δοκίμασέ το';box.append(h);
 for(const link of links){
  const a=doc.createElement('a');a.href=new URL(link.href,base).href;
  const t=doc.createElement('strong');t.textContent=link.title;
  const n=doc.createElement('small');n.textContent=link.note;
  a.append(t,n);box.append(a);
 }
 return box;
}
/** SAEK lesson page: one box next to the relevant paragraph. Returns how many were added. */
export function installSaekLabLinks(doc=document,base=new URL('../../',import.meta.url),file=location.pathname.split('/').pop()){
 let n=0;
 for(const [key,links] of Object.entries(SAEK_LABS)){
  const [page,id]=key.split('#');if(page!==file)continue;
  const chapter=doc.getElementById(id);if(!chapter||chapter.querySelector('.lab-lesson-links'))continue;
  insertPractice(chapter,panel(doc,links,base),links[0].topic);n++;
 }
 if(n){
  style(doc);
  doc.dispatchEvent?.(new Event('ekab:practice-ready'));
 }
 return n;
}
if(typeof document!=='undefined'){
 const boot=()=>installSaekLabLinks();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
}
