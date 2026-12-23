(()=>{'use strict';const $=id=>document.getElementById(id), DB='ekab-personal-pdf-v1',STORE='documents';let db,activeUrl=null,pdfDoc=null,pdfPage=1,rendering=false,queued=false;const status=msg=>$('pdfStatus').textContent=msg;

/* Security: pinned maintained Mozilla PDF.js ESM build, never the vulnerable 3.x global.
 * Do not load remote PDF content, only the locally stored Blob URL. Eval is disabled.
 * CDN availability is required until a reviewed local 6.x bundle is vendored. */
const PDFJS_VERSION='6.4.299';
const PDFJS_CDN='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/'+PDFJS_VERSION+'/';
let pdfEnginePromise;
// PDF.js 6 uses Map/WeakMap getOrInsert(Computed), which many current browsers do not have yet (the viewer then
// fails with "getOrInsertComputed is not a function"). Same behaviour, added only where missing.
for(const C of [Map,WeakMap]){
 if(!C.prototype.getOrInsert)Object.defineProperty(C.prototype,'getOrInsert',{value(key,value){if(!this.has(key))this.set(key,value);return this.get(key)},writable:true,configurable:true});
 if(!C.prototype.getOrInsertComputed)Object.defineProperty(C.prototype,'getOrInsertComputed',{value(key,fn){if(!this.has(key))this.set(key,fn(key));return this.get(key)},writable:true,configurable:true});
}
function loadPdfEngine(){
 if(!pdfEnginePromise)pdfEnginePromise=import(PDFJS_CDN+'pdf.min.mjs')
   .then(engine=>{engine.GlobalWorkerOptions.workerSrc=PDFJS_CDN+'pdf.worker.min.mjs';return engine;})
   .catch(err=>{pdfEnginePromise=null;throw err});
 return pdfEnginePromise;
}

function open(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function tx(mode,fn){return new Promise((resolve,reject)=>{const t=db.transaction(STORE,mode),s=t.objectStore(STORE);let out;const req=fn(s);req.onsuccess=()=>out=req.result;t.oncomplete=()=>resolve(out);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let loading,painting;
function revoke(){
 const task=loading;
 loading=null;
 pdfDoc=null;
 queued=false;
 painting?.cancel();
 painting=null;
 if(task)void task.destroy().catch(()=>{});
 if(activeUrl){URL.revokeObjectURL(activeUrl);activeUrl=null}
 $('pdfCanvas').width=0;
 $('pdfPageInfo').textContent='';
 $('pdfPrev').disabled=$('pdfNext').disabled=true;
}
async function list(){const all=await tx('readonly',s=>s.getAll());const filtered=all.filter(x=>!$('filterSemester').value||x.semester===$('filterSemester').value).sort((a,b)=>b.created-a.created);$('pdfList').innerHTML=filtered.length?filtered.map(x=>'<div class="pdf-item"><div><strong>'+escape(x.name)+'</strong><div class="small muted">'+escape(x.semester)+' εξάμηνο · '+escape(x.course)+' · '+(x.blob.size/1048576).toFixed(1)+' MB</div></div><div class="actions"><button class="btn compact secondary" data-action="view" data-id="'+x.id+'">Προβολή</button><button class="btn compact secondary" data-action="quiz" data-id="'+x.id+'">Ερωτήσεις από PDF</button><button class="btn compact secondary" data-action="download" data-id="'+x.id+'">Εξαγωγή</button><button class="btn compact ghost" data-action="delete" data-id="'+x.id+'">Διαγραφή</button></div></div>').join(''):'<p class="small muted">Δεν υπάρχουν αποθηκευμένα PDF.</p>'}
async function renderPdf(){
 if(!pdfDoc||rendering)return;
 rendering=true;
 const doc=pdfDoc,page=pdfPage;
 try{
  const p=await doc.getPage(page);
  if(doc!==pdfDoc||page!==pdfPage)return;
  const host=$('pdfCanvasHost'),canvas=$('pdfCanvas'),ctx=canvas.getContext('2d');
  const scale=Math.max(200,host.clientWidth-12)/p.getViewport({scale:1}).width;
  const viewport=p.getViewport({scale}),dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.ceil(viewport.width*dpr);canvas.height=Math.ceil(viewport.height*dpr);
  canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
  painting=p.render({canvasContext:ctx,viewport,transform:[dpr,0,0,dpr,0,0]});
  await painting.promise;
  if(doc!==pdfDoc||page!==pdfPage)return;
  $('pdfPageInfo').textContent='Σελίδα '+page+' / '+doc.numPages;
  $('pdfPrev').disabled=page===1;$('pdfNext').disabled=page===doc.numPages;
  try{localStorage.setItem('ekab.pdf.page.'+$('reader').dataset.id,String(page))}catch{}
  $('pdfReaderStatus').textContent='';
 }catch{
  if(doc===pdfDoc)$('pdfReaderStatus').textContent='Η σελίδα δεν εμφανίστηκε. Κατέβασε το PDF για να το ανοίξεις στη συσκευή.';
 }finally{
  rendering=false;painting=null;
  if(queued){queued=false;queueRender()}
 }
}
function queueRender(){if(rendering)queued=true;else renderPdf()}
let extractingQuiz=false;
async function aiQuizPdf(x){
 if(extractingQuiz)return;
 extractingQuiz=true;
 let doc;
 $('pdfStatus').textContent='Εξαγωγή κειμένου από το PDF…';
 try{const engine=await loadPdfEngine();doc=await engine.getDocument({data:await x.blob.arrayBuffer(),isEvalSupported:false}).promise;let text='';for(let n=1;n<=Math.min(doc.numPages,12)&&text.length<8000;n++){const content=await (await doc.getPage(n)).getTextContent();text+=' '+content.items.map(i=>i.str||'').join(' ')};if(text.trim().length<80)throw Error('Το PDF δεν περιέχει αρκετό αναγνώσιμο κείμενο.');const {openAiQuiz}=await import(new URL('app/study/ai-quiz.mjs?v=5',location.href));await openAiQuiz({title:'Επανάληψη από PDF',text:text.trim().slice(0,8000),sourceType:'pdf'});$('pdfStatus').textContent=''}catch(e){$('pdfStatus').textContent=e.message==='Το PDF δεν περιέχει αρκετό αναγνώσιμο κείμενο.'?e.message:'Δεν δημιουργήθηκαν ερωτήσεις από αυτό το PDF.'}finally{extractingQuiz=false;await doc?.destroy().catch(()=>{});}}
async function viewPdf(x){revoke();activeUrl=URL.createObjectURL(x.blob);$('readerTitle').textContent=x.name;$('downloadReader').href=activeUrl;$('downloadReader').download=x.name;$('reader').dataset.id=x.id;$('reader').hidden=false;$('closeReader').focus({preventScroll:true});$('pdfReaderStatus').textContent='Φόρτωση PDF…';$('reader').scrollIntoView({behavior:'smooth'});void window.EkabMobileExperience?.requestWakeLock?.();const url=activeUrl;
 try{
  const engine=await loadPdfEngine();
  if(url!==activeUrl)return;
  loading=engine.getDocument({url,isEvalSupported:false});
  const doc=await loading.promise;
  if(url!==activeUrl)return;
  pdfDoc=doc;
  let saved=0;
  try{saved=Number(localStorage.getItem('ekab.pdf.page.'+x.id))}catch{}
  pdfPage=Number.isInteger(saved)?Math.min(Math.max(1,saved),doc.numPages):1;
  queueRender();
 }catch(error){
  if(url!==activeUrl)return;
  $('pdfReaderStatus').textContent=error?.name==='PasswordException'
   ?'Το PDF χρειάζεται κωδικό. Κατέβασέ το και άνοιξέ το στη συσκευή.'
   :'Δεν άνοιξε η προεπισκόπηση. Έλεγξε τη σύνδεσή σου ή κατέβασε το PDF.';
 }
}
$('pdfPrev').addEventListener('click',()=>{if(pdfDoc&&pdfPage>1){pdfPage--;queueRender()}});$('pdfNext').addEventListener('click',()=>{if(pdfDoc&&pdfPage<pdfDoc.numPages){pdfPage++;queueRender()}});window.addEventListener('resize',()=>{if(!$('reader').hidden)queueRender()});
function download(x){const u=URL.createObjectURL(x.blob),a=document.createElement('a');a.href=u;a.download=x.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}
class PdfInputError extends Error {}
async function prepareFile(f,course,semester){
 if(f.size>50*1024*1024)throw new PdfInputError('Κάθε PDF πρέπει να είναι έως 50 MB.');
 if(!f.name.toLowerCase().endsWith('.pdf'))throw new PdfInputError('Επίλεξε μόνο αρχεία PDF.');
 const header=new Uint8Array(await f.slice(0,5).arrayBuffer());
 if(String.fromCharCode(...header)!=='%PDF-')throw new PdfInputError('Ένα από τα αρχεία δεν είναι έγκυρο PDF.');
 return {id:crypto.randomUUID(),name:f.name,semester,course,created:Date.now(),blob:f};
}
const listError=()=>status('Η λίστα δεν ανανεώθηκε. Άνοιξε ξανά τη Βιβλιοθήκη.');
$('addPdf').addEventListener('click',async()=>{
 const input=$('pdfFile'),files=[...input.files],course=$('course').value.trim(),semester=$('semester').value;
 if(!files.length)return status('Επίλεξε ένα ή περισσότερα PDF.');
 if(!course)return status('Συμπλήρωσε το μάθημα / φάκελο.');
 const button=$('addPdf');button.disabled=input.disabled=true;
 try{
  const rows=[];
  for(const file of files)rows.push(await prepareFile(file,course,semester));
  await tx('readwrite',store=>{
   let last;
   try{for(const row of rows)last=store.add(row)}
   catch(error){store.transaction.abort();throw error}
   return last;
  });
  input.value='';
  status('Αποθηκεύτηκαν '+rows.length+' PDF στη συσκευή.');
  window.dispatchEvent(new Event('ekab:pdf-changed'));
  await list().catch(listError);
 }catch(error){
  let reason='Έλεγξε αν επιτρέπεται η αποθήκευση στη συσκευή.';
  if(error instanceof PdfInputError)reason=error.message;
  if(error.name==='QuotaExceededError')reason='Δεν υπάρχει αρκετός διαθέσιμος χώρος.';
  status('Δεν αποθηκεύτηκε κανένα νέο PDF. '+reason);
 }finally{button.disabled=input.disabled=false}
});
$('filterSemester').addEventListener('change',()=>list().catch(listError));
$('pdfList').addEventListener('click',async e=>{const b=e.target.closest('button[data-action]');if(!b)return;try{const x=await tx('readonly',s=>s.get(b.dataset.id));if(!x)return;if(b.dataset.action==='delete'){if(!confirm('Να διαγραφεί οριστικά το PDF «'+x.name+'» από αυτή τη συσκευή;'))return;await tx('readwrite',s=>s.delete(x.id));window.dispatchEvent(new Event('ekab:pdf-changed'));if($('reader').dataset.id===x.id)close();await list()}else if(b.dataset.action==='download')download(x);else if(b.dataset.action==='quiz')await aiQuizPdf(x);else await viewPdf(x)}catch{status('Η ενέργεια δεν ολοκληρώθηκε. Άνοιξε ξανά τη Βιβλιοθήκη.')}});
function close(){void window.EkabMobileExperience?.releaseWakeLock?.();const id=$('reader').dataset.id;$('reader').hidden=true;pdfDoc=null;$('downloadReader').removeAttribute('href');$('reader').dataset.id='';revoke();
 // Return focus to the button that opened the PDF (the list may have been redrawn, so look it up by id).
 const back=(id&&[...document.querySelectorAll('#pdfList button[data-id]')].find(b=>b.dataset.id===id&&b.dataset.action!=='delete'))||$('pdfFile');back.focus({preventScroll:false})}$('closeReader').addEventListener('click',close);window.addEventListener('pagehide',e=>{if(e.persisted)return;void window.EkabMobileExperience?.releaseWakeLock?.();revoke()});
window.addEventListener('ekab:cloud-applied',()=>{if(db)list().catch(()=>status('Αδυναμία ανανέωσης λίστας PDF.'))});
open().then(d=>{db=d;return list()}).catch(()=>{status('Η αποθήκευση στη συσκευή δεν είναι διαθέσιμη. Έλεγξε τις ρυθμίσεις του περιηγητή.');$('pdfList').textContent='Αδυναμία πρόσβασης στα αποθηκευμένα PDF.';$('addPdf').disabled=true})})();
