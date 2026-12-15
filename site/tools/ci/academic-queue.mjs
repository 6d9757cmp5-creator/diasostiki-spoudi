export function createQueue(tasks,revision,maxAttempts=3){
 if(!/^[a-f0-9]{40,64}$/.test(revision)||!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw Error('invalid revision or attempts');
 if(!Array.isArray(tasks)||!tasks.length)throw Error('empty task queue');
 const ids=new Set(),identity=new Set();
 const entries=tasks.map(t=>{
  if(typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.record!=='string'||!t.record||typeof t.check!=='string'||!t.check||!/^[a-f0-9]{64}$/.test(t.inputHash)||!Array.isArray(t.depends)||!Array.isArray(t.workers)||!t.workers.length||!t.workers.every(x=>['worker-1','worker-2','worker-3'].includes(x))||!t.workers.includes(t.primary)||!['small','medium','large'].includes(t.size)||!['partial','missing'].includes(t.initial)||!Number.isSafeInteger(t.priority)||t.priority<0||!Number.isSafeInteger(t.estimateMs)||t.estimateMs<1)throw Error('invalid task '+t.id);
  const key=JSON.stringify([revision,t.record,t.check,t.inputHash]);if(identity.has(key))throw Error('duplicate task identity');identity.add(key);ids.add(t.id);
  return {...t,identity:key,status:'pending',attempts:0,lease:null,evidence:null,reviewer:null};
 });
 const seen=new Set();for(const t of entries){if(!t.depends.every(id=>seen.has(id)))throw Error('dependency missing or not topological: '+t.id);seen.add(t.id);}
 return {schema:1,revision,maxAttempts,sequence:0,lastNow:0,tasks:entries};
}

export function transition(state,event){
 const s=JSON.parse(JSON.stringify(state)),n=event.now;
 if(!Number.isSafeInteger(n)||n<s.lastNow)throw Error('invalid or backwards coordinator clock');s.lastNow=n;
 const get=id=>{const t=s.tasks.find(t=>t.id===id);if(!t)throw Error('unknown task');return t};
 const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const requireLease=t=>{if(t.status!=='running'||!t.lease||t.lease.worker!==event.worker||t.lease.token!==event.token||t.lease.expires<=n)throw Error('stale or foreign lease')};
 for(const t of s.tasks)if(t.status==='running'&&t.lease.expires<=n){t.status='recovery';t.previousLease=t.lease;t.lease=null;}
 let result=null;
 if(event.type==='claim'){
  const {worker,deadline,reserveMs,leaseMs}=event;
  if(!['worker-1','worker-2','worker-3'].includes(worker)||![deadline,reserveMs,leaseMs].every(Number.isSafeInteger)||reserveMs<0||leaseMs<1||deadline<=n)throw Error('invalid dispatch parameters');
  if(s.tasks.some(t=>t.status==='running'&&t.lease.worker===worker))throw Error('worker already running');
  const rank={small:0,medium:1,large:2};
  const locked=new Set(s.tasks.filter(t=>['running','recovery','review','blocked'].includes(t.status)).map(t=>t.record));
  const candidates=s.tasks.filter(t=>t.status==='pending'&&t.workers.includes(worker)&&t.depends.every(id=>get(id).status==='done')&&!locked.has(t.record)&&t.attempts<s.maxAttempts&&t.estimateMs<=deadline-n-reserveMs).sort((a,b)=>a.priority-b.priority||rank[a.size]-rank[b.size]||Number(a.initial==='missing')-Number(b.initial==='missing')||Number(a.primary!==worker)-Number(b.primary!==worker)||a.id.localeCompare(b.id));
  const t=candidates[0];if(t){t.status='running';t.attempts++;t.lease={worker,token:++s.sequence,expires:Math.min(n+leaseMs,deadline-reserveMs),hardStop:deadline-reserveMs};result=JSON.parse(JSON.stringify(t));}
 }else if(event.type==='heartbeat'){
  const t=get(event.id);requireLease(t);if(!Number.isSafeInteger(event.leaseMs)||event.leaseMs<1)throw Error('invalid heartbeat');t.lease.expires=Math.min(n+event.leaseMs,t.lease.hardStop);
 }else if(event.type==='submit'){
  const t=get(event.id);requireLease(t);if(!digest(event.digest)||typeof event.ref!=='string'||!event.ref.trim()||typeof event.creator!=='string'||!event.creator.trim())throw Error('missing evidence or creator');t.evidence={digest:event.digest,ref:event.ref,creator:event.creator};t.status='review';t.lease=null;
 }else if(event.type==='review'){
  const t=get(event.id);if(t.status!=='review'||typeof event.reviewer!=='string'||!event.reviewer.trim()||event.reviewer===t.evidence.creator||event.digest!==t.evidence.digest||!['accept','reject'].includes(event.decision))throw Error('invalid independent review');t.reviewer=event.reviewer;t.status=event.decision==='accept'?'done':'blocked';
 }else if(event.type==='recover'){
  const t=get(event.id);if(t.status!=='recovery'||typeof event.inspector!=='string'||!event.inspector.trim()||!['no-output','verified-output','blocked'].includes(event.disposition))throw Error('recovery requires inspection');
  if(event.disposition==='verified-output'){if(!digest(event.digest)||typeof event.ref!=='string'||!event.ref.trim()||typeof event.creator!=='string'||!event.creator.trim())throw Error('missing recovered evidence');t.evidence={digest:event.digest,ref:event.ref,creator:event.creator};t.status='review';}
  else t.status=event.disposition==='no-output'&&t.attempts<s.maxAttempts?'pending':'blocked';
  t.recoveryInspector=event.inspector;
 }else if(event.type==='fail'){
  const t=get(event.id);requireLease(t);if(typeof event.reason!=='string'||!event.reason.trim())throw Error('missing failure reason');t.failure=event.reason;t.previousLease=t.lease;t.lease=null;t.status=event.transient===true?'recovery':'blocked';
 }else if(event.type!=='tick')throw Error('unsupported event');
 return {state:s,result};
}

export function budgetWindow({budgetCents,reserveCents,workerRatesMicroEuroPerHour,setupAndExportMinutes=0}){
 if(![budgetCents,reserveCents,setupAndExportMinutes].every(Number.isSafeInteger)||budgetCents<=0||reserveCents<0||reserveCents>=budgetCents||setupAndExportMinutes<0||!Array.isArray(workerRatesMicroEuroPerHour)||!workerRatesMicroEuroPerHour.length||!workerRatesMicroEuroPerHour.every(x=>Number.isSafeInteger(x)&&x>0))throw Error('invalid budget inputs');
 const rate=workerRatesMicroEuroPerHour.reduce((a,b)=>a+BigInt(b),0n);
 const maxMinutes=Number(BigInt(budgetCents-reserveCents)*10000n*60n/rate);
 return {maxBillableMinutes:maxMinutes,productiveMinutes:Math.max(0,maxMinutes-setupAndExportMinutes),rateMicroEuroPerHour:rate.toString(),providerBillingCap:false};
}
