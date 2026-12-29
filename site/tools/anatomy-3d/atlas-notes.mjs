import {atlasCode, atlasReview, atlasPage} from '../../services/report/atlas-points.mjs?v=3';

const modes = new Map([['find','Εντοπισμός'], ['name','Αναγνώριση']]);

export function atlasExercise(id, mode) {
  const part = atlasReview(id);
  if (!modes.has(mode) || !part || !id || atlasCode(part.key) !== id) return;
  const label = 'Ανατομία 3D · ' + modes.get(mode);
  return {
    course:'global', lesson:id + '-' + mode, para:1, subject:'εκφώνησης',
    chapter:'Ανατομία 3D · ' + id + ' · ' + modes.get(mode), displayLabel:label
  };
}

export function atlasNote(note) {
  if (note.section !== 'general' || note.href) return [];
  const match = /Ανατομία 3D · (A-[a-z0-9-]+) · (Εντοπισμός|Αναγνώριση)$/.exec(note.title);
  if (!match) return [];
  const id = match[1], mode = match[2] === modes.get('find') ? 'find' : 'name';
  const info = atlasExercise(id,mode);
  return info ? [{...note, title:note.title.replace(info.chapter, info.displayLabel),
    href:atlasPage + '?review=' + id + '&practice=' + mode}] : [];
}
