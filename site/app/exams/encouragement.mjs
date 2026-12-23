/**
 * Message after every test: the percentage, one encouraging sentence, and what to do next, so the learner keeps
 * trying until 100%. The ΕΟΠΠΕΠ mock also shows an estimate on the official theory scale (1–20, pass from 10).
 * The estimate is the app's own and is never presented as an official mark.
 */
export function band(pct) {
  const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  if (p === 100) return { pct: p, level: 'top', text: 'Τέλεια: 100%. Πέτυχες σε όλες τις ερωτήσεις αυτής της προσπάθειας.' };
  if (p >= 90) return { pct: p, level: 'high', text: `${p}%. Σχεδόν τέλεια. Δες τι έμεινε και φτάνεις στο 100%.` };
  if (p >= 70) return { pct: p, level: 'good', text: `${p}%. Πολύ καλά. Δες τις απαντήσεις που σε δυσκόλεψαν και δοκίμασε ξανά.` };
  if (p >= 50) return { pct: p, level: 'ok', text: `${p}%. Καλή βάση. Ξαναδιάβασε τα σημεία που έχασες πριν από την επόμενη προσπάθεια.` };
  if (p >= 30) return { pct: p, level: 'start', text: `${p}%. Έχεις ξεκινήσει. Διάβασε τα κεφάλαια των λαθών και δοκίμασε ξανά.` };
  return { pct: p, level: 'begin', text: `${p}%. Κάθε αρχή θέλει υπομονή. Ξεκίνα από τα πιο σύντομα κεφάλαια και ξαναδώσε όταν νιώσεις έτοιμος.` };
}

/** ΕΟΠΠΕΠ mock: correct answers count 1, partly correct 0.5, unanswered 0. Theory pass is 10 out of 20. */
export function eoppepMock(correct, partial, total) {
  const t = Math.max(0, Number(total) || 0);
  const credit = Math.max(0,Number(correct)||0) + 0.5*Math.max(0,Number(partial)||0);
  const score = t ? Math.min(1,credit/t) : 0;
  const pass = score >= 0.5;
  const pct = Math.min(score === 1 ? 100 : pass ? 99 : 49, Math.round(score*100));
  const mark = Math.max(1, Math.min(score === 1 ? 20 : pass ? 19 : 9, Math.round(score*20)));
  const head = 'Εκτίμηση εξάσκησης '+mark+'/20. '+(pass?'Έφτασες τον στόχο της εφαρμογής.':'Στόχος εξάσκησης 10/20.');
  return { pct, mark, pass, text: head+' '+band(pct).text, estimate: true };
}
