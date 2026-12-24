/**
 * R4-15 «Πεντάλεπτο της ημέρας»: five short questions from read chapters and past mistakes,
 * starting with the ones that are about to be forgotten. Pure functions: no storage, no network.
 * «About to be forgotten» = last answered wrong, or not asked for the longest time (never asked comes first).
 */
export const HISTORY_KEY = 'ekab.pentalepto.v1';
export const COUNT = 5;
export const CONTEXT_KEY = 'ekab.gs.context.v1';
export const LIVE_KEY = 'ekab.pentalepto.live.v1';
/** A wrong answer comes back «after a few days» (R4-14), not on the same day. */
export const RETRY_AFTER_DAYS = 2;
const READ = /^ekab\.saek\.read\.v1\.(0[1-9]|1[0-9]|20)\.([1-9]|[1-9]\d)$/;

/** Ids like «saek-03-7» of every chapter marked as read, from the pairs of [key, value] in storage. */
export function readChapterIds(entries) {
  const out = new Set();
  for (const [key, value] of entries) {
    const m = READ.exec(String(key));
    if (m && value === '1') out.add(`saek-${m[1]}-${Number(m[2])}`);
  }
  return out;
}

// Ignore malformed and other-account dates, including those from a future clock.
export function readingDates(entries, context, now = Date.now()) {
  const dates = new Map();
  for (const [key, value] of entries) {
    const m = /^ekab\.review\.readAt\.v1\.(0[1-9]|1[0-9]|20)\.([1-9]\d?)$/.exec(key);
    if (!m) continue;
    try {
      const row = JSON.parse(value);
      if (row?.context === context && Number.isSafeInteger(row.at) && row.at > 0 && row.at <= now) {
        dates.set('saek-' + m[1] + '-' + m[2], row.at);
      }
    } catch { /* A bad date cannot hide a chapter. */ }
  }
  return dates;
}

/**
 * Up to `count` questions. history[id] = {at: ms, ok: boolean}.
 * Order: wrong last time (at least RETRY_AFTER_DAYS ago; a fresher wrong answer waits) → never asked (undated first, then oldest reading) → asked longest ago. Ties keep the book order, so the result is stable.
 */
export function pickFive(bank, readIds, history = {}, { count = COUNT, now = Date.now(), exclude = new Set(), dates = new Map() } = {}) {
  const rank = (q) => {
    const h = history[q.id];
    if (!h || !Number.isFinite(h.at)) return 1;
    if (h.ok === false) return now - h.at >= RETRY_AFTER_DAYS * 864e5 ? 0 : 3;
    return 2;
  };
  return bank
    .filter((q) => {
      if (exclude.has(q.id)) return false;
      const entry = history[q.id];
      if (entry?.ok === false && Number.isFinite(entry.at)) return rank(q) === 0;
      return readIds.has(q.id);
    })
    .map((q, i) => ({ q, i, r: rank(q), at: Number.isFinite(history[q.id]?.at) ? history[q.id].at : dates.get(q.id) ?? 0 }))
    .sort((a, b) => a.r - b.r || a.at - b.at || a.i - b.i)
    .slice(0, count)
    .map((x) => x.q);
}

// A second miss alternates back to the original prompt. Keep one history entry per concept.
export function record(history, id, ok, now = Date.now(), retry = false) {
  const entry = { at: now, ok: ok === true };
  if (retry && !entry.ok) entry.retry = true;
  return { ...history, [id]: entry };
}

// Only call for questions that pickFive has already established are due.
// Resume uses the round snapshot because the latest answer may have changed history.
export function reviewQuestion(q, reviews, history, savedRetry) {
  const review = reviews?.[q.id];
  const last = history[q.id];
  const retry = savedRetry ?? (last?.ok === false && !last.retry);
  if (!retry || !review?.question) return q;
  return { ...q, question: review.question, retry: true };
}

