// Home: the one thing the student should do now, chosen from what they have been doing on this device.
// Order: an exam close at hand, then cards waiting for review, then answers that keep going wrong, then the
// lesson where they stopped (or the first ΣΑΕΚ lesson for a new student). Pure: the page passes the data in.
export const EXAM_SOON_DAYS = 14;
const EXAM_HREF = { 'saek': 'exam-sim.html?type=saek', 'eoppep-theory': 'exam-sim.html', 'eoppep-practical': 'exam-sim.html?type=practical' };

/**
 * @param {{exam?:{type:string,label:string,days:number}|null, rec?:{source:string,label:string,href:string}|null,
 *          resume:{kind:string,title:string,href:string}}} s
 * @returns {{kind:string,title:string,href:string,button:string,reason:string}}
 */
export function chooseFocus(s) {
  const { exam, rec, resume } = s;
  if (exam && exam.days >= 1 && exam.days <= EXAM_SOON_DAYS && EXAM_HREF[exam.type])
    return { kind: exam.days === 1 ? 'Η εξέταση είναι αύριο' : `Η εξέταση είναι σε ${exam.days} ημέρες`, title: exam.label, href: EXAM_HREF[exam.type], button: 'Τεστ', reason: 'exam' };
  if (rec && (rec.source === 'due-review' || rec.source === 'historical-errors') && rec.href)
    return { kind: rec.source === 'due-review' ? 'Επανάληψη ΕΟΠΠΕΠ' : 'Ερωτήσεις που ξαναπέφτεις', title: rec.label, href: rec.href, button: 'Συνέχεια', reason: rec.source };
  return { ...resume, button: 'Συνέχεια', reason: 'resume' };
}

// Only known study routes can become the main action. Never trust a stored URL.
export function otherStudyRoute(item) {
  if (item?.kind === 'seminar' && ['bls','pbls','ils','phtls','als'].includes(item.course)) {
    const section = item.mode === 'practice' ? 'practice' : 'study';
    return {title:'Σεμινάριο ' + item.course.toUpperCase(), href:'seminar-prep.html?section=' + section + '#' + item.course};
  }
  if (item?.kind !== 'eoppep') return null;
  if (item.mode === 'catalog') return {title:'ΕΟΠΠΕΠ · Θεωρία', href:'theory.html?section=study&view=catalog'};
  if (item.mode === 'exam' && ['A','B','all'].includes(item.group)) {
    const group = item.group === 'all' ? '' : ' · Ομάδα ' + (item.group === 'A' ? 'Α' : 'Β');
    return {title:'ΕΟΠΠΕΠ · Εξάσκηση' + group, href:'theory.html?section=practice&mode=exam&resume=1&group=' + item.group};
  }
  if (item.mode !== 'reader' || typeof item.question !== 'string') return null;
  const match = /^EOP-([AB])-(\d{3})$/.exec(item.question);
  if (!match || +match[2] < 1 || +match[2] > (match[1] === 'A' ? 105 : 209)) return null;
  const group = match[1] === 'A' ? 'Α' : 'Β';
  return {title:'ΕΟΠΠΕΠ · Ομάδα ' + group + ' · Ερώτηση ' + Number(match[2]), href:'theory.html?section=study&question=' + item.question};
}

// Resolve the same validated study destination on Home, Study and You.
// No grade or completion is inferred from a bookmark.
export function studyDestination(courses, get) {
  function read(key) { try { return get(key); } catch { return null; } }
  let saved;
  try { saved = JSON.parse(read('ekab.study.resume.v1')); } catch { /* try older progress */ }
  const route = otherStudyRoute(saved);
  if (route) return route;
  const chapter = (course, n, title) => ({
    course, chapter: n,
    title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 90) : `Μάθημα ${Number(course.id)} · Κεφάλαιο ${n}`,
    href: `saek-course-${course.id}.html#lesson-${n}`
  });
  const valid = (id, value, title) => {
    const code = Number.isInteger(id) ? String(id).padStart(2, '0') : id;
    const course = courses.find(c => c.id === code);
    if (!course || !['string','number'].includes(typeof value) || !/^\d+$/.test(String(value))) return null;
    const n = Number(value);
    return n >= 1 && n <= course.chapters ? chapter(course, n, title) : null;
  };
  if (saved?.kind === 'saek') {
    const current = valid(saved.course, saved.chapter, saved.title);
    if (current) return current;
  }
  const last = /^(\d{2}):(\d+)$/.exec(read('ekab.beta.last') || '');
  const legacy = last && valid(last[1], last[2]);
  if (legacy) return legacy;

  // A sync or an older device may have chapter flags without a last-opened entry.
  let started = false, next = null;
  for (const course of courses) {
    let firstUnread = 0, anyRead = false;
    for (let i = 1; i <= course.chapters; i++) {
      if (read(`ekab.saek.read.v1.${course.id}.${i}`) === '1') anyRead = true;
      else if (!firstUnread) firstUnread = i;
    }
    if (anyRead && firstUnread) return chapter(course, firstUnread);
    if (anyRead) started = true;
    else if (!next) next = course;
  }
  if (!started) return null;
  return next ? chapter(next, 1) : {title:'ΣΑΕΚ · Επανάληψη μαθημάτων', href:'saek.html'};
}
