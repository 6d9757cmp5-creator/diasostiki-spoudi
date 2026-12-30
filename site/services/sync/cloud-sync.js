import { appliedProgress, pdfUploadRecord, samePdfInventory, sameUpload, syncSession, watchSyncSetting } from './services/sync/sync-session.mjs?v=6';
import { client } from './appwrite-client.js?app=27.1.68';
import { Account } from './vendor/appwrite-29.1.0/account.js';
import { Storage } from './vendor/appwrite-29.1.0/storage.js';
import { Query } from './vendor/appwrite-29.1.0/client.js';
import { SCHEMA, stable, validValue, captureEdits, mergeEntries, visibleEntries, validateManifest } from './sync-model.js';
import { readState, saveState, allPdfs, readLocalValues, checkpoint, applyValues, applyPdfs, latestRecovery } from './services/sync/sync-local.js?v=2';
import { encodeState, decodeState } from './sync-codec.js?app=27.1.68';

export const BUCKET='6ade94d200192fabecef';
const MAX_FILE=50000000,MAX_STATE=20000000;
const storage=new Storage(client),account=new Account(client);
const randomId=()=>crypto.randomUUID().replaceAll('-','');
const hash=async blob=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
const nameFor=device=>'ekab-state-'+device+'.json';
function privatePermissions(userId){return ['read','update','delete'].map(x=>`${x}("user:${userId}")`);}
function privateTo(file,userId){return stable([...(file.$permissions||[])].sort((a,b)=>(a>b)-(a<b)))===stable(privatePermissions(userId).sort((a,b)=>(a>b)-(a<b)));}
async function binary(fileId){return client.call('GET',new URL(storage.getFileDownload({bucketId:BUCKET,fileId})),{'X-Appwrite-Project':client.config.project},{},'arrayBuffer');}
async function listStates(userId){
  const files=[];let after;
  for(let page=0;page<20;page++){
    const queries=[Query.startsWith('name','ekab-state-'),Query.limit(100),Query.orderDesc('$createdAt')];if(after)queries.push(Query.cursorAfter(after));
    const result=await storage.listFiles({bucketId:BUCKET,queries});files.push(...result.files.filter(f=>privateTo(f,userId)&&/^ekab-state-[a-f0-9]{32}\.json$/.test(f.name)));
    if(result.files.length<100)return files;after=result.files.at(-1).$id;
  }
  throw new Error('too-many-snapshots');
}
/** Account deletion: removes every file in the sync bucket that belongs only to this user. */
export async function deleteCloudData(userId){
  let removed=0;
  for(let round=0;round<50;round++){
    const result=await storage.listFiles({bucketId:BUCKET,queries:[Query.limit(100)]});
    const mine=result.files.filter(f=>privateTo(f,userId));
    for(const f of mine){await storage.deleteFile({bucketId:BUCKET,fileId:f.$id});removed++}
    if(!mine.length||result.files.length<100)return removed;
  }
  return removed;
}
export async function initCloudSync({user,status,enableButton,nowButton,pauseButton,recoverButton,signal}) {
  const userId=user.$id;
  let state=await readState(userId),stopped=false,busy=false,timer,poll,applying=false,failures=0;
  if(signal?.aborted)return null;
  let device=localStorage.getItem('ekab.sync.device.v1');if(!/^[a-f0-9]{32}$/.test(device||'')){device=randomId();localStorage.setItem('ekab.sync.device.v1',device);}
  const owner=()=>localStorage.getItem('ekab.sync.owner.v1');
  const session=syncSession({userId,owner,current:()=>account.get(),locks:navigator.locks});
  const say=(message,kind='pending')=>{if(stopped)return;status.textContent=message;status.dataset.syncState=kind;document.querySelectorAll('[data-sync-summary]').forEach(e=>{e.textContent=message;e.dataset.syncState=kind;});document.querySelectorAll('[data-account-open]').forEach(e=>{e.dataset.syncState=kind;e.title=message;});};
  const active=()=>!stopped&&state.enabled&&owner()===userId;
  function controls(){enableButton.hidden=active();nowButton.hidden=!active();pauseButton.hidden=!active();recoverButton.hidden=Boolean(owner()&&owner()!==userId);}
  function schedule(delay=4000){if(!active()||applying)return;clearTimeout(timer);timer=setTimeout(()=>run(),delay);}
  async function identity(){if(!active())throw new Error('sync-stopped');await session.verify(userId);if(!active())throw new Error('account-changed');}
  async function upload(file){
    await identity();
    const id=randomId();
    const created=await storage.createFile({bucketId:BUCKET,fileId:id,file,permissions:privatePermissions(userId)});
    await identity();
    if(!sameUpload(created,id,file)||!Array.isArray(created.$permissions)||!privateTo(created,userId)){
      // The service may already have stored a file. Avoid duplicating it on every poll.
      await pause();
      controls();
      say('Δεν επιβεβαιώθηκε το αρχείο. Ο συγχρονισμός σταμάτησε σε αυτή τη συσκευή. Οι αλλαγές μένουν εδώ. Έλεγξε τον λογαριασμό πριν ενεργοποιήσεις ξανά τον συγχρονισμό.','error');
      throw new Error('upload-unconfirmed');
    }
    return created;
  }
  async function capture(){
    const view=readLocalValues(),pdfs=await allPdfs();
    for(const item of pdfs){
      if(!(item.blob instanceof Blob)||item.blob.size>MAX_FILE)throw new Error('pdf-too-large:'+item.name);
      if(new TextDecoder().decode(await item.blob.slice(0,5).arrayBuffer())!=='%PDF-')throw new Error('invalid-local-data');
      const key='p:'+item.id,stamp=item.blob.size+':'+item.created;
      const cached=await pdfUploadRecord(state.hashes[item.id],state.entries[key],stamp,()=>hash(item.blob));
      if(!cached.fileId){
        const created=await upload(new File([item.blob],'ekab-pdf-'+item.id+'.pdf',{type:'application/pdf'}));
        cached.fileId=created.$id;state.hashes[item.id]=cached;await saveState(userId,state);
      }
      state.hashes[item.id]=cached;
      view[key]={name:item.name,semester:item.semester,course:item.course,created:item.created,size:item.blob.size,hash:cached.hash,fileId:cached.fileId};
    }
    for(const [k,v]of Object.entries(view))if(!validValue(k,v))throw new Error('invalid-local-data');
    return {view,pdfs};
  }
  const inventory = pdfs => pdfs.map(x=>({id:x.id,name:x.name,semester:x.semester,
    course:x.course,created:x.created,size:x.blob.size})).sort((a,b)=>a.id.localeCompare(b.id));
  async function light(){
    const pdfs=await allPdfs();
    return stable({values:readLocalValues(),pdfs:inventory(pdfs)});
  }
  async function doRun(){
    if(!active())return;
    if(navigator.onLine===false){say('Εκτός σύνδεσης — οι αλλαγές μένουν στη συσκευή και θα σταλούν όταν επιστρέψει το internet.');return;}
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')||document.activeElement?.isContentEditable){say('Οι αλλαγές αποθηκεύονται τοπικά. Ο συγχρονισμός περιμένει να ολοκληρώσεις την επεξεργασία.');schedule(10000);return;}
    say('Συγχρονισμός σε εξέλιξη…','working');
    await identity();
    const fresh=await readState(userId);
    if(!active())return;
    state=fresh;
    if(!state.enabled){controls();say('Ο συγχρονισμός έχει παύσει σε αυτή τη συσκευή.');return;}
    const start=await light(),local=await capture();
    if(await light()!==start){schedule();return;}
    if(!active())return;
    state.entries=captureEdits(state.entries,state.view,local.view,device);state.view=local.view;
    await saveState(userId,state); // Durable offline outbox before any download/apply.
    const files=await listStates(userId),latest=new Map();
    for(const f of files)if(!latest.has(f.name))latest.set(f.name,f);
    let merged=state.entries;
    for(const file of latest.values()){
      let data=state.remote[file.$id];
      if(!data){if(file.sizeOriginal>MAX_STATE)throw new Error('invalid-cloud-data');const raw=await binary(file.$id);data=validateManifest(await decodeState(raw),userId);if(file.name!==nameFor(data.device))throw new Error('invalid-cloud-data');state.remote[file.$id]=data;}
      merged=mergeEntries(merged,data.entries);
    }
    validateManifest({schema:SCHEMA,userId,device,entries:merged},userId);
    if(new Blob([JSON.stringify(merged)]).size>MAX_STATE-1000)throw new Error('state-too-large');
    const visible=visibleEntries(merged),blobs=new Map();
    for(const [key,v]of Object.entries(visible))if(key.startsWith('p:')){
      const existing=local.pdfs.find(x=>'p:'+x.id===key);
      if(existing&&state.hashes[existing.id]?.hash===v.hash){blobs.set(key,existing.blob);continue;}
      const meta=await storage.getFile({bucketId:BUCKET,fileId:v.fileId});
      if(!privateTo(meta,userId)||meta.sizeOriginal>MAX_FILE||meta.sizeOriginal!==v.size)throw new Error('invalid-cloud-data');
      const raw=await binary(v.fileId);if(!(raw instanceof ArrayBuffer))throw new Error('invalid-cloud-data');const blob=new Blob([raw],{type:'application/pdf'});
      if(await hash(blob)!==v.hash||new TextDecoder().decode(await blob.slice(0,5).arrayBuffer())!=='%PDF-')throw new Error('invalid-cloud-data');blobs.set(key,blob);
    }
    await identity();if(stopped||await light()!==start){say('Υπάρχουν νέες τοπικές αλλαγές — επανάληψη συγχρονισμού.');schedule(4000);return;}
    if(!active())return;
    if(stable(local.view)!==stable(visible)){
      await checkpoint(userId); // Stop if a recovery copy cannot be stored.
      await identity();
      if(await light()!==start){schedule();return;}
      if(!active())return;
      applying=true;
      try {
        applyValues(visible);
        // Keep imported attempts out of the next local delta if the session
        // check fails after import or the document transaction is interrupted.
        await saveState(userId,appliedProgress(state,merged,visible));
        if(!active())return;
        await applyPdfs(visible,blobs,documents=>{
          if(!active())throw new Error('sync-stopped');
          if(!samePdfInventory(local.view,documents))throw new Error('local-changes');
        });
      } finally {applying=false;}
    }
    await identity();state.entries=merged;state.view=visible;
    state.hashes={};
    for(const [key,v]of Object.entries(visible))if(key.startsWith('p:'))state.hashes[key.slice(2)]={stamp:v.size+':'+v.created,hash:v.hash,fileId:v.fileId};
    state.remote=Object.fromEntries(Object.entries(state.remote).filter(([id])=>[...latest.values()].some(f=>f.$id===id)));
    await saveState(userId,state);
    const own=latest.get(nameFor(device)),previous=own&&state.remote[own.$id];
    if(!previous||stable(previous.entries)!==stable(merged)){
      const data={schema:SCHEMA,userId,device,entries:merged};validateManifest(data,userId);
      const file=new File([await encodeState(data)],nameFor(device),{type:'application/json'});if(file.size>MAX_STATE)throw new Error('state-too-large');
      const created=await upload(file);
      if(!active())return;
      state.remote[created.$id]=data;state.lastSuccess=Date.now();await saveState(userId,state);
      if(!active())return;
      // Only retire older revisions written by this device, after a complete new upload.
      const older=files.filter(f=>f.name===nameFor(device));for(const f of older.slice(1))await storage.deleteFile({bucketId:BUCKET,fileId:f.$id});
      // A replicated tombstone removes the cloud binary only when no live record uses it.
      const live=new Set(Object.entries(visible).filter(([k])=>k.startsWith('p:')).map(([,v])=>v.fileId));
      for(const id of new Set(Object.values(merged).flatMap(e=>e.retired||[])))if(!live.has(id)){try{await storage.deleteFile({bucketId:BUCKET,fileId:id})}catch(e){if(e.code!==404)throw e;}}
    }
    failures=0;
    // Changes during upload remain a durable pending outbox; never label them uploaded.
    const documents=await allPdfs();
    if(!active())return;
    const current=readLocalValues();const expected=Object.fromEntries(Object.entries(visible).filter(([k])=>!k.startsWith('p:')));
    if(!samePdfInventory(visible,documents)||stable(current)!==stable(expected)){say('Οι νέες αλλαγές περιμένουν αποστολή.');schedule();return;}
    say('Συγχρονίστηκε: ΣΑΕΚ, ΕΟΠΠΕΠ, σεμινάρια, διεθνές πρότυπο, φάρμακα, σημειώσεις, PDF και ρυθμίσεις · '+new Date().toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'}),'synced');
  }
  async function run(){
    if(busy||!active())return;busy=true;nowButton.disabled=true;
    try{
      await session.exclusive(async()=>{if(active())await doRun()});
    }catch(e){
      if(!active())return;
      if(e.message==='local-changes'){
        say('Άλλαξαν τα PDF στη συσκευή. Ο συγχρονισμός θα δοκιμάσει ξανά.');
        schedule();
        return;
      }
      failures++;
      if(e.message?.startsWith('pdf-too-large:'))say('Δεν ολοκληρώθηκε: το PDF «'+e.message.slice(14)+'» υπερβαίνει το δωρεάν όριο 50 MB. Τα δεδομένα σου παραμένουν τοπικά.','error');
      else if(e.code===401||e.message==='account-changed')say('Συνδέσου ξανά με τον ίδιο λογαριασμό. Οι τοπικές αλλαγές διατηρούνται.','error');
      else if(e.message==='locks-unavailable'||e.message==='compression-unavailable')say('Χρειάζεται ενημερωμένος browser για ασφαλή συγχρονισμό και ανάγνωση συμπιεσμένων αντιγράφων. Τα δεδομένα παραμένουν τοπικά.','error');
      else say('Ο συγχρονισμός δεν ολοκληρώθηκε. Οι αλλαγές παραμένουν τοπικά. Έλεγξε το internet ή τα δωρεάν όρια και δοκίμασε ξανά.','error');
      schedule(Math.min(900000,30000*2**Math.min(failures,5)));
    }finally{busy=false;if(!stopped)nowButton.disabled=false;}
  }
  let changing=false;
  async function change(action){
    if(stopped||changing)return;
    changing=true;
    enableButton.disabled=recoverButton.disabled=pauseButton.disabled=true;
    try{
      await session.exclusive(action);
    }catch(error){
      if(stopped)return;
      if(error.message==='account-changed'||error.code===401)
        say('Ο λογαριασμός άλλαξε. Ανανέωσε τη σελίδα και έλεγξε τη σύνδεσή σου.','error');
      else if(error.message==='local-changes')
        say('Η πρόοδος άλλαξε σε άλλη καρτέλα. Έλεγξέ την πριν συνεχίσεις.','error');
      else if(error.message==='locks-unavailable')
        say('Χρειάζεται ενημερωμένο πρόγραμμα περιήγησης για συγχρονισμό.','error');
      else say('Η αλλαγή δεν ολοκληρώθηκε. Έλεγξε τη σύνδεσή σου και τον διαθέσιμο χώρο.','error');
    }finally{
      changing=false;
      if(!stopped){
        enableButton.disabled=recoverButton.disabled=pauseButton.disabled=false;
        controls();
      }
    }
  }
  async function enable(){
    const previous=owner();
    await session.verify(previous);
    if(previous&&previous!==userId){
      if(!confirm('Τα τοπικά δεδομένα συνδέθηκαν προηγουμένως με άλλον λογαριασμό. Θέλεις ρητά να συγχωνευθούν σε ΑΥΤΟΝ τον λογαριασμό;'))return;
      await session.verify(previous);
    }
    const fresh=await readState(userId);
    session.unchanged(previous);
    await checkpoint(userId);
    await session.verify(previous);
    localStorage.setItem('ekab.sync.owner.v1',userId);
    fresh.enabled=true;
    await saveState(userId,fresh);
    state=fresh;
    settings.notify();
    schedule(0);
  }
  async function pause(){
    const fresh=await readState(userId);
    session.unchanged(userId);
    fresh.enabled=false;
    await saveState(userId,fresh);
    state=fresh;
    settings.notify();
    clearTimeout(timer);
    say('Ο συγχρονισμός έχει παύσει σε αυτή τη συσκευή. Τα δεδομένα διατηρούνται.');
  }
  async function recover(){
    const previous=owner();
    if(previous&&previous!==userId)throw new Error('account-changed');
    await session.verify(previous);
    const recovery=await latestRecovery(userId);
    session.unchanged(previous);
    if(!recovery)return say('Δεν υπάρχει ακόμη τοπικό αντίγραφο πριν από συγχρονισμό.');
    const previousPdfs=inventory(await allPdfs());
    const before=stable({values:readLocalValues(),pdfs:previousPdfs});
    session.unchanged(previous);
    if(!confirm('Να επανέλθει το τελευταίο τοπικό αντίγραφο ΠΡΙΝ από συγχρονισμό; Ο συγχρονισμός θα παύσει σε αυτή τη συσκευή.'))return;
    await session.verify(previous);
    if(await light()!==before)throw new Error('local-changes');
    session.unchanged(previous);
    state=await readState(userId);
    session.unchanged(previous);
    state.enabled=false;
    state.hashes={}; // Recovery may restore different bytes under the same local metadata.
    await saveState(userId,state);
    settings.notify();
    clearTimeout(timer);
    session.unchanged(previous);
    await checkpoint(userId);
    await session.verify(previous);
    if(await light()!==before)throw new Error('local-changes');
    session.unchanged(previous);
    applyValues(recovery.values);
    await applyPdfs(Object.fromEntries(recovery.pdfs.map(x=>['p:'+x.id,x])),new Map(recovery.pdfs.map(x=>['p:'+x.id,x.blob])),documents=>{
      session.unchanged(previous);
      if(stable(inventory(documents))!==stable(previousPdfs))throw new Error('local-changes');
    });
    say('Επαναφέρθηκε το τοπικό αντίγραφο. Ο συγχρονισμός είναι σε παύση.');
  }
  const settings=watchSyncSetting(session,userId,readState,enabled=>{
    if(changing||state.enabled===enabled)return;
    state.enabled=enabled;
    controls();
    if(enabled){
      say('Ο συγχρονισμός ενεργοποιήθηκε σε άλλη καρτέλα.');
      schedule(0);
    }else{
      clearTimeout(timer);
      say('Ο συγχρονισμός έχει παύσει σε αυτή τη συσκευή. Τα δεδομένα διατηρούνται.');
    }
  });
  function resume(){
    if(active())schedule(0);
    else if(owner()===userId)void settings.refresh();
  }
  const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:session.signal});
  enableButton.disabled=recoverButton.disabled=pauseButton.disabled=nowButton.disabled=false;
  listen(enableButton,'click',()=>change(enable));
  listen(nowButton,'click',()=>run());
  listen(pauseButton,'click',()=>{
    if(changing||!active())return;
    state.enabled=false;
    clearTimeout(timer);
    void change(pause);
  });
  listen(recoverButton,'click',()=>change(recover));
  const changed=()=>schedule();
  listen(window,'ekab:progress-changed',changed);
  listen(window,'ekab:pdf-changed',changed);
  listen(window,'storage',event=>{
    if(event.key==='ekab.sync.owner.v1'||event.key===null){
      controls();
      if(owner()!==userId){
        clearTimeout(timer);
        say('Άλλαξε ο λογαριασμός συγχρονισμού σε άλλη καρτέλα. Ανανέωσε τη σελίδα.');
        return;
      }
      resume();
      return;
    }
    schedule();
  });
  listen(window,'online',resume);
  listen(document,'focusout',changed);
  listen(window,'pageshow',event=>{if(event.persisted)resume();});
  listen(document,'visibilitychange',()=>{if(document.visibilityState==='visible')resume()});
  poll=setInterval(()=>{if(document.visibilityState==='visible')schedule(0)},60000);
  controls();if(active())schedule(0);else say(owner()&&owner()!==userId?'Αυτός είναι άλλος λογαριασμός. Δεν ανεβαίνουν αυτόματα τα τοπικά δεδομένα.':'Ενεργοποίησε σε αυτή τη συσκευή για συγχώνευση προόδου ΕΟΠΠΕΠ/ΣΑΕΚ/σεμιναρίων, σημειώσεων, PDF και ρυθμίσεων στον δικό σου λογαριασμό.');
  function stop(){
    if(stopped)return;
    say('Χωρίς ενεργή σύνδεση. Τα δεδομένα παραμένουν στη συσκευή.');
    stopped=true;
    session.stop();
    clearTimeout(timer);
    clearInterval(poll);
  }
  signal?.addEventListener('abort',stop,{once:true,signal:session.signal});
  return {enable:()=>change(enable),run,stop};
}
