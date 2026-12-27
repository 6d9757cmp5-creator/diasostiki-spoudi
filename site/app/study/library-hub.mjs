/**
 * R4-08: one «Βιβλιοθήκη» — search and filters over the material pages. Nothing is removed from where it lives today;
 * this page only gathers the doors.
 */
const KINDS = ['PDF', 'Εικόνες', 'Βίντεο', 'Βιβλιογραφία', 'Εγχειρίδιο'];
const ITEMS = [
  { kind: 'Βίντεο', name: 'Βίντεο μαθημάτων', note: 'Εισαγωγή και ένα βίντεο ανά κεφάλαιο', href: 'saek-videos.html' },
  { kind: 'Εικόνες', name: 'Εικόνες κεφαλαίων', note: 'Οι εικόνες των κεφαλαίων της ύλης', href: 'saek-images.html' },
  { kind: 'Εγχειρίδιο', name: 'Εγχειρίδιο ανά μάθημα', note: 'Η σελίδα κάθε μαθήματος στο επίσημο εγχειρίδιο', href: 'study_map.html' },
  { kind: 'PDF', name: 'Τα PDF μου', note: 'Η προσωπική σου βιβλιοθήκη, αποθηκευμένη στη συσκευή', href: 'pdf-library.html' },
  { kind: 'PDF', name: 'Οδηγός Κατάρτισης', note: 'Επίσημο PDF του ΕΚΑΒ (2024), ανοίγει σε νέα καρτέλα', href: 'https://www.ekab.gr/files/2024/10/%CE%9F%CE%B4%CE%B7%CE%B3%CF%8C%CF%82_%CE%9A%CE%B1%CF%84%CE%AC%CF%81%CF%84%CE%B9%CF%83%CE%B7%CF%82_%CE%94%CE%B9%CE%B1%CF%83%CF%8E%CF%83%CF%84%CE%B7%CF%82-%CE%A0%CE%BB%CE%AE%CF%81%CF%89%CE%BC%CE%B1_%CE%91%CF%83%CE%B8%CE%B5%CE%BD%CE%BF%CF%86%CF%8C%CF%81%CE%BF%CF%85-%CE%A4%CE%B5%CE%BB%CE%B9%CE%BA%CF%8C%CF%82-7.10.2024.pdf', external: true },
  { kind: 'Βιβλιογραφία', name: 'Βιβλιογραφία διασώστη', note: 'Επίσημες πηγές και συγγράμματα', href: 'mentor-library.html' },
];
import { mountHub } from '../ui/hub-list.mjs?v=9';
import { pdfPages, handbookPages } from './pdf-pages.mjs?v=2';

function fetchIndex(path) {
  return fetch(path, {signal:globalThis.AbortSignal?.timeout?.(15000)});
}

async function publicPdfs() {
  const response = await fetchIndex('./content/library/pdf-terms.json');
  if (!response.ok) throw Error('PDF index unavailable');
  return pdfPages(await response.json());
}