export function optionFeedback(q, reviews, option) {
  const reason = reviews?.[q.id]?.reasons?.[option.text];
  if (!reason) return option.right ? 'Σωστό.' : 'Σωστή απάντηση: ' + q.answer;
  return (option.right ? 'Σωστά. ' : 'Σκέψου ξανά. ') + reason;
}

// A completed answer is already counted in the score at the time of saving.
function answerCount(answer) {
  if (answer==null) return 0;
  if (Number.isInteger(answer.choice) && answer.choice>=0 && answer.choice<4) return 1;
  if (answer.revealed!==true) return -1;
  if (answer.ok===undefined) return 0;
  return typeof answer.ok==='boolean' ? 1 : -1;
}
export function validRound(snapshot, now=Date.now(), context=null) {
  if ((snapshot?.context ?? null) !== context) return false;
  if (!Number.isSafeInteger(snapshot?.at) || snapshot.at>now || now-snapshot.at>12*36e5) return false;
  const {ids,index,right,seed,answer,retries}=snapshot;
  if (!Array.isArray(ids) || !ids.length || ids.length>COUNT || new Set(ids).size!==ids.length) return false;
  if (!Number.isInteger(index) || index<0 || index>=ids.length || typeof seed!=='string') return false;
  if (retries!=null && (!Array.isArray(retries) || retries.length!==ids.length || retries.some(x=>typeof x!=='boolean'))) return false;
  const answered=answerCount(answer);
  return answered>=0 && Number.isInteger(right) && right>=0 && right<=index+answered;
}

// Only known course chapters can supply a lesson question. Never fetch a URL
// constructed from storage. Include completed items for a saved round replay.
export function withSelfChecks(bank,history){
 const chapters=new Map(bank.map(q=>[q.id,q]));
 const out=bank.slice();
 for(const id of Object.keys(history)){
  const match=/^(saek-\d{2}-\d+)-check-([1-6])$/.exec(id);
  const chapter=match&&chapters.get(match[1]);
  if(chapter)out.push({id,href:chapter.href,check:Number(match[2]),retry:true});
 }
 return out;
}

// Parse only inert markup, then use text and flags. No lesson script, image
// or HTML fragment is inserted in the daily review.
export function selfCheckContent(html,entry){
 const template=document.createElement('template');
 template.innerHTML=html;
 const lesson=template.content.getElementById(entry.href.split('#')[1]);
 const check=lesson?.querySelectorAll('.ls-acs-quiz .ls-check')[entry.check-1];
 const question=check?.querySelector('summary')?.textContent.trim().replace(/^\d+\.\s*/,'');
 if(!question)throw new Error('Missing self-check');
 const options=[...check.querySelectorAll('fieldset label')].map(label=>{
  const reason=label.nextElementSibling;
  if(!reason?.matches('.ls-reason'))throw new Error('Missing option explanation');
  return {text:label.textContent.trim(),right:!reason.hasAttribute('data-retry'),feedback:reason.textContent.trim()};
 });
 if(options.length<2||options.length>4||options.filter(o=>o.right).length!==1)throw new Error('Invalid self-check');
 return {question,options};
}

