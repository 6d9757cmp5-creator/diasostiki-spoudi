import {atlasNote} from '../../tools/anatomy-3d/atlas-notes.mjs?v=1';
import { trainingLocation } from '../../services/report/training-points.mjs';
import { skillLocation } from '../../services/report/skill-points.mjs';
import { caseNoteLocation } from '../../services/report/case-points.mjs?v=10';
import { fixedLocation } from '../../services/report/fixed-points.mjs?v=17';
import { lawLocation } from '../../services/report/law-points.mjs';
import { topicHref } from '../../services/report/urgent-points.mjs';
import { pharmaHref } from '../../services/report/question-links.mjs?v=7';
import { seminarTarget } from '../../services/report/seminar-points.mjs';
import { seminarPassage } from '../study/seminar-passage.mjs?v=1';
import { isGlobalPoint, isGlobalPassage } from '../../services/report/global-points.mjs';
/** R4-16: «Τα δικά μου» in «Εσύ» lists the user's notes on lesson paragraphs, each with a link back to its paragraph. */
import { rememberReturn, watchNoteScope, noteScope } from '../study/note-return.mjs?v=1';
import { readNotes, NOTES_KEY } from '../../services/notes/notes-store.js';

// R4-67: keeps the three «Εσύ» tabs in view on the long page.
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../styles/sticky-search-topics.css?v=2', import.meta.url).href }));
// Only stored notes and SOS belong here. Practice drafts stay in the question reader.
function examNotes() {
  const rows = [];
  let saved;
  try { saved = JSON.parse(localStorage.getItem('ekab-eoppep-official-v15') || '{}'); }
  catch { return rows; }
  for (const [id, item] of Object.entries(saved || {})) {
    if (!/^EOP-[AB]-[0-9]{3}$/.test(id) || !item) continue;
    for (const [field, context] of [['readerNotes', 'Σημειώσεις και απορίες'], ['sosNotes', 'Τα SOS μου']]) {
      const body = item[field];
      if (typeof body !== 'string' || !body.trim()) continue;
      const group = id[4] === 'A' ? 'Α' : 'Β';
      rows.push({ id:field, title: `ΕΟΠΠΕΠ · Ομάδα ${group} · Ερώτηση ${Number(id.slice(6))}`, context, body, href: 'theory.html?question=' + id });
    }
  }
  return rows;
}
// Keep the synced note schema readable on older clients. Resolve only known
// public codes here, never a URL supplied in the text of a personal note.
function seminarNote(note) {
  if (note.section !== 'seminar') return [];
  const point = /Σεμινάριο · (S1-[a-z]+-[MWCP][0-9]{2}) · /.exec(note.title)?.[1];
  const writtenPrompt = note.title.includes('Εκφώνηση · Σεμινάριο · ');
  const target = (!writtenPrompt && seminarPassage(point)) || seminarTarget(point);
  return target && note.href === 'seminar-prep.html#' + target.course ? [{...note, href:target.href}] : [];
}
function skillNote(note) {
  if (note.section !== 'general' || note.href) return [];
  const id = /Δεξιότητες · (L-[a-z0-9-]+) · /.exec(note.title)?.[1];
  const point = skillLocation(id) || trainingLocation(id);
  return point ? [{...note, title:note.title.replace('Δεξιότητες · ' + point.id + ' · ',''), href:point.href}] : [];
}
function lawNote(note) {
  if (note.section !== 'general' || note.href) return [];
  const point = lawLocation(/Νομοθεσία · (L-law-[0-9]+-[slt]) · /.exec(note.title)?.[1]);
  return point ? [{...note, href:point.href}] : [];
}
function safetyNote(note) {
  if (note.section !== 'general' || note.href) return [];
  const id = /Επισημάνσεις ασφάλειας · (L-safe-[a-z0-9]+) · /.exec(note.title)?.[1];
  const point = fixedLocation(id);
  return point?.safety ? [{...note, href:point.href}] : [];
}
function fixedNote(note, page) {
  if (note.section !== 'general' || note.href) return [];
  if (page === 'farmaka.html') {
    const href = pharmaHref(/Φάρμακα · ((?:P-|L-ph-)[a-z0-9-]+) · /.exec(note.title)?.[1]);
    if (href) return [{...note, href}];
  }
  if (page === 'cases.html') {
    const target = caseNoteLocation(note.title);
    return target ? [{...note, href:target.href}] : [];
  }
  const point = fixedLocation(/(?:Επείγοντα|Φάρμακα|Πρακτική ΕΟΠΠΕΠ|ΗΚΓ|Πλάνο μελέτης|Χρήσιμα τηλέφωνα) · (L-(?:cq|ph|pe|ps|ecg|strip|qrs|plan|rate|tel)-[a-z0-9-]+) · /.exec(note.title)?.[1]);
  return point?.page === page ? [{...note, href:point.href}] : [];
}
function urgentNote(note) {
  if (note.section !== 'general' || note.href) return [];
  const href = topicHref(/Επείγοντα · (L-t-[a-z]+) · /.exec(note.title)?.[1]);
  return href ? [{...note, href}] : fixedNote(note, 'protocols.html');
}
function internationalNote(note) {
  if (note.section !== 'general' || note.href) return [];
  const point = /Διεθνές πρότυπο · (G-[A-Z0-9-]{1,16}) · /.exec(note.title)?.[1];
  const detail = fixedLocation(point);
  if (detail?.international) return [{...note, href:detail.href}];
  if (!isGlobalPoint(point, 'global-standard.html')) return [];
  if (!isGlobalPassage(point)) return [{...note, href:'global-standard.html?review=' + point}];
  const lesson = /^G-((?:L[1-5]|SP)-[0-9]{2})-/.exec(point)?.[1];
  let href = 'global-standard.html?view=exam';
  if (lesson) href = 'global-standard.html#' + lesson;
  return [{...note, href}];
}
let exerciseLinks;
let loadingLinks;
function restoreExerciseLinks(notes) {
  const detached = notes.filter(n => n.section === 'eoppep' && !n.href);
  if (!detached.length) return;
  if (exerciseLinks) {
    for (const n of detached) n.href = exerciseLinks.get(n.id) || '';
  } else if (!loadingLinks) {
    // The map contains only public bank identifiers. Re-read the current
    // account after loading it rather than retaining any personal text.
    loadingLinks = import('../study/supplementary-notes.mjs?v=4')
      .then(module => module.allExerciseLinks())
      .then(links => { exerciseLinks = links; renderNotes(); })
      .catch(() => { loadingLinks = null; });
  }
}
const host = document.getElementById('youNotes');
function renderNotes() {
  const scope = noteScope();
  const list = host.querySelector('[data-notes-list]');
  list.replaceChildren();
  let notes = {};
  try { notes = readNotes(); } catch { notes = {}; }
  const saved = Object.entries(notes).map(([id,note]) => ({...note,id}));
  restoreExerciseLinks(saved);
  const rows = saved.filter((n) => n.section === 'saek' && n.href).sort((a, b) => b.updatedAt - a.updatedAt);
  const exam = saved.filter(n => n.section === 'eoppep' && n.href).sort((a, b) => b.updatedAt - a.updatedAt);
  exam.push(...examNotes());
  const seminars = saved.flatMap(seminarNote).sort((a,b) => b.updatedAt - a.updatedAt);
  const law = saved.flatMap(lawNote).sort((a,b) => b.updatedAt - a.updatedAt);
  const practical = saved.flatMap(note => fixedNote(note,'practical_exam.html')).sort((a,b) => b.updatedAt - a.updatedAt);
  const cases = saved.flatMap(note => fixedNote(note,'cases.html')).sort((a,b) => b.updatedAt - a.updatedAt);
  const skills = saved.flatMap(skillNote).sort((a,b) => b.updatedAt - a.updatedAt);
  const plan = saved.flatMap(note => fixedNote(note,'study-plan.html')).sort((a,b) => b.updatedAt - a.updatedAt);
  const ecg = saved.flatMap(note => fixedNote(note,'mentor-ecg.html')).sort((a,b) => b.updatedAt - a.updatedAt);
  const medicines = saved.flatMap(note => fixedNote(note,'farmaka.html')).sort((a,b) => b.updatedAt - a.updatedAt);
  const anatomy = saved.flatMap(note => atlasNote(note)).sort((a,b) => b.updatedAt - a.updatedAt);
  const warnings = saved.flatMap(safetyNote).sort((a,b) => b.updatedAt - a.updatedAt);
  const directory = saved.flatMap(note => fixedNote(note,'contacts.html')).sort((a,b) => b.updatedAt - a.updatedAt);
  const urgent = saved.flatMap(urgentNote).sort((a,b) => b.updatedAt - a.updatedAt);
  const international = saved.flatMap(internationalNote).sort((a,b) => b.updatedAt - a.updatedAt);
  host.hidden = false;
  if (![rows, exam, seminars, law, medicines, practical, cases, ecg, plan, skills, directory, anatomy, warnings, urgent, international].some(group => group.length)) {
    list.append(Object.assign(document.createElement('p'), { className: 'b-you-empty', textContent: 'Στο ΣΑΕΚ πάτησε «Σημείωση» για να γράψεις ή να επισημάνεις μια παράγραφο. Εδώ θα βρεις και τις σημειώσεις σου από τις ερωτήσεις ΕΟΠΠΕΠ.' }));
  }
  function renderGroup(title, entries) {
    if (!entries.length) return;
    list.append(Object.assign(document.createElement('h4'), {textContent: title + ' (' + entries.length + ')'}));
    let offset = 0;
    const more = Object.assign(document.createElement('button'), {type:'button', className:'b-sub-later b-notes-more', textContent:'Περισσότερα · ' + title});
    const addPage = () => {
      const page = entries.slice(offset, offset + 10);
      let first;
      for (const n of page) {
        const a = document.createElement('a');
        a.className = 'b-you-note'; a.href = n.href;
        a.addEventListener('click', event => {
          if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          if (scope === noteScope()) rememberReturn(n.id,n.href);
        });
        for (const [tag, value] of [['strong', n.title], ['small', n.context], ['span', n.body.length > 160 ? n.body.slice(0, 160) + '…' : n.body]]) {
          if (value) a.append(Object.assign(document.createElement(tag), {textContent: value}));
        }
        more.before(a);
        first ||= a;
      }
      if (offset) first?.focus();
      offset += page.length;
      if (offset >= entries.length) more.remove();
    };
    list.append(more);
    more.addEventListener('click', addPage);
    addPage();
  }
  renderGroup('ΣΑΕΚ', rows);
  renderGroup('ΕΟΠΠΕΠ', exam);
  renderGroup('Διεθνές πρότυπο', international);
  renderGroup('Σεμινάρια', seminars);
  renderGroup('Ανατομία 3D', anatomy);
  renderGroup('Επείγοντα', urgent);
  renderGroup('Νομοθεσία', law);
  renderGroup('Φάρμακα', medicines);
  renderGroup('Πρακτική ΕΟΠΠΕΠ', practical);
  renderGroup('Περιστατικά', cases);
  renderGroup('ΗΚΓ', ecg);
  renderGroup('Πλάνο μελέτης', plan);
  renderGroup('Δεξιότητες', skills);
  renderGroup('Χρήσιμα τηλέφωνα', directory);
  renderGroup('Επισημάνσεις ασφάλειας', warnings);
}

if (host) {
  renderNotes();
  watchNoteScope(renderNotes);
  window.addEventListener('pageshow', event => { if (event.persisted) renderNotes(); });
  window.addEventListener('ekab:cloud-applied', renderNotes);
  window.addEventListener('storage', event => {
    if (!event.key || event.key === NOTES_KEY || event.key === 'ekab-eoppep-official-v15') renderNotes();
  });
}
