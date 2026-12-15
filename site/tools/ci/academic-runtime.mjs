import { createServer, request } from 'node:https';
import { createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import { DatabaseSync, backup } from 'node:sqlite';
import { readFileSync, writeFileSync, lstatSync, realpathSync, openSync, closeSync, unlinkSync } from 'node:fs';
import { isAbsolute, resolve, relative, sep } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const hash = data => createHash('sha256').update(data).digest('hex');
const MAX = 6 * 1024 * 1024;
const ID = /^[A-Za-z0-9._-]{1,100}$/;
const TOKEN = /^[a-f0-9]{64}$/;

// No listener or cloud resources are started by importing this module.
export function coordinatorServer({ coordinator, credentials, key, cert }) {
  const entries = Object.entries(credentials);
  if (!key || !cert || !entries.length || entries.some(([id,t])=>!ID.test(id)||typeof t!=='string'||!TOKEN.test(t)) || new Set(entries.map(([,t])=>t)).size!==entries.length) throw Error('invalid TLS or actor credentials');
  const expected = entries.map(([id,t])=>[id,Buffer.from(hash(t),'hex')]);
  const server = createServer({ key, cert, minVersion:'TLSv1.2', requestTimeout:15000, headersTimeout:10000, maxHeaderSize:8192 }, async (req,res)=>{
    const reply=(status,value)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(value));};
    const auth=req.headers.authorization;
    if (typeof auth!=='string'||!/^Bearer [a-f0-9]{64}$/.test(auth)) {reply(401,{error:'unauthorized'});return;}
    const supplied=Buffer.from(hash(auth.slice(7)),'hex');
    const actor=expected.find(([,d])=>timingSafeEqual(d,supplied))?.[0];
    if (!actor) {reply(401,{error:'unauthorized'});return;}
    if (req.method!=='POST'||req.url!=='/v1/event') {reply(404,{error:'not found'});return;}
    const parts=[];let total=0;
    try {
      for await (const chunk of req) {total+=chunk.length;if(total>MAX){req.destroy();return;}parts.push(chunk);}
      const body=JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (!body||typeof body!=='object'||Array.isArray(body)||typeof body.requestId!=='string'||!ID.test(body.requestId)||!body.event||typeof body.event!=='object') throw Error('invalid request');
      let evidence;
      if (body.evidence!==undefined) {
        if(typeof body.evidence!=='string'||body.evidence.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(body.evidence)) throw Error('invalid base64');
        evidence=Buffer.from(body.evidence,'base64');
        if(evidence.toString('base64')!==body.evidence) throw Error('invalid base64');
      }
      reply(200,coordinator.apply(actor,body.requestId,body.event,evidence));
    } catch (e) {
      // Do not leak paths, secrets or evidence in network responses.
      if(!res.headersSent&&!res.destroyed) reply(e.code?.startsWith('SQLITE')?503:409,{error:'request rejected; inspect coordinator locally'});
    }
  });
  server.setTimeout(15000,socket=>socket.destroy());
  server.maxConnections=16;
  return server;
}

