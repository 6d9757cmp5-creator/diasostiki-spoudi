/**
 * Test user (step 0.2): one fictional learner used by every later step that must prove "no progress lost".
 * Finished chapter (course 05 / 3), half-finished chapter (course 06 / 1: last position saved, not marked read),
 * question answers with repeats and reader notes, a paragraph note with a return link, seminar progress,
 * activity time, a PDF position, a SAEK exam history, a study plan,
 * a pending offline write and two devices' conflicting entries. All data is synthetic.
 */
export const TEST_USER_ID='test-user-0001';
const device=(n)=>('a'.repeat(31)+n).slice(-32);
export const DEVICE_A=device('a'),DEVICE_B=device('b');
export const STORAGE=Object.freeze({
 'ekab.saek.read.v1.05.3':'1',
 'ekab.saek.read.v1.05.4':'1',
 'ekab.saek.lastchapter.06':'1',
 'ekab.saek.lastchapter.05':'4',
 'ekab.study.resume.v1':JSON.stringify({kind:'saek',course:'06',chapter:1,title:'Δοκιμαστικό κεφάλαιο',at:1766160000000}),
 'ekab.placement.v1':JSON.stringify({next:{href:'saek-course-05.html#lesson-3'}}),
 'ekab.place.v1':JSON.stringify({'saek-course-06.html':{lesson:'lesson-1',y:420,mode:'inline',index:0,top:-18,more:false,at:1766160000000}}),
 'ekab.pdf.page.testdoc-1':'7',
 'ekab.theme.v1':'dark',
 ['ekab.activity.v1.'+DEVICE_A+'.saek.study']:'1800',
 ['ekab.activity.v1.'+DEVICE_A+'.eoppep.exam']:'600',
 'ekab-eoppep-official-v15':JSON.stringify({
  'EOP-A-001':{seen:3,weak:1,selfCorrect:2,selfAttempts:3,streak:2,draft:'',reviewHistory:[1766000000000,1766100000000].map(t=>{const at=new Date(t).toISOString();return {at,localDay:at.slice(0,10),result:'correct'}}),nextReviewAt:new Date(1766500000000).toISOString(),readerNotes:'Σημείωση δοκιμαστικού χρήστη.'},
  'EOP-B-010':{seen:1,weak:1,selfCorrect:0,selfAttempts:1,streak:0,draft:'μισή απάντηση',sosNotes:'Επανάληψη την Παρασκευή.'}
 }),
 'ekab.saek.exams.v1':JSON.stringify({history:{'saek-05-1':{correct:1,partial:0,incorrect:1,lastAt:1766100000000}},runs:[]}),
 'ekab.personal-notes.v1':JSON.stringify({['a'.repeat(32)]:{
  title:'Δοκιμαστική σημείωση',body:'Έλεγχος επιστροφής στο κεφάλαιο.',section:'saek',
  context:'Συνθετικό παράδειγμα',href:'saek-course-06.html#lesson-1',updatedAt:1766160000000
 }}),
 'ekab.seminar-prep.local.v1':JSON.stringify({bls:{studied:[0],right:[1],qNotes:{0:'Δοκιμαστική επανάληψη.'}}})
});
/** Two devices wrote the same key while apart: the merge must keep both devices' learning. */
export const CONFLICT={key:'t:'+DEVICE_A+':saek:study',a:{v:1800,clock:{[DEVICE_A]:3},at:1766200000000,writer:DEVICE_A},b:{v:2400,clock:{[DEVICE_B]:2},at:1766300000000,writer:DEVICE_B}};
/** A write made offline and not yet uploaded. */
export const PENDING_OFFLINE={key:'r:05:5',value:'1',at:1766400000000};
export function seed(storage){for(const [k,v] of Object.entries(STORAGE))storage.setItem(k,v);return storage}
