import {validValue} from '../../services/sync/sync-model.js';

const optional=['reviewHistory','nextReviewAt','readCompletedAt','sosNotes','readerNotes'];
const record=v=>v!==null && typeof v==='object' && !Array.isArray(v);

// Validate the entire file before confirmation. Never overwrite progress with an
// empty or partial import, and never render file contents in notices.
export function legacyProgress(data,bank){
  if (!record(data) || typeof data.schema!=='string' || !/^ekab-official-progress-v1[5-9]$/.test(data.schema) ||
      !record(data.progress) || !Array.isArray(bank)) return null;
  const ids=new Set(bank.map(q=>q.id));
  const result={};
  for(const [id,row] of Object.entries(data.progress)){
    if(!ids.has(id) || !record(row))return null;
    const clean={seen:row.seen,weak:row.weak,streak:row.streak,draft:row.draft,
      selfCorrect:row.selfCorrect??0,selfAttempts:row.selfAttempts??0};
    for(const field of optional)if(row[field]!=null)clean[field]=row[field];
    for(const [field,value] of Object.entries(clean)){
      if(value==null || !validValue('q:'+id+':'+field,value))return null;
    }
    // A queued assessment already applied on this device must not be graded twice.
    if(typeof row.lastBatch==='string' && /^eoppep-[0-9]{13}$/.test(row.lastBatch))clean.lastBatch=row.lastBatch;
    result[id]=clean;
  }
  return Object.keys(result).length?result:null;
}