// TLS verification cannot be disabled. Retry only an ambiguous transport failure,
// with the SAME request ID; callers must stop work if lease renewal fails.
export async function sendEvent({url,ca,token,requestId,event,evidence,timeoutMs=5000,attempts=2}) {
  const target=new URL(url);
  if(target.protocol!=='https:'||target.username||target.password||target.pathname!=='/v1/event'||target.search||target.hash||!ca||typeof token!=='string'||!TOKEN.test(token)||typeof requestId!=='string'||!ID.test(requestId)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>15000||!Number.isInteger(attempts)||attempts<1||attempts>3) throw Error('invalid client config');
  const body=JSON.stringify({requestId,event,...(evidence===undefined?{}:{evidence:evidence.toString('base64')})});
  if(Buffer.byteLength(body)>MAX)throw Error('request too large');
  let last;
  for(let i=0;i<attempts;i++) {
    try{return await new Promise((ok,fail)=>{
      const req=request(target,{method:'POST',ca,rejectUnauthorized:true,agent:false,headers:{authorization:'Bearer '+token,'content-type':'application/json','content-length':Buffer.byteLength(body)}},res=>{
        const parts=[];let total=0;res.on('data',d=>{total+=d.length;if(total>MAX){res.destroy(Error('response too large'));return;}parts.push(d);});
        res.on('error',fail);res.on('end',()=>{try{const result=JSON.parse(Buffer.concat(parts).toString());if(res.statusCode!==200){const e=Error('coordinator rejected request: '+res.statusCode);e.permanent=true;throw e;}ok(result);}catch(e){fail(e);}});
      });
      const timer=setTimeout(()=>req.destroy(Error('request timeout')),timeoutMs);req.on('close',()=>clearTimeout(timer));req.on('error',fail);req.end(body);
    });}catch(e){last=e;if(e.permanent||['CERT_HAS_EXPIRED','ERR_TLS_CERT_ALTNAME_INVALID','DEPTH_ZERO_SELF_SIGNED_CERT','UNABLE_TO_VERIFY_LEAF_SIGNATURE','SELF_SIGNED_CERT_IN_CHAIN'].includes(e.code))throw e;}
  }
  throw last;
}

function checkDatabase(file,revision) {
  if(!isAbsolute(file)||!lstatSync(file).isFile())throw Error('unsafe database path');
  const db=new DatabaseSync(file,{readOnly:true});
  try{
    db.exec('BEGIN');
    if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('SQLite integrity failure');
    const row=db.prepare('SELECT payload,digest FROM state WHERE id=1').get();
    if(!row||hash(row.payload)!==row.digest)throw Error('state digest mismatch');
    const state=JSON.parse(row.payload);
    if(state.revision!==revision)throw Error('backup revision mismatch');
    for(const t of state.tasks)if(t.evidence){const a=db.prepare('SELECT bytes FROM artifacts WHERE digest=?').get(t.evidence.digest);if(!a||hash(a.bytes)!==t.evidence.digest)throw Error('backup evidence missing or corrupted');}
    return {revision,tasks:state.tasks.length,sequence:state.sequence};
  }finally{try{db.exec('ROLLBACK');}finally{db.close();}}
}

// The destination must be a NEW path in a private local directory. Transfer the
// verified snapshot and its digest separately to authorized off-host storage.
export async function exportBackup({source,destination,revision}) {
  if(!isAbsolute(destination)||resolve(source)===resolve(destination))throw Error('invalid backup destination');
  checkDatabase(source,revision);
  closeSync(openSync(destination,'wx',0o600));
  try{
    const db=new DatabaseSync(source,{readOnly:true});try{await backup(db,destination);}finally{db.close();}
    const result=checkDatabase(destination,revision);return {...result,sha256:hash(readFileSync(destination))};
  }catch(e){unlinkSync(destination);throw e;}
}
export function restoreBackup({source,destination,revision,sha256}) {
  if(!isAbsolute(destination)||resolve(source)===resolve(destination)||!TOKEN.test(sha256))throw Error('invalid restore parameters');
  const bytes=readFileSync(source);if(hash(bytes)!==sha256)throw Error('backup digest mismatch');
  checkDatabase(source,revision);
  writeFileSync(destination,bytes,{flag:'wx',mode:0o600});
  try{return checkDatabase(destination,revision);}catch(e){unlinkSync(destination);throw e;}
}

