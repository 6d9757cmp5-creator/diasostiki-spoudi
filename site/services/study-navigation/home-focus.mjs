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
