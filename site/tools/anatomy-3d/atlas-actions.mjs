import {noteButton} from '../../app/study/lesson-report.js?v=34';
import {notedParagraphs} from '../../app/study/lesson-notes.mjs?v=13';
import {watchNoteScope} from '../../app/study/note-return.mjs?v=3';
import {atlasExercise} from './atlas-notes.mjs?v=1';

const active = new Map();
watchNoteScope(() => {
  for (const reset of [...active.values()]) reset();
});

export function attachExercise(prompt, report, id, mode) {
  const info = atlasExercise(id,mode);
  if (!info || !prompt.isConnected || active.has(prompt)) return;
  const controller = new AbortController();
  const {signal} = controller;
  const unavailable = () => { n.textContent = 'Η σημείωση δεν άνοιξε'; };
  const {n,paint} = noteButton(prompt,info,unavailable,report,{signal});
  report.before(n);
  const panel = prompt.parentElement;
  const observer = new MutationObserver(() => {
    if (!prompt.isConnected || !report.isConnected || panel.hidden || prompt.dataset.practice !== mode) dispose();
  });
  function dispose() {
    observer.disconnect();
    controller.abort();
    active.delete(prompt);
    n.remove();
  }
  active.set(prompt, () => {
    dispose();
    if (prompt.isConnected && !panel.hidden) attachExercise(prompt,report,id,mode);
  });
  observer.observe(panel,{childList:true,attributes:true,attributeFilter:['hidden']});
  observer.observe(prompt,{attributes:true,attributeFilter:['data-practice']});
  prompt.ownerDocument.defaultView.addEventListener('pagehide', e => {
    if (!e.persisted) dispose();
  },{once:true,signal});
  notedParagraphs('global',info.lesson,[prompt.textContent]).then(rows => {
    const saved = rows.get(1);
    if (!signal.aborted && saved) paint(true,saved.marked,saved.phrase);
  }).catch(unavailable);
}
