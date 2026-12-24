import {hubVisit,restoreRow} from './hub-visit.mjs?v=2';
import {protectAttemptView} from '../study/standard-attempt.mjs';
/**
 * One searchable list with kind chips, used by «Βιβλιοθήκη» (R4-08) and «Επείγοντα» (R4-09).
 * mountHub(root, {label, placeholder, kinds, items, emptyText}) builds search, chips, count and one row per item.
 * Nothing is removed from where it lives today; the rows are doors to the existing pages.
 */
const fold = (t) => String(t).toLowerCase().replaceAll('ς','σ').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export function hubMatches(items, details, kind, query) {
  const needle=fold(query.trim());
  const terms=needle.split(/\s+/u);
  const pool=needle||kind ? items.concat(details) : items;
  return pool.filter(item => {
    if (kind && item.kind !== kind) return false;
    // A selected category lists chapters and references, never hundreds of pages without a search.
    if (item.matches) return !!needle && item.matches(needle);
    if (!needle) return true;
    const text=fold([item.name,item.note,item.kind,item.caption].join(' '));
    return terms.every(term=>text.includes(term));
  });
}

export function mountHub(root, { label, placeholder, kinds, items, loadDetails, emptyText = 'Δεν βρέθηκε τίποτα. Δοκίμασε άλλη λέξη ή διάλεξε «Όλα».' }) {
  const input = el('input', { type: 'search', placeholder, autocomplete: 'off' });
  const chips = el('div', { className: 'lib-filters' });
  chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Είδος');
  const count = el('p', { className: 'lib-count' });
  count.setAttribute('role', 'status'); count.setAttribute('aria-live', 'polite');
  const list = el('div', { className: 'b-glist lib-list' });
  root.replaceChildren(el('label', { className: 'lib-search' }, el('span', { textContent: label }), input), chips, count, list);
  let kind = '', shown = 20;
  const chip = (text, value) => {
    const b = el('button', { type: 'button', textContent: text });
    b.dataset.kind = value; b.setAttribute('aria-pressed', String(value === kind));
    b.addEventListener('click', () => { stop(); kind = value; for (const x of chips.children) x.setAttribute('aria-pressed', String(x.dataset.kind === kind)); void refresh(); });
    return b;
  };
  chips.append(chip('Όλα', ''), ...kinds.map((k) => chip(k, k)));
  const row = (i) => {
    const a = el('a', { href: i.href }, el('span', { className: 'b-li-t' }, el('b', { textContent: i.name }), el('span', { textContent: `${i.kind} · ${i.note}` })));
    if (i.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  };
  let details = [], loading = false, partial = false;
  let missing = [];
  const retry = el('button', { type:'button', className:'b-btn ghost', textContent:'Δοκίμασε ξανά' });
  retry.addEventListener('click',async()=>{
    if(loading)return;
    requested=null;
    await refresh(shown,true);
  });
  const more = el('button', { type:'button', className:'b-btn', textContent:'Περισσότερα αποτελέσματα' });

  // Put the requested title before a description that happens to contain it.
  function prioritizeTitle(hits, needle) {
    if (!needle) return hits;
    const exact = hits.findIndex(item => fold(item.name) === needle);
    if (exact > 0) hits.unshift(...hits.splice(exact, 1));
    return hits;
  }

  function paint(limit=20) {
    shown=limit;
    const needle = fold(input.value.trim());
    const matches = hubMatches(items,details,kind,input.value);
    const unique = new Map();
    for (const item of matches) {
      if (!unique.has(item.href)) unique.set(item.href,item);
    }
    const hits = prioritizeTitle([...unique.values()],needle);
    const visible = loadDetails ? hits.slice(0,limit) : hits;
    list.replaceChildren(...visible.map(row));
    if (visible.length < hits.length) root.append(more);
    else more.remove();
    more.onclick = () => {
      paint(limit+20);
      list.children[limit]?.focus();
    };
    const status = hits.length ? `${hits.length} ${hits.length===1?'αποτέλεσμα':'αποτελέσματα'}` : emptyText;
    const incomplete = (needle || kind) && partial && (!kind || !missing.length || missing.includes(kind));
    const retryFocused = document.activeElement===retry;
    if(incomplete){
      const what=kind || missing.join(', ');
      const warning=what ? 'Δεν φορτώθηκε όλο το υλικό για «'+what+'».' : 'Δεν φορτώθηκε όλο το υλικό.';
      count.textContent=loading?'Νέα αναζήτηση στο υλικό…':(hits.length?status+'. ':'')+warning;
      retry.setAttribute('aria-disabled',String(loading));
      if(!retry.isConnected)count.after(retry);
    }else{
      count.textContent=(needle || kind) && loading ? 'Αναζήτηση στο υλικό…' : status;
      retry.remove();
      if(retryFocused)(list.firstElementChild||input).focus();
    }
  }
  let requested=null;
  async function refresh(limit=20,retrying=false) {
    const search=!!input.value.trim();
    if(!loadDetails){paint(limit);return}
    const scope=kind+'|'+search;
    if(requested?.scope===scope){paint(limit);return}
    const request={scope};
    requested=request;
    loading=!!(search||kind);
    paint(limit);
    if(!loading)return;
    try {
      const result=await loadDetails(kind,search,retrying);
      if(requested!==request)return;
      details=result.items;
      partial=result.partial;
      missing=result.missing||[];
    } catch {
      if(requested===request){partial=true;missing=[]}
    } finally {
      if(requested===request){loading=false;paint(shown)}
    }
  }
  const visit=hubVisit(kinds);
  const searchBottom=()=>input.parentElement.getBoundingClientRect().bottom+6;
  const controller=new AbortController();
  const stop=()=>controller.abort();
  let selected=null;
  function reset(){
    stop();
    requested=null;loading=false;
    kind='';
    input.value='';
    selected=null;
    for(const x of chips.children)x.setAttribute('aria-pressed',String(x.dataset.kind===''));
    paint();
  }
  protectAttemptView(reset);
  function remember(){
    const edge=searchBottom();
    const anchor=selected?.isConnected?selected:[...list.children].find(a=>a.getBoundingClientRect().bottom>edge);
    visit.save({query:input.value,kind,limit:shown,y:scrollY,href:anchor?.href||'',top:anchor?.getBoundingClientRect().top||0});
  }
  list.addEventListener('click',e=>{selected=e.target.closest('a')});
  addEventListener('pagehide',()=>{remember();stop()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
  input.addEventListener('input',()=>{
    stop();
    selected=null;
    const edge=searchBottom();
    const first=count.getBoundingClientRect().top;
    if(first<edge)scrollBy({top:first-edge,behavior:'instant'});
    void refresh();
  });
  if(visit.saved){
    const {saved,back}=visit;
    for(const type of ['pointerdown','wheel','touchstart','keydown']){
      addEventListener(type,stop,{capture:true,passive:true,signal:controller.signal});
    }
    input.value=saved.query;
    kind=saved.kind;
    for(const x of chips.children)x.setAttribute('aria-pressed',String(x.dataset.kind===kind));
    void refresh(saved.limit).then(()=>restoreRow(list,saved,back,controller.signal,searchBottom));
  }else paint();
}