// Read-only bounded technical adapter. No shell, external network or AI calls.
// A report describes actual bytes; it is NOT an educational approval.
export function inspectFile({root,path,kind,timeoutMs=15000}) {
  if(!isAbsolute(root)||typeof path!=='string'||isAbsolute(path)||!['json','media','binary'].includes(kind)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>60000)throw Error('invalid inspection');
  const base=realpathSync(root),file=resolve(base,path),rel=relative(base,file);
  if(!rel||rel==='..'||rel.startsWith('..'+sep)||realpathSync(file)!==file||!lstatSync(file).isFile())throw Error('unsafe input file');
  const size=lstatSync(file).size;if(size>64*1024*1024)throw Error('input exceeds bounded adapter; use streaming inspection');
  const start=performance.now(),bytes=readFileSync(file),sha256=hash(bytes);let detail={};
  if(kind==='json'){const value=JSON.parse(bytes.toString('utf8'));detail={type:Array.isArray(value)?'array':typeof value,entries:Array.isArray(value)?value.length:value&&typeof value==='object'?Object.keys(value).length:0};}
  if(kind==='media'){detail=JSON.parse(execFileSync('/usr/bin/ffprobe',['-v','error','-show_format','-show_streams','-of','json','-protocol_whitelist','file',file],{timeout:timeoutMs,maxBuffer:1024*1024,encoding:'utf8'}));}
  return {path,kind,bytes:bytes.length,sha256,detail,elapsedMs:performance.now()-start,technicalOnly:true};
}

// Run ONE explicitly assigned local technical inspection, never arbitrary shell
// commands. All output is confined to a child; fail closed on renewal loss.
export async function runInspection({connection,root,manifest,marginMs=250,renewMs=500}) {
  if(process.platform!=='linux'||!Number.isSafeInteger(marginMs)||marginMs<100||!Number.isSafeInteger(renewMs)||renewMs<100)throw Error('Linux worker and valid lease margins required');
  const send=(event,evidence)=>sendEvent({...connection,requestId:randomUUID(),event,evidence});
  const a=(await send({type:'claim'})).result;if(!a)return null;
  const job=Object.hasOwn(manifest,a.id)?manifest[a.id]:null;
  if(!job||!['json','media','binary'].includes(job.kind)||typeof job.path!=='string'){
    await send({type:'fail',id:a.id,token:a.lease.token,reason:'no trusted local adapter',transient:false});throw Error('no trusted local adapter');
  }
  let child,timer,renewal,ended=false,renewing=false,lease=a.lease;
  const stop=()=>{if(child?.pid&&!ended){try{process.kill(-child.pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')throw e;}}};
  const remaining=()=>Math.min(lease.expires,lease.hardStop)-Date.now()-marginMs;
  if(remaining()<=0)throw Error('lease window too short or clock unsynchronized');
  let report;
  try{
    report=await new Promise((ok,fail)=>{
      const arm=()=>{clearTimeout(timer);const ms=remaining();if(ms<=0){stop();fail(Error('lease expired'));return;}timer=setTimeout(()=>{stop();fail(Error('lease expired'));},ms);};
      const code='import {inspectFile} from '+JSON.stringify(import.meta.url)+'; console.log(JSON.stringify(inspectFile(JSON.parse(process.argv[1]))));';
      child=spawn(process.execPath,['--input-type=module','-e',code,JSON.stringify({root,path:job.path,kind:job.kind,timeoutMs:job.timeoutMs??15000})],{detached:true,stdio:['ignore','pipe','ignore']});
      let out='',length=0;child.stdout.on('data',d=>{length+=d.length;if(length>1024*1024){stop();fail(Error('adapter output too large'));return;}out+=d.toString();});
      child.on('error',fail);child.on('close',status=>{ended=true;try{if(status!==0)throw Error('adapter failed');ok(JSON.parse(out));}catch(e){fail(e);}});
      arm();renewal=setInterval(async()=>{if(renewing||ended)return;renewing=true;try{const next=await send({type:'heartbeat',id:a.id,token:a.lease.token});if(ended)return;if(!next.result||next.result.lease.token!==a.lease.token)throw Error('invalid renewal');lease=next.result.lease;arm();}catch(e){if(!ended){stop();fail(Error('lease renewal failed'));}}finally{renewing=false;}},renewMs);
    });
    if(report.sha256!==a.inputHash)throw Error('source bytes changed');
    const bytes=Buffer.from(JSON.stringify(report));
    return await send({type:'submit',id:a.id,token:a.lease.token,digest:hash(bytes)},bytes);
  }finally{ended=true;clearTimeout(timer);clearInterval(renewal);if(child?.pid&&child.exitCode===null&&child.signalCode===null){try{process.kill(-child.pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')throw e;}}}
}
