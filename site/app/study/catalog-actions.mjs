import {noteButton} from './lesson-report.js?v=25';
import {catalogLocation,catalogPoint} from '../../services/report/catalog-points.mjs';
import {noteScope,watchNoteScope,takeReturn,revealNote} from './note-return.mjs?v=2';

const byId = id => document.getElementById(id);
let reading;
function requested(id) {
  // A prompt has its own return target, one row before the answer.
  const answer = catalogPoint(id);
  if (answer && location.hash === '#' + answer.slice(0,-1) + 'q' &&
      new URLSearchParams(location.search).get('question') === id) return {id,index:-1};
  const point = catalogLocation(location.hash.slice(1));
  if (point?.question === id && new URLSearchParams(location.search).get('question') === id) return point;
}
function follow() {
  if (!reading) return;
  const point = requested(reading.id);
  if (!point) return;
  const row = reading.nodes[point.index+1];
  if (row && row.dataset.catalogPoint === point.id && row.isConnected) revealNote(row);
}
window.addEventListener('hashchange',follow);

function reportControl(row, key, label, signal) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'catalog-report';
  button.textContent = 'Αναφορά λάθους';
  button.setAttribute('aria-label','Αναφορά λάθους · ' + label);
  button.addEventListener('click',async () => {
    try {
      const {openReport} = await import('../../services/report/report.mjs?v=26');
      if (!signal.aborted && row.dataset.catalogPoint === key && row.getClientRects().length) {
        openReport(label,{question:key});
      }
    } catch { button.textContent = 'Δοκίμασε ξανά'; }
  },{signal});
  return button;
}

// The exam may expose the published solution only after the learner requests it.
export function solutionReport(passage,id,signal) {
  const key = catalogPoint(id);
  if (!key || passage.id !== 'solutionText' || signal.aborted) return;
  passage.dataset.catalogPoint = key;
  const label = 'Ενδεικτική απάντηση · ' + (id[4] === 'A' ? 'Α' : 'Β') + ' ' + Number(id.slice(6));
  const report = reportControl(passage,key,label,signal);
  report.id = 'solutionTextReport';
  passage.parentElement.after(report);
  signal.addEventListener('abort',()=>report.remove(),{once:true});
  return report;
}

function controls(row,i,session) {
  const {id,controller} = session;
  const signal = controller.signal;
  const key = i ? catalogPoint(id,i-1) : id;
  if (!key) return;
  row.dataset.catalogPoint = key;
  const name = 'ΕΟΠΠΕΠ · ' + (id[4] === 'A' ? 'Α' : 'Β') + ' · Ερώτηση ' + Number(id.slice(6));
  const label = i===0 ? 'Εκφώνηση' : i===1 ? 'Ενδεικτική απάντηση' : 'SOS ' + (i-1);
  const chapter = i ? name + ' · ' + label : name;
  const host = document.createElement('span');
  host.className = 'catalog-actions';
  const report = reportControl(row,key,i ? chapter : label,signal);
  report.id = row.id + 'Report';
  // Keep the original question and answer note keys at 1 and 2.
  const info = {course:'eoppep',lesson:id,para:i+1,chapter};
  const {n,paint,menu} = noteButton(row,info,() => {
    host.setAttribute('role','status');
    host.append(' Η σημείωση δεν φορτώθηκε.');
  },null,{report,signal});
  n.id = row.id + 'Note';
  host.append(n,report);
  if (HTMLElement.prototype.showPopover) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'catalog-more';
    more.setAttribute('aria-label','Σημείωση, επισήμανση ή αναφορά · ' + label);
    more.textContent = '⋯';
    more.addEventListener('click',menu,{signal});
    host.append(more);
    host.classList.add('catalog-compact');
  }
  row.after(host);
  return paint;
}

function returnToField(request) {
  const fields = {readerNotes:'catalogReaderPersonalNotes',sosNotes:'catalogReaderSosNotes'};
  if (!Object.hasOwn(fields,request)) return;
  const field = byId(fields[request]);
  if (field?.value.trim()) revealNote(field);
}

async function restore(session) {
  const {id,nodes,scope} = session;
  const {notedParagraphs} = await import('./lesson-notes.mjs?v=13');
  const saved = await notedParagraphs('eoppep',id,nodes.map(p=>p.textContent));
  if (session !== reading || scope !== noteScope() || nodes[0].dataset.reportQuestion !== id) return;
  const request = session.request;
  nodes.forEach((node,i)=>{
    const row = saved.get(i+1);
    if (!node.isConnected || !row) return;
    session.paint[i]?.(true,row.marked,row.phrase);
    if (request && request === row.returnId) revealNote(node);
  });
  if (request) returnToField(request);
  if (nodes.length > 2 || request === 'readerNotes' || request === 'sosNotes') session.request = null;
}

export function paintCatalog(id) {
  const question = byId('catalogReaderQuestion');
  const answer = byId('catalogReaderAnswer');
  if (!catalogPoint(id) || question?.dataset.reportQuestion !== id || !answer) return;
  reading?.controller.abort();
  const host = byId('catalogReaderContent');
  for (const old of host.querySelectorAll('.catalog-actions')) old.remove();
  const nodes = [question,answer,...host.querySelectorAll('#catalogReaderReadySos [data-sos-text]')];
  const scope = noteScope();
  const pending = reading?.id === id && scope === reading.scope ? reading.request : null;
  const request = takeReturn('theory.html?question='+id) || pending;
  const session = {id,scope,nodes,controller:new AbortController(),request};
  reading = session;
  session.paint = nodes.map((node,i)=>controls(node,i,session));
  byId('catalogReaderSources').dataset.points = nodes.map(row=>row.dataset.catalogPoint).join(' ');
  const target = requested(id);
  if (target && !session.request && !nodes[target.index+1]?.matches(':focus')) follow();
  void restore(session).catch(()=>{});
}
watchNoteScope(()=>{
  if (!reading) return;
  reading.request = null;
  paintCatalog(reading.id);
});