// Only reuse the lesson choices and explanations for the exact reviewed stem.
const retryPrompts = new Map([
  ['saek-10-7-check-1', [
    'Τι τροφοδοτούν οι στεφανιαίες αρτηρίες;',
    'Σε ένα σχήμα βλέπεις στένωση στεφανιαίας αρτηρίας. Ποιον ιστό τροφοδοτεί άμεσα το αγγείο μετά τη στένωση;'
  ]],
  ['saek-10-7-check-2', [
    'Ποια πληροφορία δείχνει πότε άρχισε το επεισόδιο;',
    'Η ενόχληση ξεκίνησε στις 08:10, το πλήρωμα έφτασε στις 08:25 και το ΗΚΓ έγινε στις 08:30. Ποια χρονική ένδειξη καταγράφεις ως έναρξη;'
  ]],
  ['saek-10-7-check-3', [
    'Γιατί δεν αρκεί ένα φυσιολογικό πρώτο ΗΚΓ;',
    'Το πρώτο ΗΚΓ είναι φυσιολογικό, αλλά το βάρος στο στήθος επιμένει. Τι θα εξηγούσες σε συνάδελφο που θεωρεί ότι το ΗΚΓ αποκλείει καρδιακό πρόβλημα;'
  ]],
  ['saek-10-7-check-4', [
    'Γιατί δεν αρκεί η θέση του πόνου για να βρεις την αιτία;',
    'Δύο ασθενείς δείχνουν το ίδιο σημείο στο στήθος. Γιατί θα ρωτήσεις και τους δύο για τη διάρκεια και τα συνοδά συμπτώματα;'
  ]],
  ['saek-10-7-check-5', [
    'Άτομο με διαβήτη περιγράφει δύσπνοια και κρύο ιδρώτα, αλλά επιμένει ότι δεν πονά. Τι κρατάς;',
    'Στην παράδοση ακούς «έχει διαβήτη, ιδρώνει και δυσκολεύεται να αναπνεύσει, αλλά αφού δεν πονάει μπορεί να περιμένει». Ποια είναι η εκτίμησή σου;'
  ]],
  ['saek-10-7-check-6', [
    'Η ασθενής λέει ότι το βάρος στο στήθος πέρασε. Το πρώτο ΗΚΓ φαίνεται φυσιολογικό. Τι παραδίδεις;',
    'Στο δελτίο γράφει μόνο «πρώτο ΗΚΓ φυσιολογικό». Η ασθενής είχε βάρος στο στήθος που υποχώρησε. Ποια στοιχεία χρειάζεται η ομάδα που την παραλαμβάνει;'
  ]]
]);

export function retryPrompt(id, original) {
  const pair = retryPrompts.get(id);
  return pair && pair[0] === original ? pair[1] : original;
}

// Judge a proposed response, then either keep it or supply the correction.
// The original explanations and the single correct choice stay paired.
export function critique(options,random){
 const correct=options.find(o=>o.right);
 const others=options.filter(o=>!o.right);
 const proposal=random()<0.5?correct:others[Math.floor(random()*others.length)];
 return {
  proposal:proposal.text,
  options:options.map(o=>({
   ...o,
   text:o===proposal?'Κρατώ την απάντηση':'Αλλάζω σε «'+o.text+'»',
   feedback:o.right?o.feedback:o.feedback+' Σωστή απάντηση: '+correct.text
  }))
 };
}

export function nextRetry(bank, history, now = Date.now()) {
  let next = Infinity;
  for (const {id} of bank) {
    const entry = history[id];
    if (entry?.ok !== false || !Number.isSafeInteger(entry.at) || entry.at > now) continue;
    const due = entry.at + RETRY_AFTER_DAYS * 864e5;
    if (due > now) next = Math.min(next, due);
  }
  return Number.isFinite(next) ? next : null;
}

export function retryTime(at) {
  return new Date(Math.ceil(at / 60000) * 60000).toLocaleString('el-GR', {
    day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit'
  });
}

// Use the same rules as the review page without downloading its question bank.
export function reviewStatus(chapters, readIds, history, live, now = Date.now(), context = null) {
  const bank = withSelfChecks(chapters, history);
  if (validRound(live, now, context) && live.ids.every(id => bank.some(q => q.id === id))) {
    return {text:'Συνέχισε · ' + (live.index + 1) + ' από ' + live.ids.length,
      refresh:live.at + 12 * 36e5 + 1};
  }
  const count = pickFive(bank, readIds, history, {now}).length;
  const refresh = nextRetry(bank, history, now);
  if (count) return {text:count === 1 ? '1 ερώτηση' : count + ' ερωτήσεις', refresh};
  return {text:refresh ? 'Ξανά ' + retryTime(refresh) : 'Μετά τη μελέτη', refresh};
}
