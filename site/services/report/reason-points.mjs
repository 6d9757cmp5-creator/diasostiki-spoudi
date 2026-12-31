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

// Each listed chapter has a reviewed alternative for all six self-checks.
const hasCheckVariants = (course,lesson) => ['01','02','03','04','05','06','07','08','09','11','13'].includes(course) || (course === '10' && lesson === 7);

// Distinguish published wording, never a student's choice or attempt.
// The original bank prompt keeps its existing question ID and receipt.
export function wordingLocation(id) {
  if (typeof id !== 'string') return;
  const match = /^L-word-(0[1-9]|1\d|20)-([1-9]\d?)-(b|c[1-6])$/.exec(id);
  if (!match) return;
  const [,course,chapter,part] = match;
  const lesson = Number(chapter);
  if (lesson > chapters[Number(course)-1] || (part !== 'b' && !hasCheckVariants(course,lesson))) return;
  const page = 'saek-course-' + course + '.html';
  const slot = part === 'b' ? 'retry' : 'check-' + part[1] + '-retry';
  const href = page + '?review=word-' + part + '#lesson-' + lesson;
  const subject = part === 'b' ? 'Αξιολόγηση' : 'Αυτοέλεγχος ' + part[1];
  const label = 'ΣΑΕΚ ' + course + '/' + lesson + ' · ' + subject + ' · Άλλη διατύπωση';
  return {id, course, lesson, page, href, slot, label, wording:true};
}

export function alternateWording(id) {
  if (typeof id !== 'string') return;
  const match = /^saek-(\d{2}-\d{1,2})(?:-check-([1-6]))?$/.exec(id);
  if (match) return wordingLocation('L-word-' + match[1] + '-' + (match[2] ? 'c' + match[2] : 'b'));
}

export function* wordingPoints() {
  for (const [index,total] of chapters.entries()) {
    const course = String(index+1).padStart(2,'0');
    for (let lesson=1;lesson<=total;lesson++) yield 'L-word-' + course + '-' + lesson + '-b';
  }
  for (const [index,total] of chapters.entries()) {
    const course = String(index+1).padStart(2,'0');
    for (let lesson=1;lesson<=total;lesson++) {
      if (!hasCheckVariants(course,lesson)) continue;
      for (let i=1;i<=6;i++) yield 'L-word-' + course + '-' + lesson + '-c' + i;
    }
  }
}

// Chapters use stable report numbers, independently of the order of notes.
// Treat the receipt as untrusted. Never navigate to an address from storage.
export function materialHref(receipt) {
  if (typeof receipt !== 'string') return;
  const match = /^(0[1-9]|1\d|20)\/([1-9]\d?)\/([1-9]\d{0,2})$/.exec(receipt);
  if (!match) return;
  const [,course,chapter,position] = match;
  const slot = Number(position);
  if (Number(chapter) > chapters[Number(course)-1]) return;
  // 89, 107–110 and 180 are not published slots.
  if (slot === 89 || (slot >= 107 && slot <= 110) || slot === 180 || slot > 200) return;
  return 'saek-course-' + course + '.html?review=material-' + position + '#lesson-' + chapter;
}
