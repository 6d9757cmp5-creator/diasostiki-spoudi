// Only published chapter, question and explanation positions. The same
// passages are available for reading without attempting the self-check.
const chapters = [14,13,10,10,14,10,11,11,11,17,11,12,11,14,13,13,13,13,13,13];
const count = (course,lesson) => course === '10' && lesson === 7 ? 3 : 2;
export function reasonLocation(id) {
  if (typeof id !== 'string') return;
  const match = /^L-why-(0[1-9]|1\d|20)-([1-9]\d?)-([1-6])-([1-3])$/.exec(id);
  if (!match) return;
  const [,course,chapter,question,position] = match;
  const lesson = Number(chapter);
  if (lesson > chapters[Number(course)-1] || Number(position) > count(course,lesson)) return;
  const page = 'saek-course-' + course + '.html';
  const para = 'reason-' + question + '-' + position;
  const href = page + '?review=' + para + '#lesson-' + lesson;
  return {id, page, href, para, lesson, reason:true, label:'Ερώτηση ' + question + ' · Εξήγηση ' + position};
}
// These positions belong to the public exam bank. They are never derived
// from shuffled options, the student's answer or an attempt identifier.
export function examLocation(id) {
  if (typeof id !== 'string') return;
  const match = /^L-sx-(0[1-9]|1\d|20)-([1-9]\d?)-([a1-4])$/.exec(id);
  if (!match) return;
  const [,course,chapter,part] = match;
  const lesson = Number(chapter);
  if (lesson > chapters[Number(course)-1]) return;
  const page = 'saek-course-' + course + '.html';
  const slot = part === 'a' ? 'answer' : 'exam-' + part;
  const href = page + '?review=exam-' + part + '#lesson-' + lesson;
  const label = part === 'a' ? 'Ενδεικτική απάντηση' : 'Εξήγηση ' + part;
  return {id, course, lesson, page, href, slot, label, reason:true, exam:true};
}

export function* examPoints() {
  for (const [index,total] of chapters.entries()) {
    const course = String(index+1).padStart(2,'0');
    for (let lesson=1;lesson<=total;lesson++) {
      for (const part of ['a',1,2,3,4]) yield 'L-sx-' + [course,lesson,part].join('-');
    }
  }
}

export function* reasonPoints() {
  for (const [index,total] of chapters.entries()) {
    const course = String(index+1).padStart(2,'0');
    for (let lesson=1;lesson<=total;lesson++) {
      for (let q=1;q<=6;q++) {
        for (let n=1;n<=count(course,lesson);n++) yield 'L-why-' + [course,lesson,q,n].join('-');
      }
    }
  }
}