async function images() {
  const response=await fetchIndex('./content/saek/image-review-2026.json');
  if (!response.ok) throw Error('Image index unavailable');
  const {courses,assets}=await response.json();
  return courses.flatMap(c=>c.chapters.flatMap((chapter,index)=>chapter.images.map(id=>{
    const a=assets[id];
    const params=new URLSearchParams({course:c.course,chapter:index+1,asset:id});
    return {kind:'Εικόνες',name:a.title,caption:a.caption,note:`${c.title} · Κεφάλαιο ${index+1}`,
      href:'saek-images.html#'+params};
  })));
}
async function videos() {
  await import('../exams/saek-videos.js');
  return Object.entries(window.EKAB_COURSE_VIDEO_SERIES).flatMap(([course,c])=>
    c.parts.filter(p=>p.url?.startsWith('https://')).map(p=>({
      kind:'Βίντεο',name:p.title,note:c.title+(p.chapter ? ' · Κεφάλαιο '+p.chapter : ''),
      href:'saek-videos.html#'+new URLSearchParams({course,chapter:p.chapter})
    })));
}
async function handbook() {
  const response=await fetchIndex('./study_map.html');
  if (!response.ok) throw Error('Handbook index unavailable');
  const doc=new DOMParser().parseFromString(await response.text(),'text/html');
  const rows=[...doc.querySelectorAll('.map-list li')];
  if (!rows.length) throw Error('Handbook entries unavailable');
  return rows.map(row=>{
    const url=new URL(row.querySelector('.map-page').getAttribute('href'));
    if(url.origin!=='https://gsvetlly.minedu.gov.gr'||!/^#page=\d+$/.test(url.hash)) throw Error('Unexpected handbook link');
    return {kind:'Εγχειρίδιο',name:row.querySelector('.map-course').textContent.trim(),
      note:'PDF · Σελίδα '+url.hash.slice(6)+' · Νέα καρτέλα',href:url.href,external:true};
  });
}
async function handbookText(chapters) {
  const response=await fetchIndex('./content/library/handbook-terms.json');
  if (!response.ok) throw Error('Handbook search unavailable');
  return handbookPages(await response.json(),await chapters);
}

async function bibliography() {
  const {assertPublicCatalog,catalogTerms}=await import('../../mentor/library/catalog-search.mjs?v=2');
  const response=await fetchIndex('./mentor/library/source-index.json');
  if (!response.ok) throw Error('Source index unavailable');
  return assertPublicCatalog(await response.json()).filter(s=>s.learning_tracks.includes('paramedic'))
    .map(s=>({kind:'Βιβλιογραφία',name:s.title,caption:catalogTerms(s),
      note:s.publisher+' · Αναφορά χωρίς κλινική επαλήθευση · Νέα καρτέλα',href:s.source_url,external:true}));
}
// Keep successful sources when a different index is temporarily unavailable.
export function libraryLoader(sources = {images,videos,handbook,bibliography,publicPdfs,handbookText}) {
  const cached = new Map();
  const failedSources = new Set();
  const kinds = {images:'Εικόνες', videos:'Βίντεο', handbook:'Εγχειρίδιο',
    bibliography:'Βιβλιογραφία', publicPdfs:'PDF', handbookText:'Εγχειρίδιο'};
  const names = Object.keys(kinds);
  function load(name) {
    if (!cached.has(name)) {
      const job = Promise.resolve().then(() => name==='handbookText'
        ? sources.handbookText(load('handbook')) : sources[name]());
      cached.set(name,job);
      job.catch(() => failedSources.add(name));
    }
    return cached.get(name);
  }
  return async (kind='',search=true,retry=false) => {
    if(retry){
      for(const name of failedSources)cached.delete(name);
      failedSources.clear();
    }
    // Page-level PDF hits appear only in text searches. The handbook also
    // provides references, so a bibliography search needs its text index.
    const wanted=names.filter(name=>{
      if(name==='handbookText')return search&&(!kind||kind==='Εγχειρίδιο'||kind==='Βιβλιογραφία');
      if(name==='publicPdfs'&&!search)return false;
      return !kind||kind===kinds[name];
    });
    const results=await Promise.allSettled(wanted.map(load));
    const failed=wanted.filter((name,i)=>results[i].status==='rejected');
    const missing=[...new Set(failed.flatMap(name=>name==='handbookText'
      ? [kind||'Εγχειρίδιο',kind||'Βιβλιογραφία'] : [kinds[name]]))];
    return {items:results.flatMap(r=>r.value||[]),partial:missing.length>0,missing};
  };
}

export function libraryHub() {
  mountHub(document.getElementById('hubRoot'), { label: 'Αναζήτηση στη βιβλιοθήκη', placeholder: 'π.χ. ανατομία, εγχειρίδιο', kinds: KINDS, items: ITEMS, loadDetails:libraryLoader(), emptyText: 'Δεν βρέθηκε υλικό. Δοκίμασε άλλη λέξη ή διάλεξε «Όλα».' });
}
